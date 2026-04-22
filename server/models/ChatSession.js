const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ["user", "bot"], required: true },
  content: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
});

const chatSessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    messages: [messageSchema],
    collectedFields: {
      destination: String,
      packageType: String,
      origin: String,
      duration: String,
      budget: String,
    },
    stage: {
      type: String,
      enum: ["gathering", "confirming", "recommending"],
      default: "gathering",
    },
    recommendedPackages: [
      { type: mongoose.Schema.Types.ObjectId, ref: "HolidayPackage" },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("ChatSession", chatSessionSchema);
