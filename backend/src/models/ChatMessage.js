const mongoose = require("mongoose");

const getRetentionDays = () =>
  Math.max(1, Number(process.env.CHAT_RETENTION_DAYS) || 30);

const getExpiresAt = () =>
  new Date(Date.now() + getRetentionDays() * 24 * 60 * 60 * 1000);

const chatMessageSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ["user", "assistant", "system"],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    toolsUsed: {
      type: [String],
      default: [],
    },
    richContent: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: getExpiresAt,
    },
  },
  { timestamps: true }
);

chatMessageSchema.index({ user: 1, createdAt: -1 });
chatMessageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("ChatMessage", chatMessageSchema);
module.exports.getRetentionDays = getRetentionDays;
