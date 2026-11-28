
"use client";

import { useEffect, useState, useRef } from "react";
import { io } from "socket.io-client";

const API = "http://localhost:5000";

const icons = {
  career: "💼", finance: "💰", health: "❤️", study: "📚",
  general: "🤖", coding: "💻", interview: "🎯", travel: "✈️",
  language: "🌍", fitness: "🏋️", food: "🍳", creative: "🎨",
  productivity: "⚡", startup: "🚀", quiz: "🧠"
};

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
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  // Socket.IO reference
  const socketRef = useRef(null);

  useEffect(() => {
    loadBots();
    const savedToken = localStorage.getItem("ai_token");
    const savedUser = localStorage.getItem("ai_user");

    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
  }, []);

  useEffect(() => {
    if (token) loadSessions();
  }, [token]);

  // Socket.IO connection
  useEffect(() => {
    if (!token) return;

    socketRef.current = io(API);

    socketRef.current.on("connect", () => {
      console.log("Socket.IO connected:", socketRef.current.id);
    });

    socketRef.current.on("disconnect", () => {
      console.log("Socket.IO disconnected");
    });

    return () => {
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [token]);

  async function loadBots() {
    try {
      const response = await fetch(`${API}/api/bots`);
      const data = await response.json();
      setBots(Array.isArray(data) ? data : []);
    } catch {
      setError("Cannot connect to backend. Start your server first.");
    }
  }

  async function loadSessions() {
    try {
      const response = await fetch(`${API}/api/chats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) setSessions(await response.json());
    } catch {
      setError("Could not load conversations.");
    }
  }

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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Authentication failed.");

      if (mode === "register") {
        setMode("login");
        setError("Registration successful! Please log in.");
        setLoading(false);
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

  function logout() {
    localStorage.removeItem("ai_token");
    localStorage.removeItem("ai_user");
    setToken("");
    setUser(null);
    setSelectedBot(null);
    setActiveSession(null);
    setMessages([]);
    setSessions([]);
  }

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
        body: JSON.stringify({ botId: bot._id })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not start chat.");

      setSelectedBot(bot);
      setActiveSession(data);
      setMessages([]);
      await loadSessions();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function openChat(session) {
    setBusy(true);
    setError("");

    try {
      const response = await fetch(
        `${API}/api/chats/${session._id}/messages`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load chat.");

      setActiveSession(session);
      setSelectedBot(session.botId);
      setMessages(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendMessage(e) {
    e.preventDefault();
    if (!input.trim() || !activeSession || busy) return;

    const content = input.trim();
    setInput("");
    setMessages(prev => [...prev, { role: "user", content }]);
    setBusy(true);
    setError("");

    try {
      const response = await fetch(`${API}/api/ai/${activeSession._id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ content })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "AI response failed.");

      setMessages(prev => [...prev, { role: "assistant", content: data.reply }]);
      await loadSessions();
    } catch (err) {
      setError(err.message);
      setMessages(prev => [
        ...prev,
        { role: "assistant", content: "Sorry, I couldn't respond. Please try again." }
      ]);
    } finally {
      setBusy(false);
    }
  }

  const filteredBots = bots.filter(bot =>
    `${bot.name} ${bot.description} ${bot.slug}`
      .toLowerCase().includes(search.toLowerCase())
  );

  if (!token) {
    return (
      <main className="auth-page">
        <div className="auth-decoration decoration-one" />
        <div className="auth-decoration decoration-two" />
        <section className="auth-card">
          <div className="brand-mark">✳</div>
          <p className="eyebrow">YOUR PERSONAL AI UNIVERSE</p>
          <h1>One platform.<br /><span>Infinite minds.</span></h1>
          <p className="auth-subtitle">
            Meet your team of AI specialists. Learn, create, plan and achieve more.
          </p>

          <div className="auth-tabs">
            <button className={mode === "login" ? "active" : ""} onClick={() => {setMode("login");setError("");}}>Login</button>
            <button className={mode === "register" ? "active" : ""} onClick={() => {setMode("register");setError("");}}>Create account</button>
          </div>

          <form onSubmit={authenticate} className="auth-form">
            {mode === "register" && (
              <label>Your name<input value={name} onChange={e => setName(e.target.value)} placeholder="Enter your name" required /></label>
            )}
            <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></label>
            <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required /></label>
            {error && <p className="error-message">{error}</p>}
            <button className="primary-button" disabled={loading}>
              {loading ? "Please wait..." : mode === "login" ? "Enter your workspace →" : "Create my account →"}
            </button>
          </form>
          <p className="auth-footer">Powered by Gemini AI · Built for curious minds</p>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand"><span>✳</span><div>MindSpace<small>AI WORKSPACE</small></div></div>
        <button className="new-chat-button" onClick={() => {setActiveSession(null);setSelectedBot(null);setMessages([]);}}>＋ Explore chatbots</button>

        <p className="side-heading">YOUR WORKSPACE</p>
        <button className={`side-link ${!activeSession && !selectedBot ? "selected" : ""}`} onClick={() => {setActiveSession(null);setSelectedBot(null);setMessages([]);}}>⌂ <span>Discover bots</span></button>

        <p className="side-heading history-heading">RECENT CONVERSATIONS</p>
        <div className="history-list">
          {sessions.map(session => (
            <button key={session._id} className={`history-item ${activeSession?._id === session._id ? "selected" : ""}`} onClick={() => openChat(session)}>
              <span>{icons[session.botId?.slug] || "🤖"}</span>
              <span className="history-title">{session.title || "New Chat"}</span>
            </button>
          ))}
          {sessions.length === 0 && <p className="empty-history">Your conversations will appear here.</p>}
        </div>

        <div className="profile-area">
          <div className="avatar">{user?.name?.charAt(0)?.toUpperCase() || "U"}</div>
          <div className="profile-name">{user?.name}<small>{user?.email}</small></div>
          <button className="logout-button" onClick={logout} title="Log out">↗</button>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div><span className="online-dot" /> All systems ready</div>
          <div className="topbar-right">✦ Gemini AI <span className="topbar-divider">|</span> 15 specialist bots</div>
        </header>

        {error && <div className="global-error">{error}<button onClick={() => setError("")}>×</button></div>}

        {!selectedBot ? (
          <div className="discovery">
            <div className="welcome-section">
              <p className="eyebrow">YOUR AI TEAM IS READY</p>
              <h1>Good to see you, {user?.name?.split(" ")[0] || "there"}.</h1>
              <p>What would you like to explore today?</p>
              <div className="search-box"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Find your perfect AI assistant..." /></div>
            </div>

            <div className="section-title"><div><h2>Meet your specialists</h2><p>15 minds. 15 unique ways to help you.</p></div><span>{filteredBots.length} ASSISTANTS</span></div>

            <div className="bot-grid">
              {filteredBots.map(bot => (
                <button key={bot._id} className="bot-card" onClick={() => startChat(bot)} disabled={busy}>
                  <div className="bot-card-top"><span className="bot-icon">{icons[bot.slug] || "🤖"}</span><span className="arrow-icon">↗</span></div>
                  <h3>{bot.name}</h3>
                  <p>{bot.description}</p>
                  <div className="bot-card-bottom"><span>AI SPECIALIST</span><span>Start chatting →</span></div>
                </button>
              ))}
            </div>
            {filteredBots.length === 0 && <p className="empty-history">No assistants match your search.</p>}
          </div>
        ) : (
          <div className="chat-layout">
            <div className="chat-heading">
              <button className="back-button" onClick={() => {setSelectedBot(null);setActiveSession(null);setMessages([]);}}>← All bots</button>
              <div className="chat-bot-info"><span className="chat-bot-icon">{icons[selectedBot.slug] || "🤖"}</span><div><h2>{selectedBot.name}</h2><p>{selectedBot.description}</p></div></div>
              <button className="new-conversation" onClick={() => startChat(selectedBot)}>＋ New chat</button>
            </div>

            <div className="messages-area">
              {messages.length === 0 && (
                <div className="chat-welcome">
                  <span>{icons[selectedBot.slug] || "🤖"}</span>
                  <h2>Hi! I'm {selectedBot.name}.</h2>
                  <p>{selectedBot.description}</p>
                  <p className="suggestion-label">START WITH A QUESTION</p>
                  <button onClick={() => setInput(`How can you help me?`)}>How can you help me? ↗</button>
                </div>
              )}
              {messages.map((message, index) => (
                <div key={index} className={`message-row ${message.role === "user" ? "user-row" : ""}`}>
                  {message.role !== "user" && <span className="message-avatar">{icons[selectedBot.slug] || "🤖"}</span>}
                  <div className={`message-bubble ${message.role === "user" ? "user-bubble" : ""}`}>
                    <small>{message.role === "user" ? "YOU" : selectedBot.name.toUpperCase()}</small>
                    <p>{message.content}</p>
                  </div>
                </div>
              ))}
              {busy && <div className="thinking"><span /> <span /> <span /> <small>{selectedBot.name} is thinking...</small></div>}
            </div>

            <form className="composer" onSubmit={sendMessage}>
              <input value={input} onChange={e => setInput(e.target.value)} placeholder={`Message ${selectedBot.name}...`} disabled={busy} />
              <button type="submit" disabled={busy || !input.trim()}>↑</button>
              <p>AI can make mistakes. Check important information.</p>
            </form>
          </div>
        )}
      </section>
    </main>
  );
}
