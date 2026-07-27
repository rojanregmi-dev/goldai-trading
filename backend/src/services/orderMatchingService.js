const Order = require("../models/Order");
const Transaction = require("../models/Transaction");
const User = require("../models/User");
const marketService = require("./marketService");
const { getAvailableQuantity, getAvailableBalance } = require("./holdingsService");

const matchOrders = async () => {
  try {
    const pendingOrders = await Order.find({
      status: { $in: ["open", "partial"] },
      orderType: "limit",
    });

    for (const order of pendingOrders) {
      await processOrder(order);
    }
  } catch (error) {
    console.error("Matching error:", error.message);
  }
};

const migrateLegacyEscrow = async (order) => {
  if (
    order.side !== "buy" ||
    order.orderType !== "limit" ||
    (order.escrowAmount || 0) > 0
  ) {
    return order;
  }

  const remaining = order.quantity - order.filledQuantity;
  if (remaining <= 0) return order;

  const needed = remaining * order.limitPrice;
  const user = await User.findById(order.user);
  if (!user || user.balance < needed) return order;

  user.balance -= needed;
  order.escrowAmount = needed;
  await user.save();
  await order.save();
  return order;
};

const processOrder = async (order) => {
  const fresh = await Order.findById(order._id);
  if (!fresh) return;

  await migrateLegacyEscrow(fresh);

  if (fresh.side === "buy") {
    await matchBuyOrder(fresh);
  } else {
    await matchSellOrder(fresh);
  }
};

const matchBuyOrder = async (buyOrder) => {
  let remainingQty = buyOrder.quantity - buyOrder.filledQuantity;
  if (remainingQty <= 0) return;

  const sellOrders = await Order.find({
    asset: buyOrder.asset,
    side: "sell",
    status: { $in: ["open", "partial"] },
    limitPrice: { $lte: buyOrder.limitPrice },
  }).sort({ limitPrice: 1, createdAt: 1 });

  for (const sellOrder of sellOrders) {
    remainingQty = buyOrder.quantity - buyOrder.filledQuantity;
    if (remainingQty <= 0) break;

    const sellRemaining = sellOrder.quantity - sellOrder.filledQuantity;
    const fillQty = Math.min(remainingQty, sellRemaining);

    if (fillQty <= 0) continue;

    await executeTrade(buyOrder, sellOrder, fillQty, sellOrder.limitPrice);
  }

  remainingQty = buyOrder.quantity - buyOrder.filledQuantity;

  if (remainingQty > 0) {
    const marketData = marketService.getPrice(buyOrder.asset);
    if (!marketData) return;

    await executeMarketFill(buyOrder, remainingQty, marketData.price);
  }
};

const matchSellOrder = async (sellOrder) => {
  let remainingQty = sellOrder.quantity - sellOrder.filledQuantity;
  if (remainingQty <= 0) return;

  const buyOrders = await Order.find({
    asset: sellOrder.asset,
    side: "buy",
    status: { $in: ["open", "partial"] },
    limitPrice: { $gte: sellOrder.limitPrice },
  }).sort({ limitPrice: -1, createdAt: 1 });

  for (const buyOrder of buyOrders) {
    remainingQty = sellOrder.quantity - sellOrder.filledQuantity;
    if (remainingQty <= 0) break;

    const buyRemaining = buyOrder.quantity - buyOrder.filledQuantity;
    const fillQty = Math.min(remainingQty, buyRemaining);

    if (fillQty <= 0) continue;

    await executeTrade(buyOrder, sellOrder, fillQty, buyOrder.limitPrice);
  }

  remainingQty = sellOrder.quantity - sellOrder.filledQuantity;

  if (remainingQty > 0) {
    const marketData = marketService.getPrice(sellOrder.asset);
    if (!marketData) return;

    await executeMarketFill(sellOrder, remainingQty, marketData.price);
  }
};

const executeTrade = async (buyOrder, sellOrder, quantity, price) => {
  const buyer = await User.findById(buyOrder.user);
  const seller = await User.findById(sellOrder.user);

  const totalAmount = price * quantity;

  if (buyer.balance < totalAmount && (buyOrder.escrowAmount || 0) < quantity * buyOrder.limitPrice) {
    return;
  }

  const buyerEscrow = buyOrder.escrowAmount || 0;
  const buyerReserved = quantity * buyOrder.limitPrice;

  if (buyerEscrow >= buyerReserved) {
    buyer.balance += (buyOrder.limitPrice - price) * quantity;
    buyOrder.escrowAmount = buyerEscrow - buyerReserved;
  } else {
    const buyerAvailable = await getAvailableBalance(buyer, buyOrder._id);
    if (buyerAvailable < totalAmount) return;
    buyer.balance -= totalAmount;
  }

  const sellerAvailable = await getAvailableQuantity(seller._id, buyOrder.asset, sellOrder._id);
  if (sellerAvailable < quantity) return;

  seller.balance += totalAmount;

  await buyer.save();
  await seller.save();

  await Transaction.create({
    user: buyer._id,
    type: "buy",
    asset: buyOrder.asset,
    quantity,
    price,
    totalAmount,
  });

  await Transaction.create({
    user: seller._id,
    type: "sell",
    asset: sellOrder.asset,
    quantity,
    price,
    totalAmount,
  });

  buyOrder.filledQuantity += quantity;
  sellOrder.filledQuantity += quantity;

  buyOrder.status =
    buyOrder.filledQuantity === buyOrder.quantity ? "filled" : "partial";

  sellOrder.status =
    sellOrder.filledQuantity === sellOrder.quantity ? "filled" : "partial";

  await buyOrder.save();
  await sellOrder.save();
};

const executeMarketFill = async (order, quantity, marketPrice) => {
  if (order.side === "buy" && marketPrice > order.limitPrice) return;
  if (order.side === "sell" && marketPrice < order.limitPrice) return;

  const user = await User.findById(order.user);
  const totalAmount = marketPrice * quantity;
  const reservedForFill = quantity * order.limitPrice;

  if (order.side === "buy") {
    const escrow = order.escrowAmount || 0;

    if (escrow >= reservedForFill) {
      user.balance += (order.limitPrice - marketPrice) * quantity;
      order.escrowAmount = escrow - reservedForFill;
    } else {
      const availableBalance = await getAvailableBalance(user, order._id);
      if (availableBalance < totalAmount) return;
      user.balance -= totalAmount;
    }
  } else {
    const availableQuantity = await getAvailableQuantity(user._id, order.asset, order._id);
    if (availableQuantity < quantity) return;
    user.balance += totalAmount;
  }

  await user.save();

  await Transaction.create({
    user: user._id,
    type: order.side,
    asset: order.asset,
    quantity,
    price: marketPrice,
    totalAmount,
  });

  order.filledQuantity += quantity;

  order.status =
    order.filledQuantity === order.quantity ? "filled" : "partial";

  await order.save();
};

module.exports = { matchOrders };
