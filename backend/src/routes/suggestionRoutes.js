const express = require("express");
const suggestionController = require("../controllers/suggestionController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authMiddleware);

router.get("/", suggestionController.getMySuggestions);
router.patch("/:id/read", suggestionController.markRead);

module.exports = router;
