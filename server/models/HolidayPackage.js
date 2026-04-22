const mongoose = require("mongoose");

const holidayPackageSchema = new mongoose.Schema({
  packageName: { type: String, required: true },
  destination: { type: String, required: true, index: true },
  packageType: {
    type: String,
    enum: ["Standard", "Premium", "Deluxe", "Luxury"],
    required: true,
    index: true,
  },
  startCity: { type: String, required: true, index: true },
  itinerary: { type: String, required: true },
  placesCovered: [String],
  duration: { type: Number, required: true, index: true }, // in nights
  travelDate: String,
  hotelDetails: String,
  airline: String,
  flightStops: Number,
  onwardsReturnFlightTime: String,
  meals: Number,
  pricePerTwoPersons: Number,
  perPersonPrice: { type: Number, required: true, index: true },
  sightseeingPlacesCovered: String,
  initialPaymentForBooking: Number,
  cancellationRules: String,
  company: { type: String, default: "TravelAssist" },
});

module.exports = mongoose.model("HolidayPackage", holidayPackageSchema);
