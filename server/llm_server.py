from flask import Flask, request, jsonify
from transformers import AutoTokenizer, AutoModelForCausalLM
import torch
import re

app = Flask(__name__)

# ── Model loading ────────────────────────────────────────────────────────────
print("Loading TinyLlama model...")
model_name = "TinyLlama/TinyLlama-1.1B-Chat-v1.0"
tokenizer  = AutoTokenizer.from_pretrained(model_name)
model      = AutoModelForCausalLM.from_pretrained(
    model_name,
    torch_dtype=torch.float32,
    device_map="cpu",
)
print("Model loaded!")

# ── Tiny helper: call the model with a one-shot prompt ───────────────────────
def llm(system: str, user: str, max_new_tokens: int = 120) -> str:
    prompt = (
        f"<|system|>\n{system}</s>\n"
        f"<|user|>\n{user}</s>\n"
        f"<|assistant|>\n"
    )
    inputs = tokenizer(prompt, return_tensors="pt")
    with torch.no_grad():
        out = model.generate(
            **inputs,
            max_new_tokens=max_new_tokens,
            do_sample=True,
            temperature=0.7,
            top_p=0.9,
            repetition_penalty=1.2,
            pad_token_id=tokenizer.eos_token_id,
        )
    new_tokens = out[0][inputs["input_ids"].shape[1]:]
    return tokenizer.decode(new_tokens, skip_special_tokens=True).strip()


# ── State machine ────────────────────────────────────────────────────────────
#
# States (stored per-session in `sessions` dict):
#   collected : dict  – keys filled so far
#   stage     : str   – current question being asked
#   done      : bool  – all 5 keys collected
#
# Stage order: destination → nights → package → origin → budget
#
STAGES   = ["destination", "nights", "package", "origin", "budget"]
PACKAGES = ["Standard", "Premium", "Deluxe", "Luxury"]
ORIGINS  = ["Mumbai", "New Delhi"]

sessions: dict[str, dict] = {}   # session_id → state


def new_state() -> dict:
    return {"collected": {}, "stage": "destination", "done": False}


# ── Per-stage extraction helpers ─────────────────────────────────────────────

def extract_destination(text: str) -> str | None:
    """Ask the LLM to pull just the destination city name."""
    raw = llm(
        "Extract ONLY the destination city or place name from the text. "
        "Reply with ONLY the place name, nothing else.",
        text,
        max_new_tokens=15,
    )
    raw = raw.strip().split("\n")[0].strip(".,!?\"' ")
    return raw if raw else None


def extract_nights(text: str) -> str | None:
    """Return the first integer found, or None."""
    nums = re.findall(r"\b(\d+)\b", text)
    return nums[0] if nums else None

def extract_package(text: str) -> str | None:
    t = text.lower()
    for p in PACKAGES:
        if p.lower() in t:
            return p
    return None

def extract_origin(text: str) -> str | None:
    t = text.lower()
    if "new delhi" in t or "delhi" in t:
        return "New Delhi"
    if "mumbai" in t or "bombay" in t:
        return "Mumbai"
    return None


def extract_budget(text: str) -> str | None:
    """Return the first number found (commas removed)."""
    nums = re.findall(r"[\d,]+", text)
    if nums:
        val = int(nums[0].replace(",", ""))
        if val >= 6500:
            return str(val)
    return None


EXTRACTORS = {
    "destination": extract_destination,
    "nights":      extract_nights,
    "package":     extract_package,
    "origin":      extract_origin,
    "budget":      extract_budget,
}

# ── Per-stage question generators ────────────────────────────────────────────

def ask_destination() -> str:
    return llm(
        "You are a friendly travel assistant. Ask the user where they would like to go for their holiday. "
        "One short sentence only.",
        "Ask for destination.",
        max_new_tokens=40,
    )

def ask_nights(destination: str) -> str:
    return llm(
        "You are a friendly travel assistant. The user wants to go to "
        f"{destination}. Ask how many nights they want to stay. One sentence only.",
        "Ask for number of nights.",
        max_new_tokens=40,
    )

def ask_package(destination: str, nights: str) -> str:
    return (
        f"Great! For your {nights}-night trip to {destination}, "
        "which package would you prefer?\n"
        "  • Standard\n  • Premium\n  • Deluxe\n  • Luxury"
    )

def ask_origin() -> str:
    return (
        "Which city will you be travelling from?\n"
        "  • Mumbai\n  • New Delhi"
    )

def ask_budget() -> str:
    return llm(
        "You are a friendly travel assistant. Ask the user for their per-person budget in INR. "
        "Mention the minimum is ₹6,500. One sentence only.",
        "Ask for budget.",
        max_new_tokens=50,
    )

ASKERS = {
    "destination": lambda c: ask_destination(),
    "nights":      lambda c: ask_nights(c.get("destination", "your destination")),
    "package":     lambda c: ask_package(c.get("destination","your destination"), c.get("nights","several")),
    "origin":      lambda c: ask_origin(),
    "budget":      lambda c: ask_budget(),
}

# ── Retry messages ────────────────────────────────────────────────────────────
RETRY = {
    "destination": "Sorry, I didn't catch the destination. Could you tell me which place you'd like to visit?",
    "nights":      "Could you please tell me how many nights you'd like to stay? (e.g. 5)",
    "package":     "Please choose one of: Standard, Premium, Deluxe, or Luxury.",
    "origin":      "We only fly from Mumbai or New Delhi. Which one will you depart from?",
    "budget":      "Please share your per-person budget in INR (minimum ₹6,500).",
}


# ── Main route ───────────────────────────────────────────────────────────────
@app.route("/generate", methods=["POST"])
def generate():
    data       = request.json or {}
    session_id = data.get("session_id", "default")
    user_msg   = data.get("message", "").strip()

    # ── initialise or retrieve session ───────────────────────────────────────
    if session_id not in sessions or data.get("reset"):
        sessions[session_id] = new_state()
        opening = (
            "Welcome to TravelAssist! 🌏 I'm here to help you find the perfect holiday package. "
            + ASKERS["destination"]({}))
        return jsonify({"reply": opening, "stage": "destination", "collected": {}, "done": False})

    state     = sessions[session_id]
    collected = state["collected"]
    stage     = state["stage"]

    if state["done"]:
        # Recommendation phase – pass straight through to LLM
        reply = llm(
            "You are a helpful travel advisor. Answer questions about holiday packages concisely.",
            user_msg,
            max_new_tokens=200,
        )
        return jsonify({"reply": reply, "stage": "done", "collected": collected, "done": True})

    # ── Try to extract value for current stage ────────────────────────────────
    value = EXTRACTORS[stage](user_msg)

    if value is None:
        # Special case: budget too low
        if stage == "budget":
            nums = re.findall(r"[\d,]+", user_msg)
            if nums:
                val = int(nums[0].replace(",", ""))
                if val < 6500:
                    return jsonify({
                        "reply": "Sorry, we don't have packages below ₹6,500 per person. "
                                 "Could you share a higher budget?",
                        "stage": stage, "collected": collected, "done": False,
                    })
        # Origin from unlisted city
        if stage == "origin":
            words = user_msg.strip().split()
            if words:  # user mentioned something – just not Delhi/Mumbai
                return jsonify({
                    "reply": "We currently operate only from Mumbai and New Delhi. "
                             "Which of these will you depart from?",
                    "stage": stage, "collected": collected, "done": False,
                })

        return jsonify({
            "reply":      RETRY[stage],
            "stage":      stage,
            "collected":  collected,
            "done":       False,
        })

    # ── Value collected: store and advance stage ──────────────────────────────
    collected[stage] = value
    state["collected"] = collected

    # find next unanswered stage
    next_stage = None
    for s in STAGES:
        if s not in collected:
            next_stage = s
            break

    if next_stage is None:
        # All collected – build summary and mark done
        state["done"]  = True
        state["stage"] = "done"
        summary = (
            f"Perfect! Here's what I've noted:\n"
            f"  📍 Destination : {collected['destination']}\n"
            f"  🌙 Nights      : {collected['nights']}\n"
            f"  📦 Package     : {collected['package']}\n"
            f"  ✈️  Origin      : {collected['origin']}\n"
            f"  💰 Budget      : ₹{collected['budget']} per person\n\n"
            "Let me find the best packages for you! Feel free to ask me anything about the options."
        )
        return jsonify({"reply": summary, "stage": "done", "collected": collected, "done": True})

    state["stage"] = next_stage

    # Acknowledgement + next question
    ack = llm(
        "You are a friendly travel assistant. Give a very short (one-sentence) "
        "acknowledgement for what the user just said.",
        user_msg,
        max_new_tokens=30,
    )
    next_q = ASKERS[next_stage](collected)
    reply  = f"{ack}\n\n{next_q}"

    return jsonify({
        "reply":     reply,
        "stage":     next_stage,
        "collected": collected,
        "done":      False,
    })


# ── Health check ─────────────────────────────────────────────────────────────
@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "model": model_name})


# ── Reset session ─────────────────────────────────────────────────────────────
@app.route("/reset", methods=["POST"])
def reset():
    data       = request.json or {}
    session_id = data.get("session_id", "default")
    sessions.pop(session_id, None)
    return jsonify({"status": "reset"})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000, debug=False)