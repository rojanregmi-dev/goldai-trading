const EducationalSuggestion = require("../models/EducationalSuggestion");

exports.getMySuggestions = async (req, res) => {
  try {
    const suggestions = await EducationalSuggestion.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20);
    res.json({ suggestions });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load suggestions" });
  }
};

exports.markRead = async (req, res) => {
  try {
    const suggestion = await EducationalSuggestion.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { isRead: true },
      { new: true }
    );

    if (!suggestion) {
      return res.status(404).json({ message: "Suggestion not found" });
    }

    res.json({ suggestion });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to update suggestion" });
  }
};
