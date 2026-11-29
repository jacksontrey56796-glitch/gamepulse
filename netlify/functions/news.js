
const SOURCES = [
  {
    name: "Nintendo Life",
    url: "https://www.nintendolife.com/feeds/latest"
  },
  {
    name: "IGN Games",
    url: "https://feeds.feedburner.com/ign/games-all"
  },
  {
    name: "GameSpot",
    url: "https://www.gamespot.com/feeds/game-news/"
  },
  {
    name: "PC Gamer",
    url: "https://www.pcgamer.com/rss/"
  },
  {
    name: "Eurogamer",
    url: "https://www.eurogamer.net/feed"
  },
  {
    name: "Kotaku",
    url: "https://kotaku.com/feed"
  }
];

function clean(text = "") {
  return text
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findGames(text) {
  const t = text.toLowerCase();
  const games = [];

  if (/fortnite|lego fortnite|fortnite festival/.test(t))
    games.push("fortnite");

  if (/madden nfl|madden|ultimate team/.test(t))
    games.push("madden");

  if (/jurassic world: the game|jurassic world the game/.test(t))
    games.push("jwtg");

  if (/pokemon go|pokémon go|pokemongo|go fest/.test(t))
    games.push("pokemongo");

  if (
    /pokemon|pokémon|pokedex/.test(t) &&
    !games.includes("pokemongo")
  )
    games.push("pokemon");

  if (
    /nintendo|switch 2|switch|mario|zelda|metroid|kirby|splatoon|pikmin/.test(t)
  )
    games.push("nintendo");

  return games;
}

function parseFeed(xml, source) {
  const entries =
    xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];

  return entries.slice(0, 60).map((entry, index) => {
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
      get("content") ||
      "Open the original article for details."
    ).slice(0, 350);

    const date =
      get("pubDate") ||
      get("published") ||
      get("updated") ||
      new Date().toISOString();

    const games = findGames(title + " " + summary);

    return {
      id: url || source.name + index,
      title,
      summary,
      url,
      source: source.name,
      official: false,
      date,
      games
    };
  }).filter(item =>
    item.title &&
    item.url &&
    item.games.length
  );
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
    .sort((a, b) =>
      new Date(b.date) - new Date(a.date)
    )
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
