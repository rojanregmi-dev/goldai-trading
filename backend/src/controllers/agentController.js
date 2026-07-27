const agentService = require("../services/agentService");

exports.chat = async (req, res) => {
  try {
    const { message } = req.body;

    if (!message?.trim()) {
      return res.status(400).json({ message: "Message is required" });
    }

    await agentService.saveChat(req.user._id, "user", message.trim());

    const { response, toolsUsed, richContent } = await agentService.runAgent(
      message.trim(),
      req.user._id
    );

    await agentService.saveChat(
      req.user._id,
      "assistant",
      response,
      toolsUsed,
      richContent
    );

    res.json({ response, toolsUsed, richContent });
  } catch (error) {
    console.error("Agent error:", error);

    if (error.status === 429 || error.message === "BUSY") {
      return res.status(429).json({
        message: "Still busy — wait a moment, then tap send again.",
        retryable: true,
      });
    }

    const msg = error.message || "";
    let hint = "Something went wrong — please try again.";

    if (msg.includes("SERVICE_DISABLED") || msg.includes("has not been used")) {
      hint =
        "Enable the Gemini API in Google AI Studio / Cloud Console, then wait a few minutes and retry.";
    } else if (msg.includes("429") || msg.includes("quota") || msg.includes("limit: 0")) {
      hint = "Still busy — please wait a moment and try again.";
    } else if (!process.env.GEMINI_API_KEY) {
      hint = "Add GEMINI_API_KEY to backend/.env and restart the server.";
    }

    res.status(500).json({ message: hint });
  }
};

exports.getHistory = async (req, res) => {
  try {
    const messages = await agentService.getChatHistory(req.user._id);
    const retentionDays = agentService.getChatRetentionDays();

    res.json({
      messages,
      retentionDays,
      storedPerAccount: true,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load chat history" });
  }
};

exports.clearHistory = async (req, res) => {
  try {
    const ChatMessage = require("../models/ChatMessage");
    await ChatMessage.deleteMany({ user: req.user._id });
    res.json({ message: "Chat history cleared" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to clear history" });
  }
};
