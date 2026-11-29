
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

function clean(value = "") {
  return value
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

function detectGames(title, description) {
  const text = (title + " " + description).toLowerCase();
  const games = [];

  // Fortnite
  if (
    /\bfortnite\b|lego fortnite|fortnite festival/.test(text)
  ) {
    games.push("fortnite");
  }

  // Madden and MUT
  if (
    /\bmadden\b|madden nfl|mut\b|ultimate team/.test(text)
  ) {
    games.push("madden");
  }

  // Jurassic World: The Game
  if (
    /jurassic world\s*:\s*the game|jurassic world the game|jurassic world™: the game|jwtg/.test(text)
  ) {
    games.push("jwtg");
  }

  // Pokémon GO
  if (
    /pok[eé]mon go|pokemongo|go fest/.test(text)
  ) {
    games.push("pokemongo");
  }

  // General Pokémon
  if (
    /pok[eé]mon|pokedex/.test(text) &&
    !games.includes("pokemongo")
  ) {
    games.push("pokemon");
  }

  // Nintendo games and hardware
  if (
    /nintendo switch|switch 2|nintendo direct|mario|zelda|metroid|kirby|splatoon|pikmin|nintendo eshop/.test(text)
  ) {
    games.push("nintendo");
  }

  return [...new Set(games)];
}

function getTag(entry, tag) {
  const match = entry.match(
    new RegExp(
      "<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + ">",
      "i"
    )
  );

  return match ? clean(match[1]) : "";
}

function parseFeed(xml, source) {
  const entries =
    xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];

  return entries.map((entry, index) => {
    const title = getTag(entry, "title");

    const description =
      getTag(entry, "description") ||
      getTag(entry, "summary") ||
      getTag(entry, "content");

    let url = getTag(entry, "link");

    if (!url) {
      const linkMatch = entry.match(
        /<link[^>]+href=["']([^"']+)["']/i
      );
      url = linkMatch ? linkMatch[1] : "";
    }

    const date =
      getTag(entry, "pubDate") ||
      getTag(entry, "published") ||
      getTag(entry, "updated") ||
      new Date().toISOString();

    const games = detectGames(title, description);

    return {
      id: url || source.name + index,
      title,
      summary: description.slice(0, 350),
      url,
      source: source.name,
      date,
      games
    };
  }).filter(story =>
    story.title &&
    story.url &&
    story.games.length > 0
  );
}

exports.handler = async () => {
  const results = await Promise.allSettled(
    SOURCES.map(async source => {
      const response = await fetch(source.url, {
        headers: {
          "user-agent": "GamePulse/1.0"
        }
      });

      if (!response.ok) {
        throw new Error(source.name + " HTTP " + response.status);
      }

      const xml = await response.text();
      return parseFeed(xml, source);
    })
  );

  const stories = [];

  results.forEach(result => {
    if (result.status === "fulfilled") {
      stories.push(...result.value);
    }
  });

  const unique = new Map();

  stories.forEach(story => {
    if (!unique.has(story.id)) {
      unique.set(story.id, story);
    }
  });

  const finalStories = [...unique.values()]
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
      stories: finalStories,
      sourceStatus: SOURCES.map((source, index) => ({
        name: source.name,
        ok: results[index].status === "fulfilled"
      }))
    })
  };
};
