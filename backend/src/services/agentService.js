const OpenAI = require("openai");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const ChatMessage = require("../models/ChatMessage");
const marketService = require("./marketService");
const newsService = require("./newsService");
const { getHoldings } = require("./holdingsService");

const SYSTEM_PROMPT = `You are GoldAI, an intelligent trading assistant for the GoldAI Trading platform.

You help users understand crypto and gold markets, analyze news sentiment, and review their portfolio.

Rules:
- You provide educational market analysis, NOT financial advice.
- Always mention risks when discussing trades.
- Use your tools to fetch live data before answering market questions.
- Be concise, professional, and actionable.
- When analyzing news, summarize sentiment as bullish, bearish, or neutral.
- Gold on this platform is tracked via PAXG (gold-backed token) and XAU spot reference.`;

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
          publishedAt: a.publishedAt,
          url: a.url,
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
      };
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
};

const runFallbackAgent = async (message, userId) => {
  const toolsUsed = [];
  const lower = message.toLowerCase();

  let context = "";

  if (lower.includes("portfolio") || lower.includes("holding")) {
    const portfolio = await buildPortfolio(userId);
    toolsUsed.push("get_user_portfolio");
    context += `\nPortfolio: ${JSON.stringify(portfolio, null, 2)}`;
  }

  if (lower.includes("gold") || lower.includes("xau") || lower.includes("paxg")) {
    const gold = marketService.getPrice("XAU") || marketService.getPrice("PAXG");
    const goldNews = newsService.getNews({ category: "gold", limit: 3 });
    toolsUsed.push("get_asset_price", "get_latest_news");
    context += `\nGold price: ${JSON.stringify(gold)}\nGold news: ${goldNews.articles.map((a) => a.title).join("; ")}`;
  }

  if (lower.includes("news") || lower.includes("sentiment")) {
    const category = lower.includes("gold") ? "gold" : "crypto";
    const news = newsService.getNews({ category, limit: 5 });
    const sentiment = analyzeSentiment(news.articles);
    toolsUsed.push("get_latest_news", "analyze_news_sentiment");
    context += `\nNews sentiment (${category}): ${JSON.stringify(sentiment)}\nHeadlines: ${news.articles.map((a) => a.title).join("; ")}`;
  }

  if (lower.includes("price") || lower.includes("market") || lower.includes("btc") || lower.includes("bitcoin")) {
    const overview = await executeTool("get_market_overview", {}, userId);
    toolsUsed.push("get_market_overview");
    context += `\nMarket: ${JSON.stringify(overview)}`;
  }

  const response = context
    ? `Here's what I found:\n${context}\n\nNote: this is educational analysis, not financial advice.`
    : `I can help with market prices, news, sentiment, and your portfolio. Try asking about gold, BTC, or your holdings.`;

  return { response, toolsUsed: [...new Set(toolsUsed)] };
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
    systemInstruction: SYSTEM_PROMPT,
    tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
  });

  const history = historyOverride ?? (await getChatHistory(userId));
  const geminiHistory = buildGeminiHistory(history, message);

  const chat = chatModel.startChat({ history: geminiHistory });
  const toolsUsed = [];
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
        modelUsed: model,
      };
    }

    const functionResponses = [];

    for (const call of functionCalls) {
      toolsUsed.push(call.name);
      const toolResult = await executeTool(call.name, call.args || {}, userId);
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
    modelUsed: model,
  };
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

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: message },
  ];

  const toolsUsed = [];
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
    };
  }

  return {
    response: "I reached my analysis limit for this request. Please try a more specific question.",
    toolsUsed: [...new Set(toolsUsed)],
  };
};

const runAgent = async (message, userId) => {
  if (isValidGeminiKey(process.env.GEMINI_API_KEY)) {
    try {
      return await runGeminiAgent(message, userId);
    } catch (error) {
      const msg = error.message || "";
      const status = error.status || error.response?.status;
      console.error("All Gemini models failed, using fallback:", msg.slice(0, 120));
      const fallback = await runFallbackAgent(message, userId);

      if (status === 429 || msg.includes("429") || msg.includes("quota")) {
        fallback.response +=
          "\n\n(Gemini free-tier minute limit reached — wait about 60 seconds and send your message again for full AI chat.)";
      } else {
        fallback.response +=
          "\n\n(Note: full Gemini AI was unavailable for this request — answered using basic mode instead.)";
      }
      return fallback;
    }
  }

  if (isValidOpenAIKey(process.env.OPENAI_API_KEY)) {
    return runOpenAIAgent(message, userId);
  }

  return runFallbackAgent(message, userId);
};

const saveChat = async (userId, role, content, toolsUsed = []) => {
  const retentionDays = getChatRetentionDays();
  const expiresAt = new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000);

  return ChatMessage.create({
    user: userId,
    role,
    content,
    toolsUsed,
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
