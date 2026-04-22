const express = require("express");
const router = express.Router();
const { handleChat, startSession } = require("../controllers/chatController");
const HolidayPackage = require("../models/HolidayPackage");

// POST /api/chat - main chat endpoint
router.post("/", handleChat);

// POST /api/chat/start - initialize a new session
router.post("/start", startSession);

// GET /api/chat/packages - browse all packages (for debugging/admin)
router.get("/packages", async (req, res) => {
  try {
    const { destination, packageType, startCity, minBudget, maxBudget } = req.query;
    const query = {};
    if (destination) query.destination = new RegExp(destination, "i");
    if (packageType) query.packageType = packageType;
    if (startCity) query.startCity = new RegExp(startCity, "i");
    if (maxBudget) query.perPersonPrice = { $lte: parseInt(maxBudget) };
    if (minBudget) query.perPersonPrice = { ...query.perPersonPrice, $gte: parseInt(minBudget) };

    const packages = await HolidayPackage.find(query).sort({ perPersonPrice: -1 });
    res.json({ count: packages.length, packages });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch packages" });
  }
});

module.exports = router;
