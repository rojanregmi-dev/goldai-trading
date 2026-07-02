const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const agentController = require("../controllers/agentController");

const router = express.Router();

router.use(authMiddleware);

router.post("/chat", agentController.chat);
router.get("/history", agentController.getHistory);
router.delete("/history", agentController.clearHistory);

module.exports = router;
