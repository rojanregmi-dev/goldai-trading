const analyticsService = require("../services/analyticsService");
const EducationalSuggestion = require("../models/EducationalSuggestion");
const ChatMessage = require("../models/ChatMessage");

exports.getOverview = async (req, res) => {
  try {
    const overview = await analyticsService.getAdminOverview();
    res.json(overview);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load admin overview" });
  }
};

exports.listUsers = async (req, res) => {
  try {
    const users = await analyticsService.listUsersWithSummary();
    res.json({ users });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to list users" });
  }
};

exports.getUserDetail = async (req, res) => {
  try {
    const analytics = await analyticsService.getUserAnalytics(req.params.userId);
    if (!analytics) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json(analytics);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load user analytics" });
  }
};

exports.getUserChat = async (req, res) => {
  try {
    const messages = await ChatMessage.find({ user: req.params.userId })
      .sort({ createdAt: 1 })
      .limit(100);
    res.json({ messages });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load chat" });
  }
};

exports.createSuggestion = async (req, res) => {
  try {
    const { asset, title, message, rationale, patternContext } = req.body;

    if (!asset?.trim() || !title?.trim() || !message?.trim()) {
      return res.status(400).json({ message: "Asset, title, and message are required" });
    }

    const disclaimer =
      "Educational only — not financial advice. Do your own research before any decision.";

    const suggestion = await EducationalSuggestion.create({
      user: req.params.userId,
      createdBy: req.user._id,
      asset: asset.trim().toUpperCase(),
      title: title.trim(),
      message: `${message.trim()}\n\n${disclaimer}`,
      rationale: rationale?.trim() || "",
      patternContext: patternContext?.trim() || "",
    });

    res.status(201).json({ suggestion });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to send suggestion" });
  }
};

exports.listSuggestions = async (req, res) => {
  try {
    const suggestions = await EducationalSuggestion.find()
      .populate("user", "email")
      .populate("createdBy", "email")
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ suggestions });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load suggestions" });
  }
};
