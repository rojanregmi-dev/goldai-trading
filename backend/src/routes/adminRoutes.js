const express = require("express");
const adminController = require("../controllers/adminController");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

const router = express.Router();

router.use(authMiddleware);
router.use(adminMiddleware);

router.get("/overview", adminController.getOverview);
router.get("/users", adminController.listUsers);
router.get("/users/:userId", adminController.getUserDetail);
router.get("/users/:userId/chat", adminController.getUserChat);
router.post("/users/:userId/suggestions", adminController.createSuggestion);
router.get("/suggestions", adminController.listSuggestions);

module.exports = router;
