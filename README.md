# 🚀 VoyagerAI — Travel assistant chatbot

VoyagerAI is an AI-powered travel assistant (MERN stack) that helps users find holiday packages through a conversational interface. This repository contains the frontend (React) and backend (Node/Express + MongoDB), with optional LLM integration for richer replies.

---

## 🗂 Project Structure

```
voyagerai/
├── server/                    # Node.js + Express backend
│   ├── controllers/
│   │   ├── chatController.js  # Conversation state machine
│   │   └── llmController.js   # LLM integration + rule-based fallback
│   ├── models/
│   │   ├── HolidayPackage.js  # MongoDB schema for packages
│   │   └── ChatSession.js     # MongoDB schema for chat sessions
│   ├── routes/
│   │   └── chat.js            # API routes
│   ├── scripts/
│   │   └── seed.js            # Database seeder (10 packages)
│   ├── index.js               # Express server entry point
│   ├── .env                   # Environment variables
│   └── package.json
│
└── client/                    # React frontend
    ├── public/
    │   └── index.html
    └── src/
        ├── components/
        │   └── App.js         # Main chat UI component
        ├── services/
        │   └── api.js         # API integration
        ├── styles/
        │   └── globals.css    # Global styles
        └── index.js           # React entry point
```

---

## 🚀 Quick Start (Step-by-Step)

### Prerequisites
- Node.js v18+ → https://nodejs.org
- MongoDB Community → https://www.mongodb.com/try/download/community
- npm v9+

---

### Step 1 — Start MongoDB

**Mac (Homebrew):**
```bash
brew services start mongodb-community
```

**Windows:**
```bash
# Open Services → start "MongoDB"
# OR run: net start MongoDB
```

**Linux:**
```bash
sudo systemctl start mongod
```

Verify: `mongosh` should connect without errors.

---

### Step 2 — Set up the Backend

```bash
cd server
npm install
```

Edit `.env` if needed (defaults work for local MongoDB):
```env
MONGO_URI=mongodb://localhost:27017/voyagerai
PORT=5000
```

**Seed the database** (loads 10 sample holiday packages):
```bash
npm run seed
```

You should see:
```
✅ Connected to MongoDB
🌱 Seeded 10 holiday packages
✅ Done! Database seeded successfully.
```

**Start the backend:**
```bash
npm run dev     # with hot-reload (requires nodemon)
# OR
npm start       # without hot-reload
```

You'll see:
```
✅ MongoDB connected: mongodb://localhost:27017/voyagerai
🚀 Server running at http://localhost:5000
```

Test it: http://localhost:5000/api/health

---

### Step 3 — Set up the Frontend

Open a new terminal:

```bash
cd client
npm install
npm start
```

Browser opens at **http://localhost:3000** 🎉

---

## 💬 How to Use the Chatbot

The chatbot collects 5 fields through natural conversation:

| Field       | Example user input               |
|-------------|----------------------------------|
| Destination | "I want to visit Goa"            |
| Duration    | "For 4 nights"                   |
| Package     | "Deluxe please"                  |
| Origin      | "Departing from Mumbai"          |
| Budget      | "My budget is ₹20,000 per person"|

Once all fields are collected, it matches packages from MongoDB and answers follow-up questions.

**Test scenario that returns results:**
```
→ I want to go to Goa
→ 4 nights
→ Standard
→ Mumbai
→ 15000 INR
```

---

## 🔌 API Endpoints

| Method | Endpoint             | Description                    |
|--------|----------------------|--------------------------------|
| GET    | /api/health          | Server health check            |
| POST   | /api/chat/start      | Initialize a new chat session  |
| POST   | /api/chat            | Send a message, get bot reply  |
| GET    | /api/chat/packages   | Browse all packages (debug)    |

**POST /api/chat body:**
```json
{
  "sessionId": "uuid-string",
  "message": "I want to visit Goa"
}
```

**Response:**
```json
{
  "reply": "✅ Got it: *Goa*\n\n📅 How many nights...",
  "stage": "gathering",
  "collectedFields": { "destination": "Goa" }
}
```

---

## 🤖 LLM Integration (Optional)

The chatbot works fully offline with rule-based responses. To enable AI-powered answers:

1. Get a free token at https://huggingface.co/settings/tokens
2. Add to `server/.env`:
```env
HF_API_TOKEN=hf_your_token_here
HF_MODEL=HuggingFaceH4/zephyr-7b-beta
```

The system automatically falls back to rule-based if the API is unavailable.

---

## 🗃️ Database Collections

**`holidaypackages`** — Travel packages (seeded with 10 sample packages)
- Destinations: Goa, Manali, Gangtok, Jaipur, Cochin, Dharamshala, Andaman, Varanasi, Coorg, Rishikesh
- Package types: Standard, Premium, Deluxe, Luxury
- Departure cities: Mumbai, New Delhi

**`chatsessions`** — Conversation history per session
- Stores all messages, collected fields, and matched package IDs

---

## 🏗️ Architecture

```
React (port 3000)
    ↓ POST /api/chat
Express (port 5000)
    ↓ Query
MongoDB (port 27017)
```

**Conversation State Machine:**
```
gathering → (all 5 fields collected) → recommending
              ↓ (partial input)
           ask next question
```

---

## 🎯 Hackathon Talking Points

- **Full-stack MERN** with clean separation of concerns
- **Stateful conversation** using MongoDB session storage
- **Field extraction** using regex + NLP patterns (no paid API needed)
- **Graceful LLM integration** — works offline, upgrades with HuggingFace
- **Production patterns** — env config, error handling, rate limiting ready

---

## 📦 Tech Stack

| Layer    | Technology              |
|----------|-------------------------|
| Frontend | React 18, React Markdown|
| Backend  | Node.js, Express 4      |
| Database | MongoDB, Mongoose       |
| LLM      | HuggingFace (optional)  |
| Styling  | CSS-in-JS, Google Fonts |
