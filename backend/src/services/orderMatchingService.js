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

const processOrder = async (order) => {
  if (order.side === "buy") {
    await matchBuyOrder(order);
  } else {
    await matchSellOrder(order);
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

  if (buyer.balance < totalAmount) return;

  const buyerAvailable = await getAvailableBalance(buyer);
  if (buyerAvailable < totalAmount) return;

  const sellerAvailable = await getAvailableQuantity(seller._id, buyOrder.asset);
  if (sellerAvailable < quantity) return;

  buyer.balance -= totalAmount;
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

  if (order.side === "buy") {
    const availableBalance = await getAvailableBalance(user);
    if (availableBalance < totalAmount) return;
    user.balance -= totalAmount;
  } else {
    const availableQuantity = await getAvailableQuantity(user._id, order.asset);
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