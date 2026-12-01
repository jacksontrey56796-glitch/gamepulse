
const SOURCES = [
  { name: "Fortnite News", url: "https://fortnitenews.com/rss/" },
  { name: "Fortnite X (Official)", url: "https://fxtwitter.com/Fortnite/feed.xml", fallbackUrls: [
    "https://fixupx.com/Fortnite/feed.xml",
    "https://twittpr.com/Fortnite/feed.xml",
    "https://rsshub.app/twitter/user/Fortnite",
    "https://rsshub.rssforever.com/twitter/user/Fortnite",
    "https://nitter.mie.foundation/Fortnite/rss",
    "https://nitter.mizuki.st/Fortnite/rss"
  ] },
  { name: "HYPEX", url: "https://fxtwitter.com/HYPEX/feed.xml", fallbackUrls: ["https://fixupx.com/HYPEX/feed.xml", "https://twittpr.com/HYPEX/feed.xml", "https://fxtwitter.com/HYPEX/feed.atom.xml", "https://nitter.cf/HYPEX/rss"] },
  { name: "Madden NFL 27 (EA)", type: "html", url: "https://www.ea.com/games/madden-nfl/madden-nfl-27/news" },
  { name: "Jurassic World: The Game", type: "html", url: "https://www.jwthegame.com/news/" },
  { name: "Nintendo Life", url: "https://www.nintendolife.com/feeds/latest" },
  { name: "IGN Games", url: "https://feeds.feedburner.com/ign/games-all" },
  { name: "GameSpot", url: "https://www.gamespot.com/feeds/game-news/", fallbackUrls: ["https://www.gamespot.com/feeds/news/", "https://www.gamespot.com/feeds/mashup/"] },
  { name: "Eurogamer", url: "https://www.eurogamer.net/feed" },
  { name: "Kotaku", url: "https://kotaku.com/feed" }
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

function detectGames(title, description, sourceName = "") {
  const t = title.toLowerCase();
  const d = description.toLowerCase();
  const games = [];

  // Dedicated feeds are tagged by source, even when headlines omit the game name.
  if (sourceName === "Fortnite News" || sourceName === "Fortnite X (Official)" || /\bfortnite\b/.test(t)) games.push("fortnite");

  // Only the dedicated Madden feed or clear Madden headlines qualify.
  if (
    sourceName === "Madden NFL 27 (EA)" ||
    /\bmadden\b/.test(t) ||
    /\bmadden ultimate team\b/.test(t) ||
    /\bmut\b/.test(t)
  ) games.push("madden");

  // JURASSIC WORLD: THE GAME
  // Its official news feed is dedicated to this game, so tag all its posts.
  // Other sources must still match the exact game name and exclude spin-offs.
  if (sourceName === "Jurassic World: The Game") {
    games.push("jwtg");
  } else if (
    /jurassic world\s*:\s*the game/i.test(title) ||
    /jurassic world the game/i.test(title) ||
    /jurassic world\s*:\s*the game/i.test(description) ||
    /jurassic world the game/i.test(description) ||
    /\bjwtg\b/i.test(title)
  ) {
    games.push("jwtg");
  }

  // POKEMON GO
  if (
    /pok[eé]mon go/i.test(t) ||
    /pok[eé]mon go/i.test(d) ||
    /\bpokemongo\b/i.test(t) ||
    /\bpokemongo\b/i.test(d) ||
    /\bgo fest\b/i.test(t)
  ) {
    games.push("pokemongo");
  }

  // GENERAL POKEMON
  // Pokémon GO is kept in its own category.
  if (
    /pok[eé]mon/i.test(t) ||
    /pok[eé]mon/i.test(d) ||
    /\bpokedex\b/i.test(t)
  ) {
    if (!games.includes("pokemongo")) {
      games.push("pokemon");
    }
  }

  // NINTENDO
  // Classify from the headline to avoid tagging an
  // unrelated game just because Nintendo is mentioned.
  if (
    /\bnintendo\b/i.test(t) ||
    /\bswitch 2\b/i.test(t) ||
    /\bnintendo switch\b/i.test(t) ||
    /\bmario\b/i.test(t) ||
    /\bzelda\b/i.test(t) ||
    /\bmetroid\b/i.test(t) ||
    /\bkirby\b/i.test(t) ||
    /\bsplatoon\b/i.test(t) ||
    /\bpikmin\b/i.test(t)
  ) {
    games.push("nintendo");
  }

  return [...new Set(games)];
}

function getTag(entry, tag) {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const match = entry.match(
    new RegExp(
      "<" + escaped + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + escaped + ">",
      "i"
    )
  );

  return match ? clean(match[1]) : "";
}

function parseHtmlNews(html, source) {
  const stories = [];
  const anchorPattern = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match;

  while ((match = anchorPattern.exec(html)) !== null) {
    const href = match[1];
    let title = clean(match[2]);
    if (!title || title.length < 8) continue;

    let url;
    try {
      url = new URL(href, source.url).href;
    } catch {
      continue;
    }

    const isMaddenArticle = source.name === "Madden NFL 27 (EA)" &&
      /\/games\/madden-nfl\/(?:madden-nfl-27\/)?news\//i.test(url);
    const isJwtgArticle = source.name === "Jurassic World: The Game" &&
      /jwthegame\.com\/news\//i.test(url) &&
      !/jwthegame\.com\/news\/?(?:#.*)?$/i.test(url);
    if (!isMaddenArticle && !isJwtgArticle) continue;

    const context = html.slice(Math.max(0, match.index - 900), Math.min(html.length, match.index + 500));
    const timeMatch = context.match(/<time[^>]*datetime=["']([^"']+)["']/i);
    const datePattern = /(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{4}/gi;
    const titleDates = [...title.matchAll(datePattern)].map(item => item[0]);
    const contextDate = context.match(datePattern);
    const date = titleDates.length
      ? new Date(titleDates[titleDates.length - 1]).toISOString()
      : timeMatch?.[1] || (contextDate ? new Date(contextDate[0]).toISOString() : new Date().toISOString());
    title = title
      .replace(datePattern, " ")
      .replace(/^(?:News Article|Game Updates|News|Release Notes)\s+/i, "")
      .replace(/\s+/g, " ")
      .trim();
    const games = detectGames(title, clean(context), source.name);

    stories.push({
      id: url,
      title,
      summary: clean(context).slice(0, 350),
      url,
      source: source.name,
      date,
      games,
      isHypex: false,
      isLeak: false
    });
  }

  return stories;
}

function parseFeed(xml, source) {
  const entries =
    xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];

  return entries.map((entry, index) => {
    const title = getTag(entry, "title");

    const description =
      getTag(entry, "description") ||
      getTag(entry, "summary") ||
      getTag(entry, "content:encoded") ||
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

    const games = detectGames(title, description, source.name);
    const hypexText = (title + " " + description).toLowerCase();
    const isHypex = source.name === "HYPEX";
    const fortniteContext = /fortnite|epic games|v-bucks|vbucks|item shop|battle pass|chapter \\d|season \\d|island|loot pool|weapon|skin|outfit|collab|crossover|emote|lego fortnite|rocket racing|festival|zero build|battle royale|creative|reload|map change|poi|boss|npc|mythic|medallion|shop token|treasure hours|simpsons|marvel|star wars/i.test(hypexText);
    // HYPEX is the only permitted leak source. Treat Fortnite-related HYPEX posts as unconfirmed until independently confirmed in-game or by Epic.
    const isLeak = isHypex && fortniteContext;

    if (isHypex && fortniteContext && !games.includes("fortnite")) games.push("fortnite");

    return {
      id: url || source.name + index,
      title,
      summary: description.slice(0, 350),
      url,
      source: source.name,
      date,
      games,
      isHypex: isHypex && fortniteContext,
      isLeak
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
      const urls = [source.url, ...(source.fallbackUrls || [])];
      let lastError;

      for (const url of urls) {
        try {
          const response = await fetch(url, {
            headers: {
              "user-agent": "GamePulse/1.0"
            }
          });

          if (!response.ok) {
            throw new Error("HTTP " + response.status);
          }

          const body = await response.text();
          const parsed = source.type === "html"
            ? parseHtmlNews(body, source)
            : parseFeed(body, source);
          if (parsed.length) return parsed;
          // Some gaming feeds publish batches with no stories matching GamePulse's tracked games.
          // If all configured URLs are reachable but none match, report the source as healthy.
          if (source.name === "Kotaku" || source.name === "GameSpot") return [];
          throw new Error("Feed returned no matching posts");
        } catch (error) {
          lastError = error;
        }
      }

      throw new Error(source.name + " feed failed: " + (lastError?.message || "unknown error"));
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
        ok: results[index].status === "fulfilled",
        ...(results[index].status === "rejected" ? { error: String(results[index].reason?.message || results[index].reason || "Unknown feed error").slice(0, 180) } : {})
      }))
    })
  };
};
