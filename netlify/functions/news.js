
const SOURCES = [
  {
    name: "Nintendo Life",
    url: "https://www.nintendolife.com/feeds/latest",
    games: ["nintendo", "pokemon"]
  },
  {
    name: "IGN Games",
    url: "https://www.ign.com/rss/v2/articles/feed",
    games: ["fortnite", "madden", "jwtg", "pokemon", "pokemongo"]
  },
  {
    name: "GameSpot",
    url: "https://www.gamespot.com/feeds/news/",
    games: ["fortnite", "madden", "jwtg", "pokemon", "pokemongo"]
  }
];

function clean(text = "") {
  return text
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function parseFeed(xml, source) {
  const entries =
    xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];

  return entries.slice(0, 40).map((entry, index) => {
    const get = tag => {
      const match = entry.match(
        new RegExp(
          "<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + ">",
          "i"
        )
      );
      return match ? clean(match[1]) : "";
    };

    let url = get("link");

    if (!url) {
      const match = entry.match(
        /<link[^>]+href=["']([^"']+)["']/i
      );
      url = match ? match[1] : "";
    }

    const title = get("title");
    const summary = (
      get("description") ||
      get("summary") ||
      "Open the original article for details."
    ).slice(0, 350);

    const date =
      get("pubDate") ||
      get("published") ||
      get("updated") ||
      new Date().toISOString();

    return {
      id: url || source.name + index,
      title,
      summary,
      url,
      source: source.name,
      official: false,
      date,
      games: findGames(title + " " + summary, source.games)
    };
  }).filter(item => item.title && item.url && item.games.length);
}

function findGames(text, allowed) {
  const t = text.toLowerCase();
  const games = [];

  if (allowed.includes("fortnite") &&
      /fortnite|lego fortnite|fortnite festival/.test(t))
    games.push("fortnite");

  if (allowed.includes("madden") &&
      /madden|ultimate team|madden nfl|mut/.test(t))
    games.push("madden");

  if (allowed.includes("jwtg") &&
      /jurassic world: the game|jurassic world game/.test(t))
    games.push("jwtg");

  if (allowed.includes("pokemongo") &&
      /pokemon go|pokémon go|pokemongo|go fest|community day/.test(t))
    games.push("pokemongo");

  if (allowed.includes("pokemon") &&
      /pokemon|pokémon|pokedex/.test(t) &&
      !games.includes("pokemongo"))
    games.push("pokemon");

  if (allowed.includes("nintendo") &&
      /nintendo|switch|mario|zelda|metroid|kirby|splatoon|pikmin/.test(t))
    games.push("nintendo");

  return games;
}

exports.handler = async () => {
  const results = await Promise.allSettled(
    SOURCES.map(async source => {
      const response = await fetch(source.url, {
        headers: {
          "user-agent": "GamePulse/1.0",
          "accept": "application/rss+xml, application/xml, text/xml"
        }
      });

      if (!response.ok) {
        throw new Error(source.name + " HTTP " + response.status);
      }

      const xml = await response.text();
      return parseFeed(xml, source);
    })
  );

  const allStories = [];

  results.forEach(result => {
    if (result.status === "fulfilled") {
      allStories.push(...result.value);
    }
  });

  const unique = new Map();

  allStories.forEach(story => {
    if (!unique.has(story.id)) {
      unique.set(story.id, story);
    }
  });

  const stories = [...unique.values()]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 100);

  return {
    statusCode: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300"
    },
    body: JSON.stringify({
      updatedAt: new Date().toISOString(),
      stories,
      sourceStatus: SOURCES.map((source, i) => ({
        name: source.name,
        ok: results[i].status === "fulfilled"
      }))
    })
  };
};
