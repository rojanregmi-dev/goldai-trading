const Order = require("../models/Order");
const User = require("../models/User");
const { getAvailableBalance, getAvailableQuantity } = require("../services/holdingsService");

exports.createOrder = async (req, res) => {
  try {
    const { asset, side, orderType, quantity, limitPrice } = req.body;

    if (!asset || !side || !orderType || !quantity) {
      return res.status(400).json({ message: "Invalid order data" });
    }

    const numericQuantity = Number(quantity);
    const numericLimitPrice = Number(limitPrice);

    if (isNaN(numericQuantity) || numericQuantity <= 0) {
      return res.status(400).json({ message: "Invalid quantity" });
    }

    const normalizedAsset = asset.toUpperCase();

    if (orderType === "limit" && side === "buy") {
      if (!numericLimitPrice || numericLimitPrice <= 0) {
        return res.status(400).json({ message: "Limit price required for limit buy" });
      }

      const newOrderCost = numericQuantity * numericLimitPrice;
      const effectiveAvailableBalance = await getAvailableBalance(req.user);

      if (effectiveAvailableBalance < newOrderCost) {
        return res.status(400).json({
          message: "Insufficient available balance (funds locked in other orders)",
        });
      }

      req.user.balance -= newOrderCost;
      await req.user.save();
    }

    if (orderType === "limit" && side === "sell") {
      if (!numericLimitPrice || numericLimitPrice <= 0) {
        return res.status(400).json({ message: "Limit price required for limit sell" });
      }

      const availableQuantity = await getAvailableQuantity(req.user._id, normalizedAsset);

      if (availableQuantity < numericQuantity) {
        return res.status(400).json({
          message: "Not enough available asset (some quantity locked in open sell orders)",
        });
      }
    }

    const order = await Order.create({
      user: req.user._id,
      asset: normalizedAsset,
      side,
      orderType,
      quantity: numericQuantity,
      limitPrice: numericLimitPrice,
      status: "open",
      filledQuantity: 0,
      escrowAmount:
        orderType === "limit" && side === "buy"
          ? numericQuantity * numericLimitPrice
          : 0,
    });

    res.json({
      message: "Order created",
      order,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// CANCEL ORDER
exports.cancelOrder = async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // Security: make sure user owns the order
    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized to cancel this order" });
    }

    // Only open or partially filled orders can be cancelled
    if (order.status !== "open" && order.status !== "partial") {
      return res.status(400).json({ message: "Only open or partially filled orders can be cancelled" });
    }

    if (order.side === "buy" && order.orderType === "limit") {
      const user = await User.findById(order.user);
      const remaining = order.quantity - order.filledQuantity;
      const refund =
        order.escrowAmount > 0
          ? order.escrowAmount
          : remaining * order.limitPrice;
      user.balance += refund;
      order.escrowAmount = 0;
      await user.save();
    }

    order.status = "cancelled";
    await order.save();

    res.json({
      message: "Order cancelled successfully",
      order,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// get my orders
exports.getMyOrders = async (req, res) => {
  try {
    const { status } = req.query;

    const filter = { user: req.user._id };

    if (status) {
      if (status === "open") {
        filter.status = { $in: ["open", "partial"] };
      } else {
        filter.status = status;
      }
    }

    const orders = await Order.find(filter).sort({ createdAt: -1 });

    res.json(orders);

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

//get order book
exports.getOrderBook = async (req, res) => {
  try {
    const { asset } = req.params;

    const normalizedAsset = asset.toUpperCase();

    // Only open + partial orders
    const orders = await Order.find({
      asset: normalizedAsset,
      status: { $in: ["open", "partial"] },
      orderType: "limit",
    });

    const bids = {};
    const asks = {};

    for (const order of orders) {
      const remainingQty = order.quantity - order.filledQuantity;
      if (remainingQty <= 0) continue;

      if (order.side === "buy") {
        bids[order.limitPrice] =
          (bids[order.limitPrice] || 0) + remainingQty;
      }

      if (order.side === "sell") {
        asks[order.limitPrice] =
          (asks[order.limitPrice] || 0) + remainingQty;
      }
    }

    // Convert objects → sorted arrays
    const bidArray = Object.entries(bids)
      .map(([price, quantity]) => ({
        price: Number(price),
        quantity,
      }))
      .sort((a, b) => b.price - a.price); // highest first

    const askArray = Object.entries(asks)
      .map(([price, quantity]) => ({
        price: Number(price),
        quantity,
      }))
      .sort((a, b) => a.price - b.price); // lowest first

    res.json({
      asset: normalizedAsset,
      bids: bidArray,
      asks: askArray,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};