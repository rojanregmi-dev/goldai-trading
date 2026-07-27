const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    asset: {
      type: String,
      required: true,
      uppercase: true,
    },

    side: {
      type: String,
      enum: ["buy", "sell"],
      required: true,
    },

    orderType: {
      type: String,
      enum: ["market", "limit"],
      required: true,
    },

    quantity: {
      type: Number,
      required: true,
    },

    limitPrice: {
      type: Number, // only required for limit orders
    },

    status: {
      type: String,
      enum: ["open", "filled", "partial", "cancelled"],
      default: "open",
    },

    filledQuantity: {
      type: Number,
      default: 0,
    },

    escrowAmount: {
      type: Number,
      default: 0,
    },

  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);