require("dotenv").config();
require("./services/marketService");

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/database");
const authRoutes = require("./routes/authRoutes");
const authMiddleware = require("./middleware/authMiddleware");
const walletRoutes = require("./routes/walletRoutes");
const portfolioRoutes = require("./routes/portfolioRoutes");
const transactionRoutes = require("./routes/transactionRoutes");
const orderRoutes = require("./routes/orderRoutes");
const newsRoutes = require("./routes/newsRoutes");
const agentRoutes = require("./routes/agentRoutes");
const adminRoutes = require("./routes/adminRoutes");
const suggestionRoutes = require("./routes/suggestionRoutes");
const { isAdminUser } = require("./middleware/adminMiddleware");
const { matchOrders } = require("./services/orderMatchingService");
const marketService = require("./services/marketService");
const agentService = require("./services/agentService");

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.get("/api/profile", authMiddleware, (req, res) => {
  res.json({
    ...req.user.toObject(),
    isAdmin: isAdminUser(req.user),
  });
});
app.use("/api/wallet", walletRoutes);
app.use("/api/portfolio", portfolioRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/news", newsRoutes);
app.use("/api/agent", agentRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/suggestions", suggestionRoutes);

app.get("/api/market/gold", (req, res) => {
  res.json({ assets: marketService.getGoldAssets(), ...marketService.getStatus() });
});

app.get("/api/market", (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  res.json({
    coins: marketService.getMarketList(limit),
    ...marketService.getStatus(),
  });
});

app.get("/api/market/coin/:id", async (req, res) => {
  try {
    const coin = await marketService.getCoinDetail(req.params.id);
    res.json(coin);
  } catch (error) {
    const status = error.response?.status || 500;
    res.status(status).json({
      message: error.response?.data?.status?.error_message || "Failed to fetch coin",
    });
  }
});

app.get("/api/market/coin/:id/chart", async (req, res) => {
  try {
    const days = Math.min(Number(req.query.days) || 1, 365);
    const chart = await marketService.getCoinChart(req.params.id, days);
    res.json(chart);
  } catch (error) {
    const status = error.response?.status || 500;
    res.status(status).json({
      message: error.response?.data?.status?.error_message || "Failed to fetch chart",
    });
  }
});


const PORT = process.env.PORT || 5000;

// Proper async startup
const startServer = async () => {
  try {
    await connectDB();

    app.get("/", (req, res) => {
      res.send("GoldAI Trading API running");
    });

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
    
    setInterval(() => {
      matchOrders();
    }, 5000);

    agentService.cleanupExpiredChats().catch(() => {});
    setInterval(() => {
      agentService.cleanupExpiredChats().catch(() => {});
    }, 24 * 60 * 60 * 1000);

  } catch (error) {
    console.error("Failed to start server");
    process.exit(1);
  }
};

startServer();