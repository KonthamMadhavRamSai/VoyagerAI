const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const chatRoutes = require("./routes/chat");

const app = express();
const PORT = process.env.PORT || 5000;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({ origin: "http://localhost:3000", credentials: true }));
app.use(express.json());

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use("/api/chat", chatRoutes);

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "TravelAssist API running",
    mongo: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log(`📡 API health: http://localhost:${PORT}/api/health`);
});

// ─── MongoDB connection ───────────────────────────────────────────────────────
mongoose
  .connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
  })
  .then(() => {
    console.log("✅ MongoDB connected:", process.env.MONGO_URI);
  })
  .catch((err) => {
    console.error("❌ MongoDB connection failed:", err.message);
    console.error("⚠️ API is running, but database-backed routes may fail until MongoDB is available.");
  });

module.exports = app;
