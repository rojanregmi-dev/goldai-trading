const User = require("../models/User");
const Order = require("../models/Order");
const Transaction = require("../models/Transaction");
const ChatMessage = require("../models/ChatMessage");
const EducationalSuggestion = require("../models/EducationalSuggestion");
const { getHoldings } = require("./holdingsService");
const marketService = require("./marketService");

const CHAT_KEYWORDS = [
  "btc", "bitcoin", "eth", "ethereum", "gold", "xau", "paxg",
  "sol", "portfolio", "buy", "sell", "news", "chart", "risk",
];

const GOLD_ASSETS = new Set(["XAU", "PAXG", "XAUT"]);
const CRYPTO_ASSETS = new Set(["BTC", "ETH", "SOL", "XRP", "BNB", "ADA", "DOGE"]);

const analyzeChatTopics = (messages) => {
  const text = messages
    .map((m) => m.content)
    .join(" ")
    .toLowerCase();

  const topics = CHAT_KEYWORDS.filter((kw) => text.includes(kw));
  const userQuestions = messages.filter((m) => m.role === "user").length;

  return {
    topics: [...new Set(topics)].slice(0, 8),
    messageCount: messages.length,
    userQuestions,
    lastChatAt: messages.length ? messages[messages.length - 1].createdAt : null,
  };
};

const analyzeTradingActivity = (transactions, orders) => {
  const trades = transactions.filter((t) => t.type === "buy" || t.type === "sell");
  const buys = trades.filter((t) => t.type === "buy");
  const sells = trades.filter((t) => t.type === "sell");

  const assetVolume = {};
  for (const tx of trades) {
    if (!tx.asset) continue;
    assetVolume[tx.asset] = (assetVolume[tx.asset] || 0) + (tx.totalAmount || 0);
  }

  const topAssets = Object.entries(assetVolume)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([asset, volume]) => ({ asset, volume }));

  const openOrders = orders.filter((o) => o.status === "open" || o.status === "partial").length;

  return {
    totalTrades: trades.length,
    buyCount: buys.length,
    sellCount: sells.length,
    buySellRatio: sells.length ? (buys.length / sells.length).toFixed(2) : buys.length,
    topAssets,
    openOrders,
    totalDeposits: transactions.filter((t) => t.type === "deposit").length,
  };
};

const analyzeHoldings = async (userId) => {
  const holdings = await getHoldings(userId);
  const assets = Object.keys(holdings);

  let goldWeight = 0;
  let cryptoWeight = 0;
  let totalValue = 0;

  const breakdown = [];

  for (const asset of assets) {
    const market = marketService.getPrice(asset);
    const value = (holdings[asset].quantity || 0) * (market?.price || 0);
    totalValue += value;

    breakdown.push({
      asset,
      quantity: holdings[asset].quantity,
      value,
      type: GOLD_ASSETS.has(asset) ? "gold" : "crypto",
    });

    if (GOLD_ASSETS.has(asset)) goldWeight += value;
    else cryptoWeight += value;
  }

  const goldPercent = totalValue ? Math.round((goldWeight / totalValue) * 100) : 0;
  const cryptoPercent = totalValue ? Math.round((cryptoWeight / totalValue) * 100) : 0;

  return {
    assetCount: assets.length,
    totalValue,
    goldPercent,
    cryptoPercent,
    breakdown,
    concentration: breakdown.length === 1 ? "high" : breakdown.length <= 2 ? "medium" : "diversified",
  };
};

const deriveInvestorProfile = (trading, holdings, chat) => {
  if (trading.totalTrades === 0 && holdings.assetCount === 0) {
    return { label: "New explorer", description: "Registered but little or no trading activity yet." };
  }
  if (holdings.goldPercent >= 50) {
    return { label: "Gold-focused", description: "Portfolio leans toward gold-backed assets." };
  }
  if (trading.totalTrades >= 10 && trading.buyCount > trading.sellCount * 2) {
    return { label: "Active accumulator", description: "Frequent buyer with more buys than sells." };
  }
  if (trading.totalTrades >= 8) {
    return { label: "Active trader", description: "Regular trading activity across sessions." };
  }
  if (holdings.concentration === "diversified") {
    return { label: "Diversified holder", description: "Spread across multiple assets." };
  }
  if (chat.topics.includes("gold") || chat.topics.includes("xau")) {
    return { label: "Gold curious", description: "Shows interest in gold via chat topics." };
  }
  return { label: "Learning investor", description: "Building experience on the platform." };
};

const buildEducationalIdeas = (trading, holdings, chat, profile) => {
  const ideas = [];

  if (holdings.goldPercent < 15 && (chat.topics.includes("gold") || chat.topics.includes("xau"))) {
    ideas.push({
      asset: "PAXG",
      title: "Explore gold exposure (PAXG)",
      rationale: "User chats about gold but holds little gold — educational intro to gold-backed tokens.",
    });
  }

  if (holdings.concentration === "high" && holdings.breakdown[0]) {
    ideas.push({
      asset: "ETH",
      title: "Learn about diversification",
      rationale: `Portfolio is concentrated in ${holdings.breakdown[0].asset}. Educational note on spreading risk.`,
    });
  }

  if (trading.totalTrades >= 5 && !trading.topAssets.find((a) => a.asset === "BTC")) {
    ideas.push({
      asset: "BTC",
      title: "Study BTC market structure",
      rationale: "Active trader hasn't focused on BTC — educational overview of market leader.",
    });
  }

  if (chat.topics.includes("chart") || chat.topics.includes("news")) {
    ideas.push({
      asset: "BTC",
      title: "Combine news + chart analysis",
      rationale: "User asks about charts/news — suggest structured research workflow.",
    });
  }

  if (!ideas.length) {
    ideas.push({
      asset: "BTC",
      title: "Market fundamentals overview",
      rationale: `General educational suggestion for ${profile.label} profile.`,
    });
  }

  return ideas.slice(0, 3);
};

const getUserAnalytics = async (userId) => {
  const [user, transactions, orders, chatMessages, suggestions] = await Promise.all([
    User.findById(userId).select("-passwordHash"),
    Transaction.find({ user: userId }).sort({ createdAt: -1 }),
    Order.find({ user: userId }).sort({ createdAt: -1 }),
    ChatMessage.find({ user: userId }).sort({ createdAt: 1 }).limit(50),
    EducationalSuggestion.find({ user: userId }).sort({ createdAt: -1 }).limit(10),
  ]);

  if (!user) return null;

  const chat = analyzeChatTopics(chatMessages);
  const trading = analyzeTradingActivity(transactions, orders);
  const holdings = await analyzeHoldings(userId);
  const profile = deriveInvestorProfile(trading, holdings, chat);
  const educationalIdeas = buildEducationalIdeas(trading, holdings, chat, profile);

  return {
    user: {
      id: user._id,
      email: user.email,
      balance: user.balance,
      role: user.role,
      createdAt: user.createdAt,
    },
    chat,
    trading,
    holdings,
    profile,
    educationalIdeas,
    recentTransactions: transactions.slice(0, 10),
    recentOrders: orders.slice(0, 10),
    recentChat: chatMessages.slice(-15).map((m) => ({
      role: m.role,
      content: m.content,
      toolsUsed: m.toolsUsed,
      createdAt: m.createdAt,
    })),
    suggestionsSent: suggestions.length,
    lastSuggestionAt: suggestions[0]?.createdAt || null,
  };
};

const getAdminOverview = async () => {
  const [userCount, tradeCount, chatCount, suggestionCount, recentUsers] = await Promise.all([
    User.countDocuments(),
    Transaction.countDocuments({ type: { $in: ["buy", "sell"] } }),
    ChatMessage.countDocuments(),
    EducationalSuggestion.countDocuments(),
    User.find().sort({ createdAt: -1 }).limit(5).select("email balance createdAt role"),
  ]);

  return {
    userCount,
    tradeCount,
    chatCount,
    suggestionCount,
    recentUsers,
  };
};

const listUsersWithSummary = async () => {
  const users = await User.find().select("-passwordHash").sort({ createdAt: -1 });

  const summaries = await Promise.all(
    users.map(async (user) => {
      const [tradeCount, chatCount, lastChat, suggestionCount] = await Promise.all([
        Transaction.countDocuments({ user: user._id, type: { $in: ["buy", "sell"] } }),
        ChatMessage.countDocuments({ user: user._id }),
        ChatMessage.findOne({ user: user._id }).sort({ createdAt: -1 }).select("createdAt"),
        EducationalSuggestion.countDocuments({ user: user._id }),
      ]);

      const holdings = await analyzeHoldings(user._id);

      return {
        id: user._id,
        email: user.email,
        balance: user.balance,
        role: user.role,
        createdAt: user.createdAt,
        tradeCount,
        chatCount,
        suggestionCount,
        lastChatAt: lastChat?.createdAt || null,
        portfolioValue: holdings.totalValue,
        assetCount: holdings.assetCount,
      };
    })
  );

  return summaries;
};

module.exports = {
  getUserAnalytics,
  getAdminOverview,
  listUsersWithSummary,
};
