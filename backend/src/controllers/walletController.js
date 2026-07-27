const User = require("../models/User");
const Transaction = require("../models/Transaction");
const marketService = require("../services/marketService");
const {
  getHoldings,
  getAvailableBalance,
  getAvailableQuantity,
} = require("../services/holdingsService");

exports.getTradingAvailability = async (req, res) => {
  try {
    const normalizedAsset = req.params.asset?.trim().toUpperCase();

    if (!normalizedAsset) {
      return res.status(400).json({ message: "Asset required" });
    }

    const holdings = await getHoldings(req.user._id);
    const ownedQuantity = holdings[normalizedAsset]?.quantity || 0;
    const availableBalance = await getAvailableBalance(req.user);
    const availableQuantity = await getAvailableQuantity(
      req.user._id,
      normalizedAsset
    );
    const marketData = marketService.getPrice(normalizedAsset);

    res.json({
      asset: normalizedAsset,
      balance: req.user.balance,
      availableBalance,
      ownedQuantity,
      availableQuantity,
      lockedQuantity: Math.max(0, ownedQuantity - availableQuantity),
      marketPrice: marketData?.price ?? null,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

exports.deposit = async (req, res) => {
  try {
    const { amount } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ message: "Invalid deposit amount" });
    }

    req.user.balance += Number(amount);
    await req.user.save();

    await Transaction.create({
      user: req.user._id,
      type: "deposit",
      totalAmount: Number(amount),
    });

    res.json({
      message: "Deposit successful",
      balance: req.user.balance,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

exports.sell = async (req, res) => {
  try {
    const { asset, quantity } = req.body;
    const normalizedAsset = asset?.trim().toUpperCase();
    const numericQuantity = Number(quantity);

    if (!normalizedAsset || isNaN(numericQuantity) || numericQuantity <= 0) {
      return res.status(400).json({ message: "Invalid sell request" });
    }

    const marketData = marketService.getPrice(normalizedAsset);
    if (!marketData) {
      return res.status(400).json({ message: "Asset not supported" });
    }

    const sellPrice = marketData.price;
    const totalAmount = sellPrice * numericQuantity;
    const availableQuantity = await getAvailableQuantity(req.user._id, normalizedAsset);

    if (availableQuantity < numericQuantity) {
      return res.status(400).json({
        message: "Not enough available asset (some quantity locked in open sell orders)",
      });
    }

    req.user.balance += totalAmount;
    await req.user.save();

    await Transaction.create({
      user: req.user._id,
      type: "sell",
      asset: normalizedAsset,
      quantity: numericQuantity,
      price: sellPrice,
      totalAmount,
    });

    res.json({
      message: "Sell successful",
      balance: req.user.balance,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

exports.buy = async (req, res) => {
  try {
    const { asset, quantity } = req.body;
    const normalizedAsset = asset?.trim().toUpperCase();
    const numericQuantity = Number(quantity);

    if (!normalizedAsset || isNaN(numericQuantity) || numericQuantity <= 0) {
      return res.status(400).json({ message: "Invalid buy request" });
    }

    const marketData = marketService.getPrice(normalizedAsset);
    if (!marketData) {
      return res.status(400).json({ message: "Asset not supported" });
    }

    const buyPrice = marketData.price;
    const totalCost = buyPrice * numericQuantity;
    const availableBalance = await getAvailableBalance(req.user);

    if (availableBalance < totalCost) {
      return res.status(400).json({
        message: "Insufficient available balance (funds locked in open orders)",
      });
    }

    req.user.balance -= totalCost;
    await req.user.save();

    await Transaction.create({
      user: req.user._id,
      type: "buy",
      asset: normalizedAsset,
      quantity: numericQuantity,
      price: buyPrice,
      totalAmount: totalCost,
    });

    res.json({
      message: "Buy successful",
      balance: req.user.balance,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

exports.withdraw = async (req, res) => {
  try {
    const { amount } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ message: "Invalid withdraw amount" });
    }

    if (req.user.balance < amount) {
      return res.status(400).json({ message: "Insufficient balance" });
    }

    req.user.balance -= Number(amount);
    await req.user.save();

    await Transaction.create({
      user: req.user._id,
      type: "withdraw",
      totalAmount: Number(amount),
    });

    res.json({
      message: "Withdraw successful",
      balance: req.user.balance,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};
