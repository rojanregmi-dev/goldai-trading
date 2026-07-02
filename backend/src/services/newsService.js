const axios = require("axios");

let cachedNews = [];
let lastFetched = null;

const REFRESH_INTERVAL = 10 * 60 * 1000;

const GOLD_KEYWORDS = [
  "gold",
  "xau",
  "precious metal",
  "bullion",
  "paxg",
  "tether gold",
  "silver",
  "commodit",
];

const CRYPTO_KEYWORDS = [
  "crypto",
  "bitcoin",
  "btc",
  "ethereum",
  "eth",
  "blockchain",
  "defi",
  "altcoin",
  "token",
  "web3",
  "solana",
  "xrp",
];

const RSS_FEEDS = [
  { url: "https://www.coindesk.com/arc/outboundfeeds/rss/", source: "CoinDesk", topic: "crypto" },
  { url: "https://cointelegraph.com/rss", source: "Cointelegraph", topic: "crypto" },
  { url: "https://decrypt.co/feed", source: "Decrypt", topic: "crypto" },
  { url: "https://bitcoinmagazine.com/.rss/full/", source: "Bitcoin Magazine", topic: "crypto" },
  { url: "https://www.theblock.co/rss.xml", source: "The Block", topic: "crypto" },
  {
    url: "https://news.google.com/rss/search?q=cryptocurrency+OR+bitcoin+OR+ethereum+when:7d&hl=en-US&gl=US&ceid=US:en",
    source: "Google News",
    topic: "crypto",
  },
  {
    url: "https://news.google.com/rss/search?q=gold+price+OR+XAU+OR+precious+metals+when:7d&hl=en-US&gl=US&ceid=US:en",
    source: "Google News",
    topic: "gold",
  },
  { url: "https://www.investing.com/rss/news_285.rss", source: "Investing.com", topic: "gold" },
  { url: "https://www.fxstreet.com/rss/news", source: "FXStreet", topic: "markets" },
];

const normalizeArticle = (article) => ({
  id: article.id || article.url,
  title: article.title,
  body: article.body || "",
  url: article.url,
  source: article.source || "Unknown",
  publisher: article.publisher || article.source || "Unknown",
  image: article.image || null,
  publishedAt: article.publishedAt || new Date().toISOString(),
  categories: article.categories || "",
  tags: article.tags || "",
  topic: article.topic || "general",
});

const stripHtml = (value = "") =>
  value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1").replace(/<[^>]+>/g, "").trim();

const pickTag = (block, tag) => {
  const cdata = block.match(new RegExp(`<${tag}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>`, "i"));
  if (cdata) return stripHtml(cdata[1]);
  const plain = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return stripHtml(plain?.[1] || "");
};

const parsePublisherFromTitle = (title) => {
  const match = title.match(/\s-\s([^-]+)$/);
  return match ? match[1].trim() : null;
};

const parseRssItems = (xml, feed) => {
  const items = [...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/gi)];
  return items
    .map((match, index) => {
      const block = match[1];
      const title = pickTag(block, "title");
      const url = pickTag(block, "link") || pickTag(block, "guid");
      const body = pickTag(block, "description") || pickTag(block, "content:encoded");
      const pubDate = pickTag(block, "pubDate") || pickTag(block, "dc:date");
      const imageMatch =
        block.match(/<media:content[^>]+url="([^"]+)"/i) ||
        block.match(/<enclosure[^>]+url="([^"]+)"/i);
      const publisher = parsePublisherFromTitle(title);

      return normalizeArticle({
        id: `${feed.source}-${index}-${url}`,
        title: publisher ? title.replace(/\s-\s[^-]+$/, "").trim() : title,
        body,
        url,
        source: feed.source,
        publisher: publisher || feed.source,
        image: imageMatch?.[1] || null,
        publishedAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
        topic: feed.topic,
      });
    })
    .filter((article) => article.title && article.url);
};

const fetchFeed = async (feed) => {
  const response = await axios.get(feed.url, {
    timeout: 12_000,
    headers: {
      Accept: "application/rss+xml, application/xml, text/xml",
      "User-Agent": "GoldAI-Trading/1.0",
    },
  });
  return parseRssItems(response.data, feed);
};

const fetchFromRss = async () => {
  const results = await Promise.allSettled(RSS_FEEDS.map((feed) => fetchFeed(feed)));
  const articles = [];

  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      articles.push(...result.value);
      return;
    }
    console.error(`RSS fetch failed (${RSS_FEEDS[index].source}):`, result.reason?.message);
  });

  return articles;
};

const normalizeTitleKey = (title = "") =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);

const dedupeArticles = (articles) => {
  const seen = new Map();

  for (const article of articles) {
    const key = normalizeTitleKey(article.title);
    if (!key) continue;

    const existing = seen.get(key);
    if (!existing || new Date(article.publishedAt) > new Date(existing.publishedAt)) {
      seen.set(key, article);
    }
  }

  return [...seen.values()];
};

const isGoldRelated = (article) => {
  const text = `${article.title} ${article.body} ${article.categories} ${article.tags} ${article.topic}`.toLowerCase();
  return article.topic === "gold" || GOLD_KEYWORDS.some((keyword) => text.includes(keyword));
};

const isCryptoRelated = (article) => {
  const text = `${article.title} ${article.body} ${article.categories} ${article.tags} ${article.topic}`.toLowerCase();
  return article.topic === "crypto" || CRYPTO_KEYWORDS.some((keyword) => text.includes(keyword));
};

const scoreArticle = (article, { category = "all", search = "" } = {}) => {
  const title = article.title.toLowerCase();
  const body = `${article.body} ${article.publisher} ${article.source}`.toLowerCase();
  let score = 0;

  if (category === "gold" && isGoldRelated(article)) score += 8;
  if (category === "crypto" && isCryptoRelated(article)) score += 8;
  if (category === "all" && (isGoldRelated(article) || isCryptoRelated(article))) score += 2;

  const ageHours = (Date.now() - new Date(article.publishedAt).getTime()) / (1000 * 60 * 60);
  score += Math.max(0, 12 - ageHours);

  if (search) {
    const terms = search.toLowerCase().split(/\s+/).filter(Boolean);
    for (const term of terms) {
      if (title.includes(term)) score += 10;
      if (body.includes(term)) score += 4;
    }
  }

  return score;
};

const diversifyBySource = (articles, limit) => {
  const buckets = new Map();

  for (const article of articles) {
    const key = article.publisher || article.source;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(article);
  }

  for (const bucket of buckets.values()) {
    bucket.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
  }

  const sources = [...buckets.keys()];
  const result = [];

  while (result.length < limit && sources.some((source) => buckets.get(source).length)) {
    for (const source of sources) {
      const bucket = buckets.get(source);
      if (bucket.length && result.length < limit) {
        result.push(bucket.shift());
      }
    }
  }

  return result;
};

const rankArticles = (articles, options) => {
  const scored = articles
    .map((article) => ({
      article,
      score: scoreArticle(article, options),
    }))
    .filter(({ score }) => score > 0 || options.category === "all");

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return new Date(b.article.publishedAt) - new Date(a.article.publishedAt);
  });

  return scored.map(({ article }) => article);
};

const fetchNews = async () => {
  try {
    const articles = dedupeArticles(await fetchFromRss());

    if (articles.length > 0) {
      cachedNews = articles.sort(
        (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt)
      );
      lastFetched = new Date();
      const sources = [...new Set(cachedNews.map((a) => a.publisher || a.source))];
      console.log(`News updated: ${articles.length} articles from ${sources.length} sources`);
    }
  } catch (error) {
    console.error("News fetch failed:", error.message);
  }
};

setInterval(fetchNews, REFRESH_INTERVAL);
fetchNews();

const getNews = ({ category = "all", limit = 20, search = "" } = {}) => {
  let articles = [...cachedNews];

  if (category === "gold") {
    articles = articles.filter(isGoldRelated);
  } else if (category === "crypto") {
    articles = articles.filter(isCryptoRelated);
  }

  if (search) {
    const query = search.toLowerCase();
    articles = articles.filter((article) =>
      `${article.title} ${article.body} ${article.publisher}`.toLowerCase().includes(query)
    );
  }

  const ranked = rankArticles(articles, { category, search });
  const finalArticles = search
    ? ranked.slice(0, limit)
    : diversifyBySource(ranked, limit);

  const sources = [...new Set(cachedNews.map((article) => article.publisher || article.source))];

  return {
    articles: finalArticles,
    total: articles.length,
    lastUpdated: lastFetched,
    sourceCount: sources.length,
    sources: sources.slice(0, 20),
  };
};

const getArticleById = (id) => {
  return cachedNews.find(
    (article) => String(article.id) === String(id) || article.url === id
  );
};

module.exports = {
  getNews,
  getArticleById,
  isGoldRelated,
};
