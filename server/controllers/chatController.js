const HolidayPackage = require("../models/HolidayPackage");
const ChatSession = require("../models/ChatSession");
const { generateBotReply, buildRecommendationPrompt } = require("./llmController");

// ─── Conversation field extraction ───────────────────────────────────────────

const DESTINATIONS = [
  "goa", "manali", "kerala", "cochin", "gangtok", "darjeeling",
  "jaipur", "udaipur", "jodhpur", "shimla", "dharamshala", "ooty",
  "coorg", "rishikesh", "varanasi", "andaman", "port blair",
  "munnar", "thekkady", "pondicherry", "mysore", "agra",
];

const PACKAGE_TYPES = ["standard", "premium", "deluxe", "luxury"];
const ORIGINS = ["mumbai", "new delhi", "delhi"];
const ORIGIN_MAP = { delhi: "New Delhi", "new delhi": "New Delhi", mumbai: "Mumbai" };

function extractFields(text) {
  const lower = text.toLowerCase();
  const extracted = {};

  // Destination
  for (const dest of DESTINATIONS) {
    if (lower.includes(dest)) {
      extracted.destination = dest.charAt(0).toUpperCase() + dest.slice(1);
      break;
    }
  }

  // Package type
  for (const pkg of PACKAGE_TYPES) {
    if (lower.includes(pkg)) {
      extracted.packageType = pkg.charAt(0).toUpperCase() + pkg.slice(1);
      break;
    }
  }

  // Origin city - use word boundary matching for robustness
  for (const origin of ORIGINS) {
    if (lower.includes(origin)) {
      extracted.origin = ORIGIN_MAP[origin];
      break;
    }
  }

  // If no origin matched by includes(), try word-boundary regex (more robust for "I'm from Mumbai" patterns).
  if (!extracted.origin) {
    if (/\bmumbai\b/.test(lower)) {
      extracted.origin = "Mumbai";
    } else if (/\b(?:new\s+)?delhi\b/.test(lower)) {
      extracted.origin = "New Delhi";
    }
  }

  // Duration - look for patterns like "4 nights", "5 days", "7n"
  const durationMatch = lower.match(/(\d+)\s*(?:nights?|days?|n\b)/);
  if (durationMatch) {
    extracted.duration = String(parseInt(durationMatch[1]));
  }

  // Budget - look for number patterns with optional INR/Rs/₹
  const budgetMatch = lower.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]*)\s*(?:₹|rs\.?|inr|per person)?/i);
  if (budgetMatch) {
    const amount = parseInt(budgetMatch[1].replace(/,/g, ""));
    if (amount >= 1000) extracted.budget = String(amount);
  }

  return extracted;
}

function getMissingFields(fields) {
  const required = ["destination", "packageType", "origin", "duration", "budget"];
  return required.filter((f) => !fields[f]);
}

// ─── Smart question generator (rule-based, no LLM needed) ────────────────────

function getNextQuestion(missing, collected) {
  const field = missing[0];
  const dest = collected.destination || "your destination";

  const questions = {
    destination:
      "## Destination\n- 🌍 Share the place you want to visit.",
    duration:
      `## Duration\n- 📅 How many nights are you planning to stay in **${dest}**?\n- Example: **4** or **4 nights**`,
    packageType:
      "## Package Type\n- ✨ Choose one option:\n- **Standard** - Budget-friendly\n- **Premium** - Balanced comfort\n- **Deluxe** - Elevated experience\n- **Luxury** - Five-star indulgence",
    origin:
      "## Departure City\n- ✈️ Select your departure city:\n1. **Mumbai**\n2. **New Delhi**",
    budget:
      "## Budget\n- 💰 Share your per-person budget in INR.\n- Minimum starting packages: **₹7,000** per person.",
  };

  return questions[field] || "## Travel Preference\n- Please share more details about your trip preference.";
}

// ─── Package matching ─────────────────────────────────────────────────────────

async function findMatchingPackages(fields) {
  const destinationRegex = fields.destination ? new RegExp(fields.destination, "i") : undefined;
  const originRegex = fields.origin ? new RegExp(fields.origin, "i") : undefined;
  const budgetLimit = fields.budget ? parseInt(fields.budget, 10) : undefined;
  const nights = fields.duration ? parseInt(fields.duration, 10) : undefined;

  const strictQuery = {};
  if (destinationRegex) strictQuery.destination = destinationRegex;
  if (fields.packageType) strictQuery.packageType = fields.packageType;
  if (originRegex) strictQuery.startCity = originRegex;
  if (Number.isFinite(nights)) strictQuery.duration = { $gte: nights - 1, $lte: nights + 1 };
  if (Number.isFinite(budgetLimit)) strictQuery.perPersonPrice = { $lte: budgetLimit };

  let packages = await HolidayPackage.find(strictQuery).sort({ perPersonPrice: -1 }).limit(5);
  if (packages.length) {
    return { packages, matchMode: "strict" };
  }

  // Fallback 1: keep destination + budget, relax package type/origin/duration constraints.
  const relaxedQuery = {};
  if (destinationRegex) relaxedQuery.destination = destinationRegex;
  if (Number.isFinite(budgetLimit)) relaxedQuery.perPersonPrice = { $lte: budgetLimit };

  packages = await HolidayPackage.find(relaxedQuery).sort({ perPersonPrice: -1 }).limit(5);
  if (packages.length) {
    return { packages, matchMode: "relaxed" };
  }

  // Fallback 2: keep only destination so user still sees available options there.
  const destinationOnlyQuery = {};
  if (destinationRegex) destinationOnlyQuery.destination = destinationRegex;

  packages = await HolidayPackage.find(destinationOnlyQuery).sort({ perPersonPrice: 1 }).limit(5);
  return { packages, matchMode: packages.length ? "destination-only" : "none" };
}

// ─── Format package summary ───────────────────────────────────────────────────

function formatPackageSummary(packages, matchMode = "strict") {
  if (!packages.length) {
    return (
      "## No Exact Match Found\n" +
      "- 😔 I couldn't find packages matching all selected criteria.\n\n" +
      "### Suggestions\n" +
      "- Try increasing your budget slightly\n" +
      "- Consider a different package type\n" +
      "- Check availability from the other departure city\n\n" +
      "### Next Step\n" +
      "- Type **restart** to search again."
    );
  }

  const buildDayPlan = (pkg) => {
    const sights = (pkg.sightseeingPlacesCovered || "")
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean);

    const places = (pkg.placesCovered || []).filter(Boolean);
    const morning = sights[0] || places[0] || pkg.destination;
    const afternoon = sights[1] || places[1] || `Local exploration in ${pkg.destination}`;
    const evening = sights[2] || places[2] || `Leisure time at ${pkg.destination}`;

    return { morning, afternoon, evening };
  };

  // Format packages as structured JSON for card rendering
  const packagesList = packages.map((pkg) => ({
    name: pkg.packageName,
    places: pkg.placesCovered.join(" → "),
    price: pkg.perPersonPrice.toLocaleString("en-IN"),
    totalAmount: (pkg.pricePerTwoPersons || pkg.perPersonPrice * 2).toLocaleString("en-IN"),
    duration: pkg.duration,
    type: pkg.packageType,
    from: pkg.startCity,
    stayPlace: (pkg.placesCovered && pkg.placesCovered[0]) || pkg.destination,
    hotel: pkg.hotelDetails || "To be shared on confirmation",
    airline: pkg.airline && pkg.airline !== "N/A - Road Trip" ? pkg.airline : null,
    sightseeing: pkg.sightseeingPlacesCovered,
    itinerary: pkg.itinerary,
    dayPlan: buildDayPlan(pkg),
  }));

  let response = "";

  if (matchMode === "relaxed") {
    response =
      "## Match Update\n" +
      "- ℹ️ No exact match for all preferences.\n" +
      "- Showing options matching your **destination + budget**.\n\n";
  } else if (matchMode === "destination-only") {
    response =
      "## Match Update\n" +
      "- ℹ️ No options found within the current budget.\n" +
      "- Showing available packages for your **destination**.\n\n";
  } else {
    response =
      `## Available Packages\n` +
      `- 🎉 Found **${packages.length}** package${packages.length > 1 ? "s" : ""}.\n\n`;
  }

  response +=
    "### You Can Ask About\n" +
    "- Hotels\n" +
    "- Sightseeing\n" +
    "- Flights\n" +
    "- Meals\n" +
    "- Pricing\n" +
    "- Cancellation\n" +
    "- Itinerary\n\n";
  response += "### Complete Plan\n- Each package card below includes morning, afternoon, and evening plan with stay and pricing details.\n\n";
  response += `__PACKAGES__:${JSON.stringify(packagesList)}__`;

  return response;
}

// ─── Main chat handler ────────────────────────────────────────────────────────

async function handleChat(req, res) {
  const { message, sessionId } = req.body;

  if (!message || !sessionId) {
    return res.status(400).json({ error: "message and sessionId are required" });
  }

  try {
    // Load or create session
    let session = await ChatSession.findOne({ sessionId });
    if (!session) {
      session = new ChatSession({ sessionId, messages: [], collectedFields: {}, stage: "gathering" });
    }

    // Add user message to history
    session.messages.push({ role: "user", content: message });

    // Handle restart
    if (message.toLowerCase().trim() === "restart") {
      session.collectedFields = {};
      session.stage = "gathering";
      session.recommendedPackages = [];
      const reply =
        "## Search Restarted\n" +
        "- 🔄 Starting a new package search.\n\n" +
        getNextQuestion(["destination"], {});
      session.messages.push({ role: "bot", content: reply });
      await session.save();
      return res.json({ reply, stage: "gathering" });
    }

    let reply = "";

    if (session.stage === "gathering" || session.stage === "confirming") {
      const missingBefore = getMissingFields(session.collectedFields);
      const expectedField = missingBefore[0];

      // Extract any fields from this message
      const newFields = extractFields(message);

      // Accept plain numeric replies based on the currently asked question.
      // Example: when asked nights, users often reply with just "5".
      const numericOnlyMatch = message.trim().match(/^(\d{1,6})$/);
      if (numericOnlyMatch) {
        const value = parseInt(numericOnlyMatch[1], 10);
        if (expectedField === "duration" && !newFields.duration && value >= 1 && value <= 30) {
          newFields.duration = String(value);
        }
        if (expectedField === "budget" && !newFields.budget && value >= 1000) {
          newFields.budget = String(value);
        }
        // Allow users to select origin by number (1 = Mumbai, 2 = New Delhi)
        if (expectedField === "origin" && !newFields.origin && (value === 1 || value === 2)) {
          newFields.origin = value === 1 ? "Mumbai" : "New Delhi";
        }
      }

      session.collectedFields = { ...session.collectedFields, ...newFields };

      const missing = getMissingFields(session.collectedFields);

      if (missing.length === 0) {
        // All fields collected — find packages
        session.stage = "recommending";
        const { packages, matchMode } = await findMatchingPackages(session.collectedFields);
        reply = formatPackageSummary(packages, matchMode);
        session.recommendedPackages = packages.map((p) => p._id);
      } else {
        // Ask for next missing field
        reply = getNextQuestion(missing, session.collectedFields);

        // Add progress indicator when more than 2 fields collected
        const collected = 5 - missing.length;
        if (collected > 0) {
          const fieldLabels = {
            destination: session.collectedFields.destination,
            packageType: session.collectedFields.packageType,
            origin: session.collectedFields.origin,
            duration: session.collectedFields.duration ? `${session.collectedFields.duration} nights` : null,
            budget: session.collectedFields.budget ? `₹${parseInt(session.collectedFields.budget).toLocaleString("en-IN")}` : null,
          };

          const collectedSummary = Object.entries(fieldLabels)
            .filter(([, v]) => v)
            .map(([, v]) => v)
            .join(" · ");

          if (collectedSummary) {
            reply =
              "## Captured Details\n" +
              `- ✅ ${collectedSummary}\n\n` +
              reply;
          }
        }
      }
    } else if (session.stage === "recommending") {
      // We have packages — answer questions about them
      const packages = await HolidayPackage.find({
        _id: { $in: session.recommendedPackages },
      });

      reply = await generateBotReply(
        session.messages.slice(-10).map((m) => ({ role: m.role === "bot" ? "assistant" : "user", content: m.content })),
        packages,
        session.collectedFields
      );
    }

    session.messages.push({ role: "bot", content: reply });
    await session.save();

    res.json({
      reply,
      stage: session.stage,
      collectedFields: session.collectedFields,
    });
  } catch (err) {
    console.error("Chat error:", err);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
}

async function startSession(req, res) {
  const { sessionId } = req.body;
  try {
    await ChatSession.deleteOne({ sessionId });
    const greeting =
      "## Welcome to TravelAssist AI\n" +
      "- 👋 I am your holiday planner.\n" +
      "- I will collect a few details and suggest matching packages.\n\n" +
      getNextQuestion(["destination"], {});

    res.json({ reply: greeting, stage: "gathering" });
  } catch (err) {
    res.status(500).json({ error: "Failed to start session" });
  }
}

module.exports = { handleChat, startSession };
