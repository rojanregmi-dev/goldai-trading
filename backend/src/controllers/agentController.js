const agentService = require("../services/agentService");

exports.chat = async (req, res) => {
  try {
    const { message } = req.body;

    if (!message?.trim()) {
      return res.status(400).json({ message: "Message is required" });
    }

    await agentService.saveChat(req.user._id, "user", message.trim());

    const { response, toolsUsed } = await agentService.runAgent(
      message.trim(),
      req.user._id
    );

    await agentService.saveChat(req.user._id, "assistant", response, toolsUsed);

    res.json({ response, toolsUsed });
  } catch (error) {
    console.error("Agent error:", error);

    const msg = error.message || "";
    let hint = "AI request failed.";

    if (msg.includes("SERVICE_DISABLED") || msg.includes("has not been used")) {
      hint =
        "Enable the Gemini API in Google AI Studio / Cloud Console, then wait a few minutes and retry.";
    } else if (msg.includes("429") || msg.includes("quota") || msg.includes("limit: 0")) {
      hint =
        "Your Gemini key has no free quota for gemini-2.0-flash (limit: 0). Set GEMINI_MODEL=gemini-2.5-flash in .env and restart the backend.";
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
