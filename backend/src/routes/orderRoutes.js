const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const orderController = require("../controllers/orderController");

router.post("/", authMiddleware, orderController.createOrder);
router.patch("/:orderId/cancel", authMiddleware, orderController.cancelOrder);
router.get("/", authMiddleware, orderController.getMyOrders);
router.get("/orderbook/:asset", orderController.getOrderBook);

module.exports = router;