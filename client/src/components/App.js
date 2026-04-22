import React, { useState, useEffect, useRef, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import { v4 as uuidv4 } from "uuid";
import { startSession, sendMessage } from "../services/api";
import "../styles/globals.css";

// ─── Package Card component for structured package display ───────────────────
function PackageCard({ pkg }) {
  if (!pkg.name) return null;
  return (
    <div style={{
      background: "var(--surface2)",
      border: "1px solid var(--border)",
      borderRadius: "12px",
      padding: "16px",
      marginBottom: "12px",
      transition: "all 0.2s",
    }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = "var(--accent)";
        e.currentTarget.style.background = "rgba(78, 159, 61, 0.08)";
        e.currentTarget.style.boxShadow = "0 4px 12px rgba(78, 159, 61, 0.15)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = "var(--border)";
        e.currentTarget.style.background = "var(--surface2)";
        e.currentTarget.style.boxShadow = "none";
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: "12px" }}>
        <div>
          <div style={{ fontSize: "16px", fontWeight: 600, color: "var(--text)", marginBottom: "4px" }}>
            {pkg.name}
          </div>
          <div style={{ fontSize: "13px", color: "var(--muted)" }}>
            {pkg.places && `📍 ${pkg.places}`}
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: "18px", fontWeight: 700, color: "var(--accent)" }}>
            ₹{pkg.price}
          </div>
          <div style={{ fontSize: "12px", color: "var(--muted)", marginTop: "2px" }}>
            per person
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "12px", paddingTop: "12px", borderTop: "1px solid var(--border)" }}>
        <div>
          <div style={{ fontSize: "12px", color: "var(--muted)", marginBottom: "4px" }}>Duration</div>
          <div style={{ fontSize: "14px", fontWeight: 500, color: "var(--text)" }}>
            {pkg.duration} nights
          </div>
        </div>
        <div>
          <div style={{ fontSize: "12px", color: "var(--muted)", marginBottom: "4px" }}>Type</div>
          <div style={{ fontSize: "14px", fontWeight: 500, color: "var(--accent2)" }}>
            {pkg.type}
          </div>
        </div>
        <div>
          <div style={{ fontSize: "12px", color: "var(--muted)", marginBottom: "4px" }}>From</div>
          <div style={{ fontSize: "14px", fontWeight: 500, color: "var(--text)" }}>
            {pkg.from}
          </div>
        </div>
        <div>
          <div style={{ fontSize: "12px", color: "var(--muted)", marginBottom: "4px" }}>Airline</div>
          <div style={{ fontSize: "14px", fontWeight: 500, color: "var(--text)" }}>
            {pkg.airline || "—"}
          </div>
        </div>
        <div>
          <div style={{ fontSize: "12px", color: "var(--muted)", marginBottom: "4px" }}>Total Amount (2 pax)</div>
          <div style={{ fontSize: "14px", fontWeight: 600, color: "var(--accent)" }}>
            ₹{pkg.totalAmount || "—"}
          </div>
        </div>
        <div>
          <div style={{ fontSize: "12px", color: "var(--muted)", marginBottom: "4px" }}>Stay Place</div>
          <div style={{ fontSize: "14px", fontWeight: 500, color: "var(--text)" }}>
            {pkg.stayPlace || "—"}
          </div>
        </div>
      </div>

      {pkg.hotel && (
        <div style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid var(--border)" }}>
          <div style={{ fontSize: "12px", color: "var(--muted)", marginBottom: "6px" }}>Hotel / Stay</div>
          <div style={{ fontSize: "13px", color: "var(--text)", lineHeight: 1.5 }}>
            {pkg.hotel}
          </div>
        </div>
      )}

      {pkg.dayPlan && (
        <div style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid var(--border)" }}>
          <div style={{ fontSize: "12px", color: "var(--muted)", marginBottom: "8px" }}>Complete Day Plan</div>
          <div style={{ display: "grid", gap: "6px" }}>
            <div style={{ fontSize: "13px", color: "var(--text)" }}><strong style={{ color: "var(--accent)" }}>Morning:</strong> {pkg.dayPlan.morning}</div>
            <div style={{ fontSize: "13px", color: "var(--text)" }}><strong style={{ color: "var(--accent)" }}>Afternoon:</strong> {pkg.dayPlan.afternoon}</div>
            <div style={{ fontSize: "13px", color: "var(--text)" }}><strong style={{ color: "var(--accent)" }}>Evening:</strong> {pkg.dayPlan.evening}</div>
          </div>
        </div>
      )}

      {pkg.itinerary && (
        <div style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid var(--border)" }}>
          <div style={{ fontSize: "12px", color: "var(--muted)", marginBottom: "6px" }}>Itinerary</div>
          <div style={{ fontSize: "13px", color: "var(--text)", lineHeight: 1.5 }}>
            {pkg.itinerary}
          </div>
        </div>
      )}

      {pkg.sightseeing && (
        <div style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid var(--border)" }}>
          <div style={{ fontSize: "12px", color: "var(--muted)", marginBottom: "6px" }}>Sightseeing</div>
          <div style={{ fontSize: "13px", color: "var(--text)", lineHeight: 1.5 }}>
            {pkg.sightseeing.split(" | ").slice(0, 3).join(" • ")}
            {pkg.sightseeing.split(" | ").length > 3 && " ..."}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Typing indicator ─────────────────────────────────────────────────────────
function TypingIndicator() {
  return (
    <div style={styles.botRow}>
      <div style={styles.avatar}>✈</div>
      <div style={{ ...styles.bubble, ...styles.botBubble, padding: "14px 18px" }}>
        <div style={styles.typingDots}>
          {[0, 1, 2].map((i) => (
            <span key={i} style={{ ...styles.dot, animationDelay: `${i * 0.18}s` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Message bubble ───────────────────────────────────────────────────────────
function Message({ msg, isNew }) {
  const isUser = msg.role === "user";

  // Check if message contains package data (JSON format)
  let packages = null;
  let textContent = msg.content;
  try {
    if (msg.content.includes("__PACKAGES__:")) {
      const match = msg.content.match(/__PACKAGES__:(.*?)(?:__|$)/s);
      if (match) {
        packages = JSON.parse(match[1]);
        textContent = msg.content.replace(/__PACKAGES__:.*?(?:__|$)/s, "").trim();
      }
    }
  } catch (e) {
    // Fallback to regular markdown if JSON parse fails
  }

  return (
    <div
      style={{
        ...styles.messageRow,
        ...(isUser ? styles.userRow : styles.botRow),
        animation: isNew ? "fadeSlideIn 0.3s ease forwards" : "none",
      }}
    >
      {!isUser && <div style={styles.avatar}>✈</div>}
      <div
        style={{
          ...styles.bubble,
          ...(isUser ? styles.userBubble : styles.botBubble),
        }}
      >
        {textContent && (
          <ReactMarkdown
            components={{
              h2: ({ children }) => <h2 style={{ margin: "6px 0 8px", fontSize: 16, color: "var(--accent)", fontWeight: 700 }}>{children}</h2>,
              h3: ({ children }) => <h3 style={{ margin: "6px 0 6px", fontSize: 14, color: "var(--accent2)", fontWeight: 700 }}>{children}</h3>,
              p: ({ children }) => <p style={{ margin: "4px 0", lineHeight: 1.65 }}>{children}</p>,
              strong: ({ children }) => <strong style={{ color: "var(--accent)", fontWeight: 600 }}>{children}</strong>,
              em: ({ children }) => <em style={{ color: "var(--muted)" }}>{children}</em>,
              ul: ({ children }) => <ul style={{ paddingLeft: 18, margin: "8px 0" }}>{children}</ul>,
              ol: ({ children }) => <ol style={{ paddingLeft: 18, margin: "8px 0" }}>{children}</ol>,
              li: ({ children }) => <li style={{ margin: "3px 0" }}>{children}</li>,
            }}
          >
            {textContent}
          </ReactMarkdown>
        )}

        {packages && packages.length > 0 && (
          <div style={{ marginTop: textContent ? "16px" : 0, paddingTop: textContent ? "16px" : 0, borderTop: textContent ? "1px solid var(--border)" : "none" }}>
            {packages.map((pkg, i) => (
              <PackageCard key={i} pkg={pkg} />
            ))}
          </div>
        )}

        <div style={styles.timestamp}>
          {new Date(msg.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </div>
      </div>
      {isUser && <div style={styles.userAvatar}>👤</div>}
    </div>
  );
}

// ─── Suggestion chips ─────────────────────────────────────────────────────────
const SUGGESTIONS = ["Tell me about hotels", "What's the itinerary?", "Any adventure activities?", "Cancellation policy?"];

function SuggestionChips({ onSelect, visible }) {
  if (!visible) return null;
  return (
    <div style={styles.chips}>
      {SUGGESTIONS.map((s) => (
        <button key={s} style={styles.chip} onClick={() => onSelect(s)}
          onMouseEnter={e => {e.target.style.background = "rgba(78, 159, 61, 0.1)"; e.target.style.borderColor = "var(--accent)"; e.target.style.color = "var(--accent)"}}
          onMouseLeave={e => {e.target.style.background = "transparent"; e.target.style.borderColor = "var(--border)"; e.target.style.color = "var(--muted)"}}
        >
          {s}
        </button>
      ))}
    </div>
  );
}

// ─── Progress bar ─────────────────────────────────────────────────────────────
function ProgressBar({ fields }) {
  const keys = ["destination", "packageType", "origin", "duration", "budget"];
  const filled = keys.filter((k) => fields?.[k]).length;
  const pct = (filled / 5) * 100;
  const labels = { destination: "📍", packageType: "✨", origin: "✈️", duration: "📅", budget: "💰" };

  return (
    <div style={styles.progressWrap}>
      <div style={styles.progressBar}>
        <div style={{ ...styles.progressFill, width: `${pct}%` }} />
      </div>
      <div style={styles.progressDots}>
        {keys.map((k) => (
          <span key={k} style={{ ...styles.progressDot, ...(fields?.[k] ? styles.dotFilled : {}) }}
            title={k}>{labels[k]}</span>
        ))}
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId] = useState(() => {
    const stored = localStorage.getItem("travelassist_session");
    if (stored) return stored;
    const id = uuidv4();
    localStorage.setItem("travelassist_session", id);
    return id;
  });
  const [stage, setStage] = useState("gathering");
  const [collectedFields, setCollectedFields] = useState({});
  const [newMsgIndex, setNewMsgIndex] = useState(null);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  const addMessage = useCallback((role, content) => {
    setMessages((prev) => {
      const next = [...prev, { role, content, ts: Date.now() }];
      setNewMsgIndex(next.length - 1);
      return next;
    });
  }, []);

  // Initialize session
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const data = await startSession(sessionId);
        addMessage("bot", data.reply);
        setStage(data.stage || "gathering");
      } catch {
        addMessage("bot", "👋 Welcome to TravelAssist! I seem to be having trouble connecting to the server. Make sure the backend is running on port 5000.");
      } finally {
        setLoading(false);
      }
    })();
  }, [sessionId, addMessage]);

  // Auto-scroll
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSend = async (text) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;
    setInput("");
    addMessage("user", msg);
    setLoading(true);

    try {
      const data = await sendMessage(sessionId, msg);
      addMessage("bot", data.reply);
      setStage(data.stage || stage);
      if (data.collectedFields) setCollectedFields(data.collectedFields);
    } catch {
      addMessage("bot", "⚠️ Connection error. Please check that the backend server is running.");
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleRestart = async () => {
    localStorage.removeItem("travelassist_session");
    window.location.reload();
  };

  return (
    <div style={styles.app}>
      {/* Sidebar */}
      <aside style={styles.sidebar}>
        <div style={styles.logo}>
          <span style={styles.logoIcon}>✈</span>
          <div>
            <div style={styles.logoTitle}>TravelAssist</div>
            <div style={styles.logoSub}>AI Holiday Planner</div>
          </div>
        </div>

        <div style={styles.divider} />

        <div style={styles.sideSection}>
          <div style={styles.sideLabel}>Your Profile</div>
          <ProgressBar fields={collectedFields} />
          <div style={styles.fieldList}>
            {[
              ["📍", "Destination", collectedFields.destination],
              ["✨", "Package", collectedFields.packageType],
              ["✈️", "From", collectedFields.origin],
              ["📅", "Duration", collectedFields.duration ? `${collectedFields.duration} nights` : null],
              ["💰", "Budget", collectedFields.budget ? `₹${parseInt(collectedFields.budget).toLocaleString("en-IN")}` : null],
            ].map(([icon, label, val]) => (
              <div key={label} style={styles.fieldRow}>
                <span>{icon} {label}</span>
                <span style={{ color: val ? "#e8a045" : "#3a3f52", fontWeight: val ? 600 : 400 }}>
                  {val || "—"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div style={styles.divider} />

        <div style={styles.sideSection}>
          <div style={styles.sideLabel}>Stage</div>
          <div style={styles.stageBadge}>
            {stage === "gathering" && "🔍 Gathering Info"}
            {stage === "confirming" && "✅ Confirming"}
            {stage === "recommending" && "🎯 Recommending"}
          </div>
        </div>

        <div style={{ flex: 1 }} />

        <button style={styles.restartBtn} onClick={handleRestart}
          onMouseEnter={e => {e.target.style.background = "rgba(78, 159, 61, 0.1)"; e.target.style.transform = "translateY(-2px)"}}
          onMouseLeave={e => {e.target.style.background = "transparent"; e.target.style.transform = "translateY(0)"}}
        >
          ↺ New Search
        </button>
      </aside>

      {/* Chat area */}
      <main style={styles.main}>
        <header style={styles.header}>
          <div style={styles.headerTitle}>Holiday Planner</div>
          <div style={styles.headerSub}>
            {messages.length} messages · {stage}
          </div>
        </header>

        <div style={styles.messages}>
          {messages.map((msg, i) => (
            <Message key={i} msg={msg} isNew={i === newMsgIndex} />
          ))}
          {loading && <TypingIndicator />}
          <div ref={endRef} />
        </div>

        <SuggestionChips
          visible={stage === "recommending" && !loading}
          onSelect={handleSend}
        />

        <div style={styles.inputArea}>
          <input
            ref={inputRef}
            style={styles.input}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
            onFocus={(e) => {e.target.style.borderColor = "var(--accent)"; e.target.style.background = "var(--bot-bg)"}}
            onBlur={(e) => {e.target.style.borderColor = "var(--border)"; e.target.style.background = "var(--surface2)"}}
            placeholder={loading ? "TravelAssist is thinking..." : "Type your message..."}
            disabled={loading}
          />
          <button
            style={{ ...styles.sendBtn, opacity: loading || !input.trim() ? 0.5 : 1 }}
            onClick={() => handleSend()}
            disabled={loading || !input.trim()}
            onMouseEnter={e => !e.disabled && (e.currentTarget.style.transform = "translateY(-2px)")}
            onMouseLeave={e => (e.currentTarget.style.transform = "translateY(0)")}
          >
            ➤
          </button>
        </div>
      </main>

      <style>{`
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes bounce {
          0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
          40%            { transform: scale(1);   opacity: 1;   }
        }
      `}</style>
    </div>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = {
  app: { display: "flex", height: "100vh", overflow: "hidden", fontFamily: "var(--font-body)" },

  sidebar: {
    width: 260, background: "var(--surface)", borderRight: "1px solid var(--border)",
    display: "flex", flexDirection: "column", padding: "24px 20px", gap: 0, flexShrink: 0,
  },
  logo: { display: "flex", alignItems: "center", gap: 12, marginBottom: 24 },
  logoIcon: { fontSize: 28, background: "linear-gradient(135deg, var(--accent) 0%, var(--accent2) 100%)", borderRadius: 10, width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", color: "white", boxShadow: "0 4px 12px rgba(78, 159, 61, 0.3)" },
  logoTitle: { fontFamily: "var(--font-head)", fontSize: 18, color: "var(--text)" },
  logoSub: { fontSize: 11, color: "var(--muted)", letterSpacing: "0.05em" },
  divider: { height: 1, background: "var(--border)", margin: "16px 0" },
  sideSection: { marginBottom: 4 },
  sideLabel: { fontSize: 10, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 12 },
  fieldList: { display: "flex", flexDirection: "column", gap: 8 },
  fieldRow: { display: "flex", justifyContent: "space-between", fontSize: 13, color: "var(--muted)" },
  stageBadge: { fontSize: 13, background: "rgba(78, 159, 61, 0.1)", padding: "8px 12px", borderRadius: 8, color: "var(--accent)", border: "1px solid var(--accent)" },
  restartBtn: { background: "transparent", border: "1px solid var(--accent)", borderRadius: 8, color: "var(--accent)", padding: "10px 16px", cursor: "pointer", fontSize: 13, transition: "all 0.2s", fontWeight: 500 },

  progressWrap: { marginBottom: 16 },
  progressBar: { height: 4, background: "var(--border)", borderRadius: 10, overflow: "hidden", marginBottom: 10 },
  progressFill: { height: "100%", background: "linear-gradient(90deg, var(--accent2), var(--accent))", borderRadius: 10, transition: "width 0.5s ease" },
  progressDots: { display: "flex", justifyContent: "space-between" },
  progressDot: { fontSize: 14, opacity: 0.3, transition: "opacity 0.3s" },
  dotFilled: { opacity: 1 },

  main: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" },
  header: { padding: "16px 24px", borderBottom: "1px solid var(--border)", background: "var(--surface)", display: "flex", alignItems: "center", justifyContent: "space-between" },
  headerTitle: { fontFamily: "var(--font-head)", fontSize: 18, color: "var(--text)" },
  headerSub: { fontSize: 12, color: "var(--muted)" },

  messages: { flex: 1, overflowY: "auto", padding: "24px", display: "flex", flexDirection: "column", gap: 16 },

  messageRow: { display: "flex", alignItems: "flex-end", gap: 10, maxWidth: "80%" },
  botRow: { alignSelf: "flex-start" },
  userRow: { alignSelf: "flex-end", flexDirection: "row-reverse" },

  avatar: { width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg, var(--accent) 0%, var(--accent2) 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0, boxShadow: "0 2px 8px rgba(78, 159, 61, 0.25)" },
  userAvatar: { width: 32, height: 32, borderRadius: "50%", background: "var(--user-bg)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 },

  bubble: { padding: "12px 16px", borderRadius: 16, maxWidth: "100%", fontSize: 14, lineHeight: 1.65, wordBreak: "break-word" },
  botBubble: { background: "var(--bot-bg)", border: "1px solid var(--border)", borderBottomLeftRadius: 4, borderRadius: "14px 14px 14px 4px" },
  userBubble: { background: "var(--user-bg)", borderBottomRightRadius: 4, borderRadius: "14px 14px 4px 14px", color: "#cce0ff" },

  timestamp: { fontSize: 10, color: "var(--muted)", marginTop: 6, textAlign: "right" },

  typingDots: { display: "flex", gap: 5, alignItems: "center" },
  dot: { width: 8, height: 8, borderRadius: "50%", background: "var(--accent)", display: "inline-block", animation: "bounce 1.2s infinite ease-in-out" },

  chips: { display: "flex", flexWrap: "wrap", gap: 8, padding: "0 24px 12px" },
  chip: { background: "transparent", border: "1px solid var(--border)", borderRadius: 20, padding: "6px 14px", fontSize: 12, color: "var(--muted)", cursor: "pointer", transition: "all 0.2s", fontFamily: "var(--font-body)" },

  inputArea: { display: "flex", gap: 10, padding: "16px 24px", borderTop: "1px solid var(--border)", background: "var(--surface)" },
  input: {
    flex: 1, background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 12,
    padding: "12px 16px", color: "var(--text)", fontSize: 14, outline: "none", fontFamily: "var(--font-body)",
    transition: "all 0.2s",
  },
  sendBtn: {
    background: "linear-gradient(135deg, var(--accent) 0%, var(--accent2) 100%)", border: "none", borderRadius: 12, width: 46, height: 46,
    color: "white", fontSize: 18, cursor: "pointer", display: "flex", alignItems: "center",
    justifyContent: "center", fontWeight: 700, transition: "all 0.2s", flexShrink: 0, boxShadow: "0 4px 12px rgba(78, 159, 61, 0.25)",
  },
};
