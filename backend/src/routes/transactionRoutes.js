const express = require("express");
const router = express.Router();
const transactionController = require("../controllers/transactionController");
const authMiddleware = require("../middleware/authMiddleware");

// Protected route
router.get("/", authMiddleware, transactionController.getHistory);

module.exports = router;