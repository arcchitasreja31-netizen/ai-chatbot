"use client";

import { useEffect, useState, useRef } from "react";
import { io } from "socket.io-client";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const icons = {
  career: "💼",
  finance: "💰",
  health: "❤️",
  study: "📚",
  general: "🤖",
  coding: "💻",
  interview: "🎯",
  travel: "✈️",
  language: "🌍",
  fitness: "🏋️",
  food: "🍳",
  creative: "🎨",
  productivity: "⚡",
  startup: "🚀",
  quiz: "🧠"
};

const availableInterests = [
  "Java",
  "Python",
  "C",
  "C++",
  "DSA",
  "AI/ML",
  "Generative AI",
  "Web Development",
  "App Development",
  "Data Science",
  "Cybersecurity",
  "Cloud Computing",
  "Communication",
  "Interview Preparation",
  "Entrepreneurship"
];

export default function Home() {
  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);

  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [bots, setBots] = useState([]);
  const [sessions, setSessions] = useState([]);

  const [selectedBot, setSelectedBot] = useState(null);
  const [activeSession, setActiveSession] = useState(null);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");

  // PDF document upload
  const [selectedPdf, setSelectedPdf] = useState(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [documentStatus, setDocumentStatus] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [speakingMessage, setSpeakingMessage] = useState(null);
  const [voiceMode, setVoiceMode] = useState(false);

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  // Personalization settings
  const [showSettings, setShowSettings] = useState(false);

  // Admin dashboard
  const [showAdminDashboard, setShowAdminDashboard] = useState(false);
  const [adminStats, setAdminStats] = useState(null);
  const [loadingAdminStats, setLoadingAdminStats] = useState(false);

  const [preferences, setPreferences] = useState({
    preferredLanguage: "English",
    responseStyle: "Simple",
    interests: []
  });

  const [savingPreferences, setSavingPreferences] = useState(false);
  const [loadingPreferences, setLoadingPreferences] = useState(false);

  const socketRef = useRef(null);
  const activeSessionRef = useRef(null);
  const pdfInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const voiceModeRef = useRef(false);
  const busyRef = useRef(false);

  // Keep active session ID available to Socket.IO
  useEffect(() => {
    activeSessionRef.current = activeSession?._id || null;
  }, [activeSession]);

  // Initial loading
  useEffect(() => {
    loadBots();

    const savedToken = localStorage.getItem("ai_token");
    const savedUser = localStorage.getItem("ai_user");

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem("ai_token");
        localStorage.removeItem("ai_user");
      }
    }
  }, []);

  // Load user data after authentication
  useEffect(() => {
    if (token) {
      loadSessions();
      loadPreferences();
    }
  }, [token]);

  // Authenticated Socket.IO connection
  useEffect(() => {
    if (!token) return;

    const socket = io(API, {
      auth: {
        token: token
      }
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("Socket.IO connected:", socket.id);

      if (activeSessionRef.current) {
        socket.emit("join-session", activeSessionRef.current);
      }
    });

    socket.on("connect_error", (err) => {
      console.error("Socket.IO connection failed:", err.message);
      setError("Real-time connection failed: " + err.message);
    });

    socket.on("disconnect", (reason) => {
      console.log("Socket.IO disconnected:", reason);
    });

    socket.on("session-error", (message) => {
      setError(message);
    });

    socket.on("session-joined", (sessionId) => {
      console.log("Joined chat session:", sessionId);
    });

    // Receive messages from other connected browsers
    socket.on("new-message", (data) => {
      console.log("New real-time messages received:", data);

      if (
        !data ||
        !Array.isArray(data.messages) ||
        !activeSessionRef.current ||
        data.sessionId !== activeSessionRef.current
      ) {
        return;
      }

      setMessages(prev => {
        const updated = [...prev];

        data.messages.forEach(message => {
          const alreadyExists = updated.some(
            existing => existing._id && existing._id === message._id
          );

          if (!alreadyExists) {
            updated.push(message);
          }
        });

        return updated;
      });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token]);

  // Join selected chat session
  useEffect(() => {
    if (!token || !activeSession?._id) return;

    if (socketRef.current?.connected) {
      socketRef.current.emit("join-session", activeSession._id);
    }
  }, [token, activeSession]);

  // Load chatbots
  async function loadBots() {
    try {
      const response = await fetch(`${API}/api/bots`);
      const data = await response.json();

      setBots(Array.isArray(data) ? data : []);
    } catch {
      setError("Cannot connect to backend. Start your server first.");
    }
  }

  // Load conversations
  async function loadSessions() {
    try {
      const response = await fetch(`${API}/api/chats`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (response.ok) {
        setSessions(await response.json());
      }
    } catch {
      setError("Could not load conversations.");
    }
  }

  // Load personalization preferences
  async function loadPreferences() {
    setLoadingPreferences(true);

    try {
      const response = await fetch(`${API}/api/preferences`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load preferences.");
      }

      setPreferences({
        preferredLanguage: data.preferredLanguage || "English",
        responseStyle: data.responseStyle || "Simple",
        interests: data.interests || []
      });

    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingPreferences(false);
    }
  }

  // Save personalization preferences
  async function savePreferences() {
    setSavingPreferences(true);
    setError("");

    try {
      const response = await fetch(`${API}/api/preferences`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(preferences)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not save preferences.");
      }

      setPreferences(data.preferences);

      // Update locally stored user preferences
      const updatedUser = {
        ...user,
        preferences: data.preferences
      };

      setUser(updatedUser);
      localStorage.setItem("ai_user", JSON.stringify(updatedUser));

      setShowSettings(false);

      alert("Your preferences have been saved successfully!");

    } catch (err) {
      setError(err.message);
    } finally {
      setSavingPreferences(false);
    }
  }

  // Update individual preference
  function updatePreference(field, value) {
    setPreferences(prev => ({
      ...prev,
      [field]: value
    }));
  }

  // Add or remove interests
  function toggleInterest(interest) {
    setPreferences(prev => {
      const exists = prev.interests.includes(interest);

      return {
        ...prev,
        interests: exists
          ? prev.interests.filter(item => item !== interest)
          : [...prev.interests, interest]
      };
    });
  }

  // Authentication
  async function authenticate(e) {
    e.preventDefault();

    setLoading(true);
    setError("");

    try {
      const endpoint = mode === "login" ? "login" : "register";

      const body = mode === "login"
        ? { email, password }
        : { name, email, password };

      const response = await fetch(`${API}/api/auth/${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Authentication failed.");
      }

      if (mode === "register") {
        setMode("login");
        setError("Registration successful! Please log in.");
        return;
      }

      localStorage.setItem("ai_token", data.token);
      localStorage.setItem("ai_user", JSON.stringify(data.user));

      setToken(data.token);
      setUser(data.user);
      setPassword("");

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Logout
  function logout() {
    socketRef.current?.disconnect();
    socketRef.current = null;

    localStorage.removeItem("ai_token");
    localStorage.removeItem("ai_user");

    setToken("");
    setUser(null);

    setSelectedBot(null);
    setActiveSession(null);
    activeSessionRef.current = null;

    setMessages([]);
    setSessions([]);
    setInput("");

    setSelectedPdf(null);
    setUploadingPdf(false);
    setDocumentStatus("");
    if (pdfInputRef.current) pdfInputRef.current.value = "";

    setShowSettings(false);
    setShowAdminDashboard(false);
    setAdminStats(null);
    setLoadingAdminStats(false);
    setError("");
  }

  // Start new chat
  async function startChat(bot) {
    setBusy(true);
    setError("");

    try {
      const response = await fetch(`${API}/api/chats`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          botId: bot._id
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not start chat.");
      }

      setSelectedBot(bot);
      setActiveSession(data);

      activeSessionRef.current = data._id;

      setMessages([]);
      setInput("");

      setSelectedPdf(null);
      setUploadingPdf(false);
      setDocumentStatus("");
      if (pdfInputRef.current) pdfInputRef.current.value = "";

      await loadSessions();

    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
    // Open existing chat
  async function openChat(session) {
    setBusy(true);
    setError("");

    try {
      const response = await fetch(
        `${API}/api/chats/${session._id}/messages`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load chat.");
      }

      setActiveSession(session);
      activeSessionRef.current = session._id;

      setSelectedBot(session.botId);
      setMessages(data);
      setInput("");

      setSelectedPdf(null);
      setUploadingPdf(false);
      setDocumentStatus("");

      if (pdfInputRef.current) pdfInputRef.current.value = "";

    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // PDF selection
  function handlePdfSelection(e) {
    const file = e.target.files?.[0];

    if (!file) return;

    if (
      file.type !== "application/pdf" ||
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setDocumentStatus("Please select a valid PDF file.");
      setSelectedPdf(null);
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setDocumentStatus("PDF size must be 5 MB or less.");
      setSelectedPdf(null);
      e.target.value = "";
      return;
    }

    setSelectedPdf(file);
    setDocumentStatus(`Selected: ${file.name}`);
  }

  // Upload PDF
  async function handlePdfUpload() {
    if (!activeSession?._id || !selectedPdf || !token || uploadingPdf) {
      return;
    }

    setUploadingPdf(true);
    setDocumentStatus("Uploading and processing PDF...");

    try {
      const formData = new FormData();
      formData.append("pdf", selectedPdf);

      const response = await fetch(
        `${API}/api/documents/${activeSession._id}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`
          },
          body: formData
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "PDF upload failed.");
      }

      setDocumentStatus(
        `Successfully uploaded: ${data.document.fileName}`
      );

      setSelectedPdf(null);

      if (pdfInputRef.current) {
        pdfInputRef.current.value = "";
      }

    } catch (error) {
      setDocumentStatus(error.message || "PDF upload failed.");
    } finally {
      setUploadingPdf(false);
    }
  }

  // Get speech language from user preferences
function getSpeechLanguageCode(language) {
  const languageCodes = {
    English: "en-IN",
    Telugu: "te-IN",
    Hindi: "hi-IN",
    Tamil: "ta-IN",
    Kannada: "kn-IN",
    Malayalam: "ml-IN"
  };

  return languageCodes[language] || "en-IN";
}
// Start voice input
  function startVoiceInput() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError("Voice input is not supported in this browser. Please use Google Chrome.");
      return;
    }

    try {
      recognitionRef.current?.stop();

      const recognition = new SpeechRecognition();

      recognition.lang = getSpeechLanguageCode(preferences.preferredLanguage);
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        setIsListening(true);
        setError("");
      };

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript.trim();

        if (!transcript) return;

        if (voiceModeRef.current) {
          sendMessage(null, transcript);
        } else {
          setInput(previous =>
            previous ? `${previous} ${transcript}` : transcript
          );
        }
      };

      recognition.onerror = (event) => {
        setError(
          event.error === "not-allowed"
            ? "Microphone permission denied. Please allow microphone access."
            : "Voice recognition failed. Please try again."
        );
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();

    } catch (error) {
      setIsListening(false);
      setError("Could not start microphone. Please try again.");
    }
  }

  function startVoiceMode() {
  voiceModeRef.current = true;
  setVoiceMode(true);
  startVoiceInput();
}

function stopVoiceMode() {
  voiceModeRef.current = false;
  setVoiceMode(false);
  stopVoiceInput();
  stopSpeaking();
}
// Stop voice input
  function stopVoiceInput() {
    recognitionRef.current?.stop();
    setIsListening(false);
  }

  // Resume listening after the AI finishes speaking
  function resumeVoiceMode() {
    if (!voiceModeRef.current) return;

    if (busyRef.current) {
      setTimeout(resumeVoiceMode, 300);
      return;
    }

    setTimeout(() => {
      if (voiceModeRef.current && !busyRef.current) {
        startVoiceInput();
      }
    }, 500);
  }
  // Read an AI response aloud
  function speakMessage(message, index) {
    if (!window.speechSynthesis) {
      setError("Voice playback is not supported in this browser.");
      return;
    }

    if (speakingMessage === index) {
      window.speechSynthesis.cancel();
      setSpeakingMessage(null);
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(message);

    utterance.lang = getSpeechLanguageCode(preferences.preferredLanguage);
    utterance.rate = 1;
    utterance.pitch = 1;

    utterance.onstart = () => setSpeakingMessage(index);
    utterance.onend = () => {
      setSpeakingMessage(null);

      if (voiceModeRef.current) {
        resumeVoiceMode();
      }
    };
    utterance.onerror = () => setSpeakingMessage(null);

    window.speechSynthesis.speak(utterance);
  }

  // Stop AI voice playback
  function stopSpeaking() {
    window.speechSynthesis?.cancel();
    setSpeakingMessage(null);
  }
  // Send message to AI
  async function sendMessage(e, voiceText = null) {
    e?.preventDefault();

    const content = (voiceText ?? input).trim();
    if (!content || !activeSession || busy || busyRef.current) return;
    busyRef.current = true;
    const sessionId = activeSession._id;

    setInput("");

    // Display user's message immediately
    setMessages(prev => [
      ...prev,
      {
        role: "user",
        content
      }
    ]);

    setBusy(true);
    setError("");

    try {
      const response = await fetch(
        `${API}/api/ai/${sessionId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            content,
            socketId: socketRef.current?.id
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "AI response failed.");
      }

      // Avoid duplicate assistant messages
      setMessages(prev => {
        const assistantMessage = data.messages?.find(
          message => message.role === "assistant"
        );

        if (
          assistantMessage &&
          prev.some(message => message._id === assistantMessage._id)
        ) {
          return prev;
        }

        return [
          ...prev,
          assistantMessage || {
            role: "assistant",
            content: data.reply
          }
        ];
      });

      // Automatically speak the AI response
      const assistantText =
        data.messages?.find(message => message.role === "assistant")?.content
        || data.reply;

      if (assistantText) {
        speakMessage(assistantText, messages.length + 1);
      }

      await loadSessions();

    } catch (err) {
      setError(err.message);

      setMessages(prev => [
        ...prev,
        {
          role: "assistant",
          content: "Sorry, I couldn't respond. Please try again."
        }
      ]);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  // Load admin analytics
  async function loadAdminStats() {
    setLoadingAdminStats(true);
    setError("");

    try {
      const response = await fetch(`${API}/api/admin/stats`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load admin analytics.");
      }

      setAdminStats(data);

    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingAdminStats(false);
    }
  }

  // Filter chatbots
  const filteredBots = bots.filter(bot =>
    `${bot.name} ${bot.description} ${bot.slug}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  // Login and registration screen
  if (!token) {
    return (
      <main className="auth-page">
        <div className="auth-decoration decoration-one" />
        <div className="auth-decoration decoration-two" />

        <section className="auth-card">
          <div className="brand-mark">{"\u2726"}</div>

          <p className="eyebrow">YOUR PERSONAL AI UNIVERSE</p>

          <h1>
            One platform.<br />
            <span>Infinite minds.</span>
          </h1>

          <p className="auth-subtitle">
            Meet your team of AI specialists. Learn, create, plan and achieve more.
          </p>

          <div className="auth-tabs">
            <button
              className={mode === "login" ? "active" : ""}
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              Login
            </button>

            <button
              className={mode === "register" ? "active" : ""}
              onClick={() => {
                setMode("register");
                setError("");
              }}
            >
              Create account
            </button>
          </div>

          <form onSubmit={authenticate} className="auth-form">
            {mode === "register" && (
              <label>
                Your name

                <input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Enter your name"
                  required
                />
              </label>
            )}

            <label>
              Email address

              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>

            <label>
              Password

              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                minLength={8}
                required
              />
            </label>

            {error && <p className="error-message">{error}</p>}

            <button className="primary-button" disabled={loading}>
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Enter your workspace ?"
                  : "Create my account ?"}
            </button>
          </form>

          <p className="auth-footer">
            Powered by Gemini AI · Built for curious minds
          </p>
        </section>
      </main>
    );
  }

  // Main dashboard
  return (
    <main className="app-shell">

      {/* Sidebar */}
      <aside className="sidebar">

        <div className="sidebar-brand">
          <span>{"\u{1F50D}"}</span>

          <div>
            MindSpace
            <small>AI WORKSPACE</small>
          </div>
        </div>

        <button
          className="new-chat-button"
          onClick={()=> {
            setActiveSession(null);
            activeSessionRef.current = null;
            setSelectedBot(null);
            setMessages([]);
            setSelectedPdf(null);
            setUploadingPdf(false);
            setDocumentStatus("");
            if (pdfInputRef.current) pdfInputRef.current.value = "";
          }}
        >
          + Explore chatbots
        </button>

        <p className="side-heading">YOUR WORKSPACE</p>

        <button
          className={`side-link ${
            !activeSession && !selectedBot ? "selected" : ""
          }`}
          onClick={() => {
            setActiveSession(null);
            activeSessionRef.current = null;
            setSelectedBot(null);
            setMessages([]);
            setSelectedPdf(null);
            setUploadingPdf(false);
            setDocumentStatus("");
            if (pdfInputRef.current) pdfInputRef.current.value = "";
          }}
        >
          {"\u{1F50E}"} <span>Discover bots</span>
        </button>

        <button
          className="side-link"
          onClick={() => setShowSettings(true)}
        >
          {"\u{2699}\u{FE0F}"} <span>Personalization settings</span>
        </button>

        {user?.role === "admin" && (
          <button
            className="side-link"
            onClick={() => {
              setShowAdminDashboard(true);
              setSelectedBot(null);
              loadAdminStats();
            }}
          >
            {"\u{1F6E1}"} <span>Admin Dashboard</span>
          </button>
        )}

        <p className="side-heading history-heading">
          RECENT CONVERSATIONS
        </p>

        <div className="history-list">
          {sessions.map(session => (
            <button
              key={session._id}
              className={`history-item ${
                activeSession?._id === session._id ? "selected" : ""
              }`}
              onClick={() => openChat(session)}
            >
              <span>{icons[session.botId?.slug] || "\u{1F916}"}</span>

              <span className="history-title">
                {session.title || "New Chat"}
              </span>
            </button>
          ))}

          {sessions.length === 0 && (
            <p className="empty-history">
              Your conversations will appear here.
            </p>
          )}
        </div>

        {/* Profile */}
        <div className="profile-area">
          <div className="avatar">
            {user?.name?.charAt(0)?.toUpperCase() || "U"}
          </div>

          <div className="profile-name">
            {user?.name}
            <small>{user?.email}</small>
          </div>

          <button
            className="logout-button"
            onClick={logout}
            title="Log out"
          >
            Logout
          </button>
        </div>
      </aside>
      {/* Main area */}
      <section className="main-area">

        <header className="topbar">
          <div>
            <span className="online-dot" />
            All systems ready
          </div>

          <div className="topbar-right">
            {"\u{2728}"} Gemini AI
            <span className="topbar-divider">|</span>
            15 specialist bots
          </div>
        </header>

        {error && (
          <div className="global-error">
            {error}
            <button onClick={() => setError("")}>{"\u00D7"}</button>
          </div>
        )}

        {user?.role === "admin" && showAdminDashboard ? (
          <div style={{ padding: "30px", overflowY: "auto", height: "100%" }}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "25px"
            }}>
              <div>
                <h1 style={{ fontSize: "28px", marginBottom: "6px" }}>
                  Admin Dashboard
                </h1>
                <p style={{ opacity: 0.7 }}>
                  Overview of your AI chatbot platform.
                </p>
              </div>

              <button
                onClick={loadAdminStats}
                disabled={loadingAdminStats}
                style={{
                  padding: "11px 20px",
                  borderRadius: "10px",
                  border: "none",
                  cursor: "pointer"
                }}
              >
                {loadingAdminStats ? "Refreshing..." : "🔄 Refresh"}
              </button>
            </div>

            {loadingAdminStats && !adminStats ? (
              <p>Loading analytics...</p>
            ) : adminStats ? (
              <>
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "18px",
                  marginBottom: "30px"
                }}>
                  {[
                    ["Total registered users", adminStats.analytics.totalUsers, "\u{1F465}"],
                    ["Total conversations", adminStats.analytics.totalSessions, "\u{1F4AC}"],
                    ["Total messages", adminStats.analytics.totalMessages, "\u{1F4E8}"],
                    ["Active bots", adminStats.analytics.activeBots, "\u{1F916}"]
                  ].map(([label, value, icon]) => (
                    <div key={label} style={{
                      padding: "22px",
                      borderRadius: "16px",
                      background: "var(--card-bg, #ffffff)",
                      border: "1px solid var(--border-color, #e5e7eb)"
                    }}>
                      <div style={{ fontSize: "25px" }}>{icon}</div>
                      <h2 style={{ fontSize: "28px", margin: "12px 0 5px" }}>
                        {value}
                      </h2>
                      <p style={{ fontSize: "13px", opacity: 0.7 }}>
                        {label}
                      </p>
                    </div>
                  ))}
                </div>

                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                  gap: "20px"
                }}>
                  <div style={{
                    padding: "20px",
                    borderRadius: "16px",
                    border: "1px solid var(--border-color, #e5e7eb)"
                  }}>
                    <h3 style={{ marginBottom: "18px" }}>{"\u{1F465}"} Recent Users</h3>

                    {adminStats.recentUsers.length ? (
                      adminStats.recentUsers.map(user => (
                        <div key={user._id} style={{
                          padding: "12px 0",
                          borderBottom: "1px solid var(--border-color, #e5e7eb)"
                        }}>
                          <strong>{user.name}</strong>
                          <p style={{ fontSize: "13px", opacity: 0.7 }}>
                            {user.email}
                          </p>
                          <small>{user.role} ? {new Date(user.createdAt).toLocaleDateString()}</small>
                        </div>
                      ))
                    ) : (
                      <p>No users found.</p>
                    )}
                  </div>

                  <div style={{
                    padding: "20px",
                    borderRadius: "16px",
                    border: "1px solid var(--border-color, #e5e7eb)"
                  }}>
                    <h3 style={{ marginBottom: "18px" }}>{"\u{1F4AC}"} Recent Conversations</h3>

                    {adminStats.recentSessions.length ? (
                      adminStats.recentSessions.map(session => (
                        <div key={session._id} style={{
                          padding: "12px 0",
                          borderBottom: "1px solid var(--border-color, #e5e7eb)"
                        }}>
                          <strong>{session.title || "New Conversation"}</strong>
                          <p style={{ fontSize: "13px", opacity: 0.7 }}>
                            User: {session.userId?.name || "Unknown"}
                          </p>
                          <small>
                            Bot: {session.botId?.name || "Unknown"} ? {new Date(session.createdAt).toLocaleDateString()}
                          </small>
                        </div>
                      ))
                    ) : (
                      <p>No conversations found.</p>
                    )}
                  </div>

                  <div style={{
                    padding: "20px",
                    borderRadius: "16px",
                    border: "1px solid var(--border-color, #e5e7eb)"
                  }}>
                    <h3 style={{ marginBottom: "18px" }}>{"\u{1F916}"} Most Used Bots</h3>

                    {adminStats.mostUsedBots.length ? (
                      adminStats.mostUsedBots.map((bot, index) => (
                        <div key={bot.slug || index} style={{
                          display: "flex",
                          justifyContent: "space-between",
                          padding: "13px 0",
                          borderBottom: "1px solid var(--border-color, #e5e7eb)"
                        }}>
                          <strong>{index + 1}. {bot.name}</strong>
                          <span>{bot.totalChats} chats</span>
                        </div>
                      ))
                    ) : (
                      <p>No bot usage data found.</p>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <p>Analytics are not available yet.</p>
            )}
          </div>
        ) : !selectedBot ? (
          <div className="discovery">

            <div className="welcome-section">
              <p className="eyebrow">YOUR AI TEAM IS READY</p>

              <h1>
                Good to see you, {user?.name?.split(" ")[0] || "there"}.
              </h1>

              <p>What would you like to explore today?</p>

              <div className="search-box">
                <span>{"\u{1F50D}"}</span>

                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Find your perfect AI assistant..."
                />
              </div>
            </div>

            <div className="section-title">
              <div>
                <h2>Meet your specialists</h2>
                <p>15 minds. 15 unique ways to help you.</p>
              </div>

              <span>{filteredBots.length} ASSISTANTS</span>
            </div>

            <div className="bot-grid">
              {filteredBots.map(bot => (
                <button
                  key={bot._id}
                  className="bot-card"
                  onClick={() => startChat(bot)}
                  disabled={busy}
                >
                  <div className="bot-card-top">
                    <span className="bot-icon">
                      {icons[bot.slug] || "\u{1F916}"}
                    </span>

                    <span className="arrow-icon">{"\u2197"}</span>
                  </div>

                  <h3>{bot.name}</h3>

                  <p>{bot.description}</p>

                  <div className="bot-card-bottom">
                    <span>AI SPECIALIST</span>
                    <span>Start chatting {"\u{27A1}"}</span>
                  </div>
                </button>
              ))}
            </div>

            {filteredBots.length === 0 && (
              <p className="empty-history">
                No assistants match your search.
              </p>
            )}
          </div>

        ) : (

          /* Chat interface */
          <div className="chat-layout">

            <div className="chat-heading">
              <button
                className="back-button"
                onClick={() => {
                  setSelectedBot(null);
                  setActiveSession(null);
                  activeSessionRef.current = null;
                  setMessages([]);
                }}
              >
                {"\u{2B05}\u{FE0F}"} All bots
              </button>

              <div className="chat-bot-info">
                <span className="chat-bot-icon">
                  {icons[selectedBot.slug] || "\u{1F916}"}
                </span>

                <div>
                  <h2>{selectedBot.name}</h2>
                  <p>{selectedBot.description}</p>
                </div>
              </div>

              <button
                className="new-conversation"
                onClick={() => startChat(selectedBot)}
              >
                + New chat
              </button>
            </div>

            <div className="messages-area">

              {messages.length === 0 && (
                <div className="chat-welcome">
                  <span>{icons[selectedBot.slug] || "\u{1F916}"}</span>

                  <h2>Hi! I'm {selectedBot.name}.</h2>

                  <p>{selectedBot.description}</p>

                  <p className="suggestion-label">
                    START WITH A QUESTION
                  </p>

                  <button onClick={() => setInput("How can you help me?")}>
                    How can you help me?
                  </button>
                </div>
              )}

              {messages.map((message, index) => (
                <div
                  key={message._id || index}
                  className={`message-row ${
                    message.role === "user" ? "user-row" : ""
                  }`}
                >
                  {message.role !== "user" && (
                    <span className="message-avatar">
                      {icons[selectedBot.slug] || "\u{1F916}"}
                    </span>
                  )}

                  <div
                    className={`message-bubble ${
                      message.role === "user" ? "user-bubble" : ""
                    }`}
                  >
                    <small>
                      {message.role === "user"
                        ? "YOU"
                        : selectedBot.name.toUpperCase()}
                    </small>

                    <p>{message.content}</p>
                    {message.role !== "user" && (
                      <button
                        type="button"
                        onClick={() => speakMessage(message.content, index)}
                        style={{
                          width: "auto",
                          height: "32px",
                          padding: "0 10px",
                          marginTop: "8px",
                          fontSize: "13px"
                        }}
                        title={speakingMessage === index ? "Stop speaking" : "Read aloud"}
                      >
                        {speakingMessage === index ? "⏹️ Stop" : "🔊 Listen"}
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {busy && (
                <div className="thinking">
                  <span />
                  <span />
                  <span />

                  <small>{selectedBot.name} is thinking...</small>
                </div>
              )}
            </div>

            <form className="composer" onSubmit={sendMessage}>
              <div
                className="composer-attachments"
                style={{
                  flexBasis: "100%",
                  display: "flex",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px"
                }}
              >
                <input
                  ref={pdfInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handlePdfSelection}
                  style={{ display: "none" }}
                />

                <button
                  type="button"
                  onClick={() => pdfInputRef.current?.click()}
                  disabled={uploadingPdf || busy}
                  style={{
                    width: "auto",
                    height: "34px",
                    padding: "0 12px",
                    fontSize: "12px"
                  }}
                >
                  {"\u{1F4CE}"} Attach PDF
                </button>

                {selectedPdf && (
                  <>
                    <span style={{ fontSize: "11px", color: "#66558b" }}>
                      {selectedPdf.name}
                    </span>

                    <button
                      type="button"
                      onClick={handlePdfUpload}
                      disabled={uploadingPdf || busy}
                      style={{
                        width: "auto",
                        height: "34px",
                        padding: "0 12px",
                        fontSize: "12px"
                      }}
                    >
                      {uploadingPdf ? "Uploading..." : "Upload PDF"}
                    </button>
                  </>
                )}

                {documentStatus && (
                  <span
                    role="status"
                    style={{ fontSize: "11px", color: "#7656d8" }}
                  >
                    {documentStatus}
                  </span>
                )}
              </div>

              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder={`Message ${selectedBot.name}...`}
                disabled={busy}
              />

              <button
                type="button"
                onClick={isListening ? stopVoiceInput : startVoiceInput}
                disabled={busy}
                title={isListening ? "Stop recording" : "Speak your message"}
                style={{
                  width: "48px",
                  minWidth: "48px",
                  height: "44px"
                }}
              >
                {isListening ? "⏹️" : "🎤"}
              </button>

              <button
                type="button"
                onClick={voiceMode ? stopVoiceMode : startVoiceMode}
                disabled={busy}
                title={voiceMode ? "Turn off Voice Mode" : "Start hands-free Voice Mode"}
                style={{
                  width: "auto",
                  minWidth: "105px",
                  height: "44px",
                  padding: "0 10px",
                  fontSize: "12px"
                }}
              >
                {voiceMode ? "🔴 Voice On" : "🎙️ Voice Mode"}
              </button>

              <button
                type="submit"
                disabled={busy || !input.trim()}
              >
                ➤
              </button>

              <p>AI can make mistakes. Check important information.</p>
            </form>
          </div>
        )}
      </section>

      {/* PERSONALIZATION SETTINGS MODAL */}
      {showSettings && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowSettings(false);
            }
          }}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "20px"
          }}
        >
          <div
            style={{
              background: "#ffffff",
              color: "#202338",
              width: "100%",
              maxWidth: "600px",
              maxHeight: "90vh",
              overflowY: "auto",
              borderRadius: "20px",
              padding: "30px",
              boxShadow: "0 25px 80px rgba(0,0,0,0.25)"
            }}
          >

            {/* Modal heading */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "10px"
              }}
            >
              <div>
                <p
                  style={{
                    fontSize: "11px",
                    letterSpacing: "2px",
                    fontWeight: "700",
                    color: "#8b5cf6",
                    marginBottom: "8px"
                  }}
                >
                  MAKE MINDSPACE YOURS
                </p>

                <h2 style={{ fontSize: "25px", margin: 0 }}>
                  {"\u{2699}\u{FE0F}"} Personalization
                </h2>
              </div>

              <button
                onClick={() => setShowSettings(false)}
                style={{
                  border: "none",
                  background: "#f1f1f5",
                  borderRadius: "50%",
                  width: "36px",
                  height: "36px",
                  cursor: "pointer",
                  fontSize: "20px"
                }}
              >
                ?
              </button>
            </div>

            <p
              style={{
                color: "#77788a",
                fontSize: "14px",
                marginBottom: "25px"
              }}
            >
              Customize how your AI assistants communicate with you.
            </p>

            {loadingPreferences ? (
              <p>Loading your preferences...</p>
            ) : (
              <>
                {/* Language */}
                <div style={{ marginBottom: "25px" }}>
                  <label
                    style={{
                      display: "block",
                      fontWeight: "700",
                      marginBottom: "10px"
                    }}
                  >
                    {"\u{1F310}"} Preferred language
                  </label>

                  <select
                    value={preferences.preferredLanguage}
                    onChange={e =>
                      updatePreference("preferredLanguage", e.target.value)
                    }
                    style={{
                      width: "100%",
                      padding: "13px",
                      borderRadius: "10px",
                      border: "1px solid #dedee8",
                      background: "#fafaff",
                      fontSize: "14px"
                    }}
                  >
                    <option value="English">English</option>
                    <option value="Telugu">Telugu</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Tamil">Tamil</option>
                    <option value="Kannada">Kannada</option>
                    <option value="Malayalam">Malayalam</option>
                  </select>
                </div>

                {/* Response style */}
                <div style={{ marginBottom: "25px" }}>
                  <label
                    style={{
                      display: "block",
                      fontWeight: "700",
                      marginBottom: "10px"
                    }}
                  >
                    {"\u{1F4AC}"} Response style
                  </label>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(2, 1fr)",
                      gap: "10px"
                    }}
                  >
                    {[
                      {
                        value: "Simple",
                        description: "Easy words and clear explanations",
                        icon: "\u{1F4AC}"
                      },
                      {
                        value: "Detailed",
                        description: "In-depth explanations and examples",
                        icon: "\u{1F4AC}"
                      },
                      {
                        value: "Professional",
                        description: "Formal and structured responses",
                        icon: "\u{1F4AC}"
                      },
                      {
                        value: "Friendly",
                        description: "Casual and conversational responses",
                        icon: "\u{1F4AC}"
                      }
                    ].map(style => (
                      <button
                        key={style.value}
                        type="button"
                        onClick={() =>
                          updatePreference("responseStyle", style.value)
                        }
                        style={{
                          textAlign: "left",
                          padding: "13px",
                          borderRadius: "12px",
                          border:
                            preferences.responseStyle === style.value
                              ? "2px solid #8b5cf6"
                              : "1px solid #dedee8",
                          background:
                            preferences.responseStyle === style.value
                              ? "#f4efff"
                              : "#ffffff",
                          cursor: "pointer"
                        }}
                      >
                        <strong>
                          {style.icon} {style.value}
                        </strong>

                        <p
                          style={{
                            fontSize: "11px",
                            color: "#77788a",
                            marginTop: "6px",
                            lineHeight: "1.5"
                          }}
                        >
                          {style.description}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Interests */}
                <div style={{ marginBottom: "25px" }}>
                  <label
                    style={{
                      display: "block",
                      fontWeight: "700",
                      marginBottom: "8px"
                    }}
                  >
                    {"\u{1F3AF}"} Your interests
                  </label>

                  <p
                    style={{
                      color: "#77788a",
                      fontSize: "12px",
                      marginBottom: "13px"
                    }}
                  >
                    Select topics you are interested in.
                  </p>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "9px"
                    }}
                  >
                    {availableInterests.map(interest => {
                      const selected =
                        preferences.interests.includes(interest);

                      return (
                        <button
                          key={interest}
                          type="button"
                          onClick={() => toggleInterest(interest)}
                          style={{
                            padding: "9px 13px",
                            borderRadius: "25px",
                            border: selected
                              ? "1px solid #8b5cf6"
                              : "1px solid #dedee8",
                            background: selected
                              ? "#f0eaff"
                              : "#ffffff",
                            color: selected
                              ? "#7138cf"
                              : "#55566a",
                            fontSize: "12px",
                            fontWeight: selected ? "700" : "500",
                            cursor: "pointer"
                          }}
                        >
                          {selected ? "\u2713 " : "+ "}
                          {interest}
                        </button>
                      );
                    })}
                  </div>

                  <p
                    style={{
                      color: "#77788a",
                      fontSize: "11px",
                      marginTop: "12px"
                    }}
                  >
                    {preferences.interests.length} interests selected
                  </p>
                </div>

                {/* Save and cancel */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: "12px",
                    marginTop: "30px"
                  }}
                >
                  <button
                    onClick={() => {
                      setShowSettings(false);
                      loadPreferences();
                    }}
                    style={{
                      padding: "12px 20px",
                      border: "1px solid #dedee8",
                      borderRadius: "10px",
                      background: "#ffffff",
                      cursor: "pointer",
                      fontWeight: "600"
                    }}
                  >
                    Cancel
                  </button>

                  <button
                    onClick={savePreferences}
                    disabled={savingPreferences}
                    style={{
                      padding: "12px 22px",
                      border: "none",
                      borderRadius: "10px",
                      background: "#7952d8",
                      color: "#ffffff",
                      cursor: savingPreferences ? "not-allowed" : "pointer",
                      fontWeight: "700",
                      opacity: savingPreferences ? 0.7 : 1
                    }}
                  >
                    {savingPreferences
                      ? "Saving..."
                      : "Save preferences ✓"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
