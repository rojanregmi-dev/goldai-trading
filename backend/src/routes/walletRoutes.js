const express = require("express");
const router = express.Router();
const walletController = require("../controllers/walletController");
const authMiddleware = require("../middleware/authMiddleware");

router.get(
  "/availability/:asset",
  authMiddleware,
  walletController.getTradingAvailability
);
router.post("/deposit", authMiddleware, walletController.deposit);
router.post("/sell", authMiddleware, walletController.sell);
router.post("/buy", authMiddleware, walletController.buy);
router.post("/withdraw", authMiddleware, walletController.withdraw);

module.exports = router;