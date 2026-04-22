const fetch = require("node-fetch");

const LLM_URL = process.env.LLM_URL || "http://localhost:8000";

// ─── Call local TinyLlama server ──────────────────────────────────────────────
async function callTinyLlama(userMessage, history, packages, fields) {
  const packageContext = packages
    .slice(0, 3)
    .map(
      (p) =>
        `Package: ${p.packageName}, Destination: ${p.destination}, ` +
        `Price: Rs.${p.perPersonPrice}/person, Duration: ${p.duration} nights, ` +
        `Hotels: ${p.hotelDetails?.slice(0, 100)}, ` +
        `Sightseeing: ${p.sightseeingPlacesCovered?.slice(0, 150)}, ` +
        `Cancellation: ${p.cancellationRules?.slice(0, 100)}`
    )
    .join("\n");

  const systemPrompt =
    `You are TravelAssist, a friendly holiday planning assistant. ` +
    `Always answer in structured markdown format with short sections and bullet points. ` +
    `Do not return large paragraphs. Use this format:\n` +
    `## <Topic>\n- Point 1\n- Point 2\n- Point 3\n\n` +
    `Available packages:\n${packageContext}`;

  try {
    const response = await fetch(`${LLM_URL}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system: systemPrompt,
        message: userMessage,
        history: history.slice(-6),
      }),
      timeout: 30000, // 30s timeout — TinyLlama can be slow on CPU
    });

    if (!response.ok) return null;
    const data = await response.json();

    // Validate response is meaningful
    if (data.reply && data.reply.length > 15) {
      return data.reply;
    }
    return null;
  } catch (err) {
    console.log("TinyLlama unavailable, using rule-based fallback:", err.message);
    return null;
  }
}

// ─── Rule-based fallback ──────────────────────────────────────────────────────
function ruleBasedAnswer(userMessage, packages) {
  const lower = userMessage.toLowerCase();

  if (lower.includes("cancel") || lower.includes("refund")) {
    const rules = packages
      .map((p, i) => `**${i + 1}. ${p.packageName}:** ${p.cancellationRules}`)
      .join("\n\n");
    return `📋 **Cancellation Policy:**\n\n${rules}`;
  }

  if (lower.includes("hotel") || lower.includes("stay") || lower.includes("accommodation")) {
    const hotels = packages
      .map((p, i) => `**${i + 1}. ${p.packageName}:** ${p.hotelDetails}`)
      .join("\n\n");
    return `🏨 **Hotel Details:**\n\n${hotels}`;
  }

  if (lower.includes("sightseeing") || lower.includes("attraction") || lower.includes("visit")) {
    const sights = packages
      .slice(0, 2)
      .map((p) => `**${p.packageName}:**\n${p.sightseeingPlacesCovered}`)
      .join("\n\n");
    return `🗺️ **Sightseeing:**\n\n${sights}`;
  }

  if (lower.includes("flight") || lower.includes("airline")) {
    const flights = packages
      .map((p, i) => `**${i + 1}.** ${p.airline || "Not included"}`)
      .join("\n");
    return `✈️ **Flight Details:**\n\n${flights}`;
  }

  if (lower.includes("price") || lower.includes("cost") || lower.includes("budget")) {
    const prices = packages
      .map((p, i) => `**${i + 1}. ${p.packageName}:** Rs.${p.perPersonPrice.toLocaleString("en-IN")}/person`)
      .join("\n");
    return `💰 **Pricing:**\n\n${prices}`;
  }

  if (lower.includes("meal") || lower.includes("food") || lower.includes("breakfast")) {
    const meals = packages
      .map((p, i) => `**${i + 1}. ${p.packageName}:** ${p.meals ? `${p.meals} meals included` : "Meals not included"}`)
      .join("\n");
    return `🍽️ **Meals:**\n\n${meals}`;
  }

  if (lower.includes("itinerary") || lower.includes("day") || lower.includes("schedule")) {
    const itins = packages
      .slice(0, 2)
      .map((p) => `**${p.packageName}:**\n${p.itinerary}`)
      .join("\n\n");
    return `📅 **Itinerary:**\n\n${itins}`;
  }

  return (
    `## Help Menu\n` +
    `- I can answer questions about your matched packages.\n\n` +
    `### Ask About\n` +
    `- 🏨 Hotels\n` +
    `- 🗺️ Sightseeing\n` +
    `- ✈️ Flights\n` +
    `- 🍽️ Meals\n` +
    `- 💰 Pricing\n` +
    `- 📋 Cancellation\n` +
    `- 📅 Itinerary\n\n` +
    `### Restart\n` +
    `- Type **restart** to search again.`
  );
}

function normalizeStructuredReply(reply) {
  if (!reply) return reply;

  const trimmed = reply.trim();
  const alreadyStructured =
    /(^|\n)\s*(##|###|\-|\*|\d+\.)\s+/.test(trimmed) ||
    /\n\n/.test(trimmed);

  if (alreadyStructured) {
    return trimmed;
  }

  const bulletLines = trimmed
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5)
    .map((s) => `- ${s}`)
    .join("\n");

  return `## Response\n${bulletLines || "- I have shared the available details."}`;
}

// ─── Main export ──────────────────────────────────────────────────────────────
async function generateBotReply(messages, packages, fields) {
  const lastMessage = messages[messages.length - 1]?.content || "";

  // Try TinyLlama first
  const llmReply = await callTinyLlama(lastMessage, messages, packages, fields);
  if (llmReply) {
    console.log("✅ TinyLlama responded");
    return normalizeStructuredReply(llmReply);
  }

  // Fallback to rule-based
  console.log("⚠️  Using rule-based fallback");
  return normalizeStructuredReply(ruleBasedAnswer(lastMessage, packages));
}

module.exports = { generateBotReply };