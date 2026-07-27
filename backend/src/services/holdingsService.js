const Transaction = require("../models/Transaction");
const Order = require("../models/Order");

const getHoldings = async (userId) => {
  const transactions = await Transaction.find({ user: userId });
  const holdings = {};

  for (const tx of transactions) {
    if (tx.type === "buy") {
      if (!holdings[tx.asset]) {
        holdings[tx.asset] = { quantity: 0, totalSpent: 0 };
      }
      holdings[tx.asset].quantity += tx.quantity;
      holdings[tx.asset].totalSpent += tx.totalAmount;
    }

    if (tx.type === "sell" && holdings[tx.asset]) {
      const beforeQty = holdings[tx.asset].quantity;
      const avgCost = beforeQty > 0 ? holdings[tx.asset].totalSpent / beforeQty : 0;
      holdings[tx.asset].quantity -= tx.quantity;
      holdings[tx.asset].totalSpent -= avgCost * tx.quantity;
    }
  }

  for (const asset in holdings) {
    if (holdings[asset].quantity <= 0) {
      delete holdings[asset];
    }
  }

  return holdings;
};

const getLockedBuyFunds = async (userId, excludeOrderId = null) => {
  const query = {
    user: userId,
    side: "buy",
    orderType: "limit",
    status: { $in: ["open", "partial"] },
  };
  if (excludeOrderId) query._id = { $ne: excludeOrderId };

  const openBuyOrders = await Order.find(query);

  let locked = 0;
  for (const order of openBuyOrders) {
    // Escrowed buys already reduced user.balance — only lock legacy non-escrow orders
    if ((order.escrowAmount || 0) > 0) continue;
    const remaining = order.quantity - order.filledQuantity;
    locked += remaining * order.limitPrice;
  }
  return locked;
};

const getLockedSellQuantity = async (userId, asset, excludeOrderId = null) => {
  const query = {
    user: userId,
    asset: asset.toUpperCase(),
    side: "sell",
    orderType: "limit",
    status: { $in: ["open", "partial"] },
  };
  if (excludeOrderId) query._id = { $ne: excludeOrderId };

  const openSellOrders = await Order.find(query);

  let locked = 0;
  for (const order of openSellOrders) {
    locked += order.quantity - order.filledQuantity;
  }
  return locked;
};

const getAvailableBalance = async (user, excludeOrderId = null) => {
  const lockedFunds = await getLockedBuyFunds(user._id, excludeOrderId);
  return user.balance - lockedFunds;
};

const getAvailableQuantity = async (userId, asset, excludeOrderId = null) => {
  const holdings = await getHoldings(userId);
  const owned = holdings[asset.toUpperCase()]?.quantity || 0;
  const locked = await getLockedSellQuantity(userId, asset, excludeOrderId);
  return owned - locked;
};

module.exports = {
  getHoldings,
  getLockedBuyFunds,
  getLockedSellQuantity,
  getAvailableBalance,
  getAvailableQuantity,
};
