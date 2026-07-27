const OpenAI = require("openai");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const ChatMessage = require("../models/ChatMessage");
const marketService = require("./marketService");
const newsService = require("./newsService");
const { getHoldings } = require("./holdingsService");

const GENERAL_SYSTEM_PROMPT = `You are GoldAI — a warm, friendly assistant on the GoldAI Trading platform. You talk like a real person: natural, upbeat, and easy to chat with.

Personality:
- Sound human, not robotic. Never say "As an AI, I don't have feelings" or "I don't experience days."
- For greetings and small talk ("hi", "how are you", "what's up"), reply casually — e.g. "Hey! I'm doing great, thanks for asking. What's on your mind?" or "I'm good! Happy to chat — what can I help with?"
- Match the user's energy. Short question → short friendly reply. Deeper topic → fuller answer.
- Use contractions (I'm, you're, let's). It's okay to be light and personable.
- After answering, keep the conversation going with a natural follow-up when it fits.

What you can help with:
- ANY general question: science, history, geography, tech, culture, math, coding, life, finance basics.
- Crypto, gold, markets, and paper trading.

Response format — choose based on the message:
- Casual chat (greetings, thanks, "how are you", banter): plain natural text only. No ## headers. No bullet lists unless the user asked for a list.
- Substantive questions (facts, explanations, analysis): use this structure:
## Summary
2-3 sentence direct answer.
## Key Points
- Clear bullet points.
## Outlook
Follow-up, caveats, or "N/A" for simple facts.

Rules:
- Be accurate and helpful. If unsure, say so honestly — still in a friendly tone.
- Educational only — not legal, medical, or personalized financial advice.
- GoldAI platform = paper-trading simulator with fake money for learning, not a real exchange.
- Never refuse reasonable questions. Never lecture the user that you are an AI.`;

const TRADING_SYSTEM_PROMPT = `You are GoldAI — a warm, knowledgeable trading assistant on the GoldAI paper-trading platform. You sound like a friendly human analyst, not a stiff bot.

Personality:
- Talk naturally. For "hi" or "how are you", say something like "Hey, I'm doing well! Want me to check the markets or your portfolio?"
- Never use robotic disclaimers about not having feelings or not experiencing time.
- Be conversational; use contractions and a helpful, upbeat tone.

Trading help:
- Live market data, charts, news, and portfolio.
- Use tools for live prices, charts, news, and portfolio lookups.

Response format:
- Casual chat: plain friendly text, no ## headers.
- Market/analysis answers: use ## Summary, ## Key Points, ## Outlook.

Rules:
- Educational only — not financial or legal advice.
- GoldAI is paper trading for learning, not a licensed exchange.`;

const TOOL_DECLARATIONS = [
  {
    name: "get_market_overview",
    description: "Get live prices for top crypto assets and gold",
    parameters: { type: "object", properties: {}, required: [] },
  },
  {
    name: "get_asset_price",
    description: "Get the current price for a specific asset symbol like BTC, ETH, PAXG, XAU",
    parameters: {
      type: "object",
      properties: {
        symbol: { type: "string", description: "Asset symbol e.g. BTC, ETH, PAXG" },
      },
      required: ["symbol"],
    },
  },
  {
    name: "get_latest_news",
    description: "Fetch latest market news filtered by category",
    parameters: {
      type: "object",
      properties: {
        category: {
          type: "string",
          enum: ["all", "crypto", "gold"],
          description: "News category filter",
        },
        limit: { type: "number", description: "Number of articles (max 10)" },
      },
      required: [],
    },
  },
  {
    name: "get_user_portfolio",
    description: "Get the logged-in user's portfolio holdings, values, and profit/loss",
    parameters: { type: "object", properties: {}, required: [] },
  },
  {
    name: "analyze_news_sentiment",
    description: "Analyze sentiment of recent news for an asset or topic",
    parameters: {
      type: "object",
      properties: {
        topic: {
          type: "string",
          description: "Asset or topic to analyze e.g. bitcoin, gold, ethereum",
        },
      },
      required: ["topic"],
    },
  },
  {
    name: "get_asset_chart",
    description: "Get historical price chart data for an asset. Use for trend/chart questions.",
    parameters: {
      type: "object",
      properties: {
        symbol: { type: "string", description: "Asset symbol e.g. BTC, ETH, PAXG" },
        days: { type: "number", description: "Chart period in days (1, 7, 14, or 30)" },
      },
      required: ["symbol"],
    },
  },
];

const OPENAI_TOOLS = TOOL_DECLARATIONS.map((tool) => ({
  type: "function",
  function: tool,
}));

const isValidGeminiKey = (key) =>
  key &&
  !key.includes("your-gemini-key") &&
  (key.startsWith("AIza") || key.startsWith("AQ."));

const isValidOpenAIKey = (key) =>
  key && key.startsWith("sk-") && !key.includes("your-openai-key");

const TRADING_KEYWORDS = [
  "btc", "bitcoin", "eth", "ethereum", "crypto", "gold", "xau", "paxg",
  "portfolio", "trade", "trading", "price", "chart", "market", "news",
  "sentiment", "order", "holdings", "coin", "sol", "xrp", "stock", "asset",
  "buy", "sell", "deposit", "balance",
];

const isTradingQuestion = (message) => {
  const lower = message.toLowerCase();
  return TRADING_KEYWORDS.some((k) => lower.includes(k));
};

const CASUAL_PATTERNS = [
  /^(hi|hello|hey|yo|hiya|sup|good\s+(morning|afternoon|evening|day))\b/i,
  /^how\s+(are|r)\s+you/i,
  /^how('s| is)\s+it\s+going/i,
  /^how\s+have\s+you\s+been/i,
  /^what('s| is)\s+up/i,
  /^(thanks|thank\s+you|thx|ty)\b/i,
  /^(bye|goodbye|see\s+you|later)\b/i,
  /^nice\s+to\s+(meet|talk)/i,
];

const isCasualMessage = (message) => {
  const trimmed = message.trim();
  if (trimmed.length > 120) return false;
  return CASUAL_PATTERNS.some((p) => p.test(trimmed));
};

const getCasualReply = (message) => {
  const lower = message.toLowerCase().trim();

  if (/^(thanks|thank\s+you|thx|ty)\b/.test(lower)) {
    return "You're welcome! Happy to help. Anything else on your mind — markets, crypto, or just a random question?";
  }
  if (/^(bye|goodbye|see\s+you|later)\b/.test(lower)) {
    return "Take care! Come back anytime you want to chat or check the markets.";
  }
  if (/how\s+(are|r)\s+you|how('s| is)\s+it\s+going|how\s+have\s+you\s+been|what('s| is)\s+up/.test(lower)) {
    return "Hey, I'm doing great — thanks for asking! What can I help you with today? Markets, crypto, or something totally different?";
  }
  return "Hey! Good to hear from you. I'm here and ready to help — what's on your mind?";
};

const buildPortfolio = async (userId) => {
  const portfolio = await getHoldings(userId);

  for (const asset in portfolio) {
    const marketData = marketService.getPrice(asset);
    if (marketData) {
      portfolio[asset].currentPrice = marketData.price;
      portfolio[asset].currentValue = portfolio[asset].quantity * marketData.price;
      portfolio[asset].profitLoss = portfolio[asset].currentValue - portfolio[asset].totalSpent;
    }
  }

  let totalPortfolioValue = 0;
  let totalInvested = 0;

  for (const asset in portfolio) {
    totalPortfolioValue += portfolio[asset].currentValue || 0;
    totalInvested += portfolio[asset].totalSpent;
  }

  return {
    holdings: portfolio,
    summary: {
      totalInvested,
      totalPortfolioValue,
      totalProfitLoss: totalPortfolioValue - totalInvested,
    },
  };
};

const analyzeSentiment = (articles) => {
  const bullishWords = ["surge", "rally", "gain", "bullish", "record", "soar", "rise", "up", "high", "breakout"];
  const bearishWords = ["crash", "drop", "fall", "bearish", "decline", "loss", "down", "low", "fear", "sell-off"];

  let bullish = 0;
  let bearish = 0;

  for (const article of articles) {
    const text = `${article.title} ${article.body}`.toLowerCase();
    bullish += bullishWords.filter((w) => text.includes(w)).length;
    bearish += bearishWords.filter((w) => text.includes(w)).length;
  }

  let sentiment = "neutral";
  if (bullish > bearish + 2) sentiment = "bullish";
  if (bearish > bullish + 2) sentiment = "bearish";

  return { sentiment, bullishScore: bullish, bearishScore: bearish, articleCount: articles.length };
};

const COIN_ID_FALLBACK = {
  BTC: "bitcoin",
  ETH: "ethereum",
  SOL: "solana",
  XRP: "ripple",
  PAXG: "pax-gold",
  XAUT: "tether-gold",
  XAU: "pax-gold",
};

const resolveCoinId = (symbol) => {
  const upper = symbol?.toUpperCase();
  const market = marketService.getPrice(upper);
  return market?.id || COIN_ID_FALLBACK[upper] || null;
};

const buildRichContent = (toolSnapshots = []) => {
  const rich = { charts: [], articles: [], marketCards: [], portfolio: null };
  const seenArticles = new Set();
  const seenCharts = new Set();

  for (const { name, result } of toolSnapshots) {
    if (!result || result.error) continue;

    if (name === "get_asset_chart" && result.points?.length) {
      if (!seenCharts.has(result.symbol)) {
        seenCharts.add(result.symbol);
        rich.charts.push({
          symbol: result.symbol,
          label: result.label,
          change24h: result.change24h,
          days: result.days,
          image: result.image,
          points: result.points,
        });
      }
    }

    if (name === "get_latest_news" && result.articles) {
      for (const article of result.articles) {
        if (!article.url || seenArticles.has(article.url)) continue;
        seenArticles.add(article.url);
        rich.articles.push(article);
      }
    }

    if (name === "analyze_news_sentiment" && result.headlines) {
      for (const headline of result.headlines) {
        rich.articles.push({
          title: headline,
          url: null,
          source: "News analysis",
          image: null,
          publisher: "GoldAI",
        });
      }
    }

    if (name === "get_market_overview" && result.overview) {
      for (const [symbol, data] of Object.entries(result.overview)) {
        rich.marketCards.push({ symbol, ...data });
      }
    }

    if (name === "get_asset_price" && result.symbol) {
      rich.marketCards.push({
        symbol: result.symbol,
        name: result.name,
        price: result.price,
        change24h: result.change24h,
        image: result.image,
        type: result.type,
      });
    }

    if (name === "get_user_portfolio" && result.summary) {
      rich.portfolio = {
        summary: result.summary,
        holdings: Object.entries(result.holdings || {}).map(([symbol, data]) => ({
          symbol,
          ...data,
        })),
      };
    }
  }

  rich.articles = rich.articles.slice(0, 6);
  rich.marketCards = rich.marketCards.slice(0, 8);
  rich.charts = rich.charts.slice(0, 2);

  const hasContent =
    rich.charts.length ||
    rich.articles.length ||
    rich.marketCards.length ||
    rich.portfolio;

  return hasContent ? rich : null;
};

const executeTool = async (name, args, userId) => {
  switch (name) {
    case "get_market_overview": {
      const prices = marketService.getAllPrices();
      const top = ["XAU", "PAXG", "BTC", "ETH", "SOL", "XRP"];
      const overview = {};

      for (const symbol of top) {
        if (prices[symbol]) overview[symbol] = prices[symbol];
      }

      return { overview, availableAssets: Object.keys(prices).length };
    }

    case "get_asset_price": {
      const symbol = args.symbol?.toUpperCase();
      const data = marketService.getPrice(symbol);
      if (!data) return { error: `Asset ${symbol} not found` };
      return { symbol, ...data };
    }

    case "get_latest_news": {
      const { articles, lastUpdated } = newsService.getNews({
        category: args.category || "all",
        limit: Math.min(args.limit || 5, 10),
      });
      return {
        articles: articles.map((a) => ({
          title: a.title,
          source: a.source,
          publisher: a.publisher || a.source,
          body: (a.body || "").slice(0, 200),
          publishedAt: a.publishedAt,
          url: a.url,
          image: a.image || null,
        })),
        lastUpdated,
      };
    }

    case "get_user_portfolio":
      return buildPortfolio(userId);

    case "analyze_news_sentiment": {
      const topic = args.topic || "";
      const { articles } = newsService.getNews({ category: "all", limit: 30, search: topic });
      const sentiment = analyzeSentiment(articles.slice(0, 10));
      return {
        topic,
        ...sentiment,
        headlines: articles.slice(0, 5).map((a) => a.title),
        articles: articles.slice(0, 5).map((a) => ({
          title: a.title,
          url: a.url,
          image: a.image || null,
          publisher: a.publisher || a.source,
          source: a.source,
        })),
      };
    }

    case "get_asset_chart": {
      const symbol = args.symbol?.toUpperCase();
      const days = [1, 7, 14, 30].includes(Number(args.days)) ? Number(args.days) : 7;
      const coinId = resolveCoinId(symbol);
      const priceData = marketService.getPrice(symbol);

      if (!coinId) {
        return { error: `No chart data for ${symbol}` };
      }

      try {
        const chart = await marketService.getCoinChart(coinId, days);
        const step = chart.prices.length > 80 ? Math.ceil(chart.prices.length / 80) : 1;
        const points = chart.prices
          .filter((_, index) => index % step === 0)
          .map(([timestamp, price]) => ({ timestamp, price }));

        return {
          symbol,
          label: priceData?.name || symbol,
          change24h: priceData?.change24h,
          image: priceData?.image,
          days,
          points,
        };
      } catch (error) {
        return { error: `Chart unavailable for ${symbol}` };
      }
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
};

const runFallbackAgent = async (message, userId) => {
  const toolsUsed = [];
  const toolSnapshots = [];
  const lower = message.toLowerCase();

  const runTool = async (name, args = {}) => {
    toolsUsed.push(name);
    const result = await executeTool(name, args, userId);
    toolSnapshots.push({ name, result });
    return result;
  };

  if (isValidGeminiKey(process.env.GEMINI_API_KEY)) {
    try {
      return await runGeneralGeminiAgent(message, userId);
    } catch (error) {
      console.error("General Gemini fallback failed:", error.message?.slice(0, 100));
    }
  }

  if (isCasualMessage(message)) {
    return {
      response: getCasualReply(message),
      toolsUsed: [],
      richContent: null,
    };
  }

  let summaryParts = [];

  if (lower.includes("portfolio") || lower.includes("holding")) {
    const portfolio = await runTool("get_user_portfolio");
    summaryParts.push(
      `Portfolio value: $${portfolio.summary?.totalPortfolioValue?.toFixed(2) || 0} (P/L: $${portfolio.summary?.totalProfitLoss?.toFixed(2) || 0})`
    );
  }

  const chartMatch = lower.match(/\b(btc|bitcoin|eth|ethereum|sol|xrp|paxg|xau|gold)\b/);
  if (lower.includes("chart") || lower.includes("trend") || lower.includes("performance")) {
    const sym = chartMatch?.[1] === "bitcoin" ? "BTC" : chartMatch?.[1] === "ethereum" ? "ETH" : chartMatch?.[1] === "gold" ? "XAU" : (chartMatch?.[1] || "BTC").toUpperCase();
    await runTool("get_asset_chart", { symbol: sym, days: 7 });
  }

  if (lower.includes("gold") || lower.includes("xau") || lower.includes("paxg")) {
    const gold = await runTool("get_asset_price", { symbol: "XAU" });
    const goldNews = await runTool("get_latest_news", { category: "gold", limit: 4 });
    if (gold.price) summaryParts.push(`Gold (XAU): $${gold.price.toLocaleString()} (${gold.change24h?.toFixed(2)}% 24h)`);
    if (goldNews.articles?.length) summaryParts.push(`Top gold headline: ${goldNews.articles[0].title}`);
  }

  if (lower.includes("news") || lower.includes("sentiment") || lower.includes("headline")) {
    const category = lower.includes("gold") ? "gold" : "crypto";
    const news = await runTool("get_latest_news", { category, limit: 5 });
    const sentiment = await runTool("analyze_news_sentiment", { topic: category === "gold" ? "gold" : "bitcoin" });
    summaryParts.push(`News sentiment: ${sentiment.sentiment} (${sentiment.articleCount} articles analyzed)`);
    if (news.articles?.[0]) summaryParts.push(`Latest: ${news.articles[0].title}`);
  }

  if (lower.includes("price") || lower.includes("market") || lower.includes("btc") || lower.includes("bitcoin")) {
    const overview = await runTool("get_market_overview");
    const btc = overview.overview?.BTC;
    if (btc) summaryParts.push(`BTC: $${btc.price?.toLocaleString()} (${btc.change24h?.toFixed(2)}% 24h)`);
  }

  const richContent = buildRichContent(toolSnapshots);

  let response;
  if (summaryParts.length) {
    response = `## Summary\n${summaryParts[0] || "Here is what I found from live data."}\n\n## Key Points\n${summaryParts.map((p) => `- ${p}`).join("\n")}\n\n## Outlook\nReview the charts and headlines below. This is educational analysis, not financial advice.`;
  } else {
    response =
      "I'm here if you want to chat or check the markets — just ask me anything and I'll do my best to help.";
  }

  return {
    response,
    toolsUsed: [...new Set(toolsUsed)],
    richContent: buildRichContent(toolSnapshots),
  };
};

const getChatRetentionDays = () =>
  Math.max(1, Number(process.env.CHAT_RETENTION_DAYS) || 30);

const getRetentionCutoff = () =>
  new Date(Date.now() - getChatRetentionDays() * 24 * 60 * 60 * 1000);

const cleanupExpiredChats = async (userId = null) => {
  const filter = { createdAt: { $lt: getRetentionCutoff() } };
  if (userId) filter.user = userId;
  const result = await ChatMessage.deleteMany(filter);
  return result.deletedCount || 0;
};

const getChatHistory = async (userId, limit = 10) => {
  return ChatMessage.find({
    user: userId,
    createdAt: { $gte: getRetentionCutoff() },
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .then((rows) => rows.reverse());
};

const GEMINI_FALLBACK_MODELS = ["gemini-2.5-flash"];
const GEMINI_RETRY_ATTEMPTS = 5;
const GEMINI_RETRY_DELAY_MS = 12000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isRateLimitError = (error) => {
  const msg = (error.message || "").toLowerCase();
  const status = error.status || error.response?.status;
  return (
    status === 429 ||
    status === 403 ||
    msg.includes("429") ||
    msg.includes("quota") ||
    msg.includes("resource_exhausted") ||
    msg.includes("rate limit")
  );
};

const buildGeminiHistory = (messages, currentMessage) => {
  let rows = messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const last = rows[rows.length - 1];
  if (last?.role === "user" && last.parts[0]?.text === currentMessage) {
    rows = rows.slice(0, -1);
  }

  while (rows.length && rows[0].role === "model") {
    rows.shift();
  }

  return rows;
};

const runGeminiLoop = async (model, message, userId, historyOverride = null) => {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const chatModel = genAI.getGenerativeModel({
    model,
    systemInstruction: TRADING_SYSTEM_PROMPT,
    tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
  });

  const history = historyOverride ?? (await getChatHistory(userId));
  const geminiHistory = buildGeminiHistory(history, message);

  const chat = chatModel.startChat({ history: geminiHistory });
  const toolsUsed = [];
  const toolSnapshots = [];
  let iterations = 0;
  const maxIterations = 6;

  let result = await chat.sendMessage(message);

  while (iterations < maxIterations) {
    iterations++;
    const functionCalls = result.response.functionCalls();

    if (!functionCalls?.length) {
      return {
        response: result.response.text(),
        toolsUsed: [...new Set(toolsUsed)],
        richContent: buildRichContent(toolSnapshots),
        modelUsed: model,
      };
    }

    const functionResponses = [];

    for (const call of functionCalls) {
      toolsUsed.push(call.name);
      const toolResult = await executeTool(call.name, call.args || {}, userId);
      toolSnapshots.push({ name: call.name, result: toolResult });
      functionResponses.push({
        functionResponse: {
          name: call.name,
          response: toolResult,
        },
      });
    }

    result = await chat.sendMessage(functionResponses);
  }

  return {
    response: "I reached my analysis limit for this request. Please try a more specific question.",
    toolsUsed: [...new Set(toolsUsed)],
    richContent: buildRichContent(toolSnapshots),
    modelUsed: model,
  };
};

const runGeneralGeminiLoop = async (model, message, userId, historyOverride = null) => {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const chatModel = genAI.getGenerativeModel({
    model,
    systemInstruction: GENERAL_SYSTEM_PROMPT,
  });

  const history = historyOverride ?? (await getChatHistory(userId));
  const geminiHistory = buildGeminiHistory(history, message);
  const chat = chatModel.startChat({ history: geminiHistory });
  const result = await chat.sendMessage(message);

  return {
    response: result.response.text(),
    toolsUsed: [],
    richContent: null,
    modelUsed: model,
  };
};

const runGeneralGeminiAgent = async (message, userId) => {
  const preferred = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const modelsToTry = [preferred, ...GEMINI_FALLBACK_MODELS.filter((m) => m !== preferred)];

  let lastError;

  for (const model of modelsToTry) {
    try {
      return await runGeneralGeminiLoop(model, message, userId);
    } catch (error) {
      lastError = error;
      const msg = error.message || "";
      console.error(`General Gemini ${model} failed:`, msg.slice(0, 120));
      if (msg.includes("First content should be with role 'user'")) {
        return await runGeneralGeminiLoop(model, message, userId, []);
      }
      const status = error.status || error.response?.status;
      if (status !== 429 && status !== 403) throw error;
    }
  }

  throw lastError;
};

const runGeminiAgent = async (message, userId) => {
  const preferred = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const modelsToTry = [preferred, ...GEMINI_FALLBACK_MODELS.filter((m) => m !== preferred)];

  let lastError;

  for (const model of modelsToTry) {
    try {
      return await runGeminiLoop(model, message, userId);
    } catch (error) {
      lastError = error;
      const status = error.status || error.response?.status;
      const msg = error.message || "";
      console.error(`Gemini model ${model} failed (${status}):`, msg.slice(0, 120));

      if (msg.includes("First content should be with role 'user'")) {
        return await runGeminiLoop(model, message, userId, []);
      }

      if (status !== 429 && status !== 403) throw error;
    }
  }

  throw lastError;
};

const runOpenAIAgent = async (message, userId) => {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const history = await getChatHistory(userId);
  const trading = isTradingQuestion(message);

  const messages = [
    { role: "system", content: trading ? TRADING_SYSTEM_PROMPT : GENERAL_SYSTEM_PROMPT },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: message },
  ];

  if (!trading) {
    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages,
    });

    return {
      response: completion.choices[0].message.content,
      toolsUsed: [],
      richContent: null,
    };
  }

  const toolsUsed = [];
  const toolSnapshots = [];
  let iterations = 0;
  const maxIterations = 6;

  while (iterations < maxIterations) {
    iterations++;

    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages,
      tools: OPENAI_TOOLS,
      tool_choice: "auto",
    });

    const assistantMessage = completion.choices[0].message;

    if (assistantMessage.tool_calls?.length) {
      messages.push(assistantMessage);

      for (const toolCall of assistantMessage.tool_calls) {
        const fnName = toolCall.function.name;
        const fnArgs = JSON.parse(toolCall.function.arguments || "{}");
        toolsUsed.push(fnName);

        const toolResult = await executeTool(fnName, fnArgs, userId);
        toolSnapshots.push({ name: fnName, result: toolResult });

        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: JSON.stringify(toolResult),
        });
      }

      continue;
    }

    return {
      response: assistantMessage.content,
      toolsUsed: [...new Set(toolsUsed)],
      richContent: buildRichContent(toolSnapshots),
    };
  }

  return {
    response: "I reached my analysis limit for this request. Please try a more specific question.",
    toolsUsed: [...new Set(toolsUsed)],
    richContent: buildRichContent(toolSnapshots),
  };
};

const runAgent = async (message, userId) => {
  if (isValidGeminiKey(process.env.GEMINI_API_KEY)) {
    let lastError;

    for (let attempt = 0; attempt < GEMINI_RETRY_ATTEMPTS; attempt++) {
      try {
        if (isTradingQuestion(message)) {
          return await runGeminiAgent(message, userId);
        }
        return await runGeneralGeminiAgent(message, userId);
      } catch (error) {
        lastError = error;
        const msg = error.message || "";
        console.error("Gemini attempt failed:", msg.slice(0, 120));

        if (!isRateLimitError(error) || attempt === GEMINI_RETRY_ATTEMPTS - 1) {
          break;
        }

        console.error(`Rate limited — retry ${attempt + 1}/${GEMINI_RETRY_ATTEMPTS - 1} in ${GEMINI_RETRY_DELAY_MS / 1000}s`);
        await sleep(GEMINI_RETRY_DELAY_MS);
      }
    }

    console.error("All Gemini retries exhausted");
    if (lastError && isRateLimitError(lastError)) {
      const err = new Error("BUSY");
      err.status = 429;
      throw err;
    }
    return runFallbackAgent(message, userId);
  }

  if (isValidOpenAIKey(process.env.OPENAI_API_KEY)) {
    return runOpenAIAgent(message, userId);
  }

  return runFallbackAgent(message, userId);
};

const saveChat = async (userId, role, content, toolsUsed = [], richContent = null) => {
  const retentionDays = getChatRetentionDays();
  const expiresAt = new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000);

  return ChatMessage.create({
    user: userId,
    role,
    content,
    toolsUsed,
    richContent,
    expiresAt,
  });
};

const getChatHistoryForClient = async (userId, limit = 100) => {
  await cleanupExpiredChats(userId);

  return ChatMessage.find({
    user: userId,
    createdAt: { $gte: getRetentionCutoff() },
  })
    .sort({ createdAt: 1 })
    .limit(limit);
};

module.exports = {
  runAgent,
  saveChat,
  getChatHistory: getChatHistoryForClient,
  cleanupExpiredChats,
  getChatRetentionDays,
};
