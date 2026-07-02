const Transaction = require("../models/Transaction");

exports.getHistory = async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 5;
    const skip = (page - 1) * limit;

    // Build dynamic filter
    const filter = { user: req.user._id };

    if (req.query.type) {
      filter.type = req.query.type; // buy / sell / deposit / withdraw
    }

    const total = await Transaction.countDocuments(filter);

    const transactions = await Transaction.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    res.json({
      page,
      totalPages: Math.ceil(total / limit),
      totalRecords: total,
      transactions,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};