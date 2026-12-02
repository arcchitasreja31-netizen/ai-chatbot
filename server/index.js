
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const http = require("http");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

const Session = require("./models/Session");

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;

const io = new Server(server, {
    cors: {
        origin: "http://localhost:3000",
        methods: ["GET", "POST"]
    }
});

app.set("io", io);

app.use(cors({ origin: "http://localhost:3000" }));
app.use(express.json());

// Backend health check
app.get("/", (req, res) => {
    res.send("AI Chat Bot Backend is running!");
});

// API routes
app.use("/api/auth", require("./routes/auth"));
app.use("/api/bots", require("./routes/bots"));
app.use("/api/chats", require("./routes/chats"));
app.use("/api/ai", require("./routes/ai"));

// Socket.IO authentication
io.use((socket, next) => {
    const token = socket.handshake.auth?.token;

    if (!token) {
        return next(new Error("Authentication required."));
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.userId = decoded.userId;
        next();
    } catch (error) {
        next(new Error("Invalid or expired token."));
    }
});

// Socket.IO connections
io.on("connection", (socket) => {
    console.log("Authenticated user connected:", socket.userId);

    // Join an authenticated user's own chat session
    socket.on("join-session", async (sessionId) => {
        try {
            if (typeof sessionId !== "string") return;

            const session = await Session.findOne({
                _id: sessionId,
                userId: socket.userId
            }).select("_id");

            if (!session) {
                socket.emit("session-error", "Unauthorized chat session.");
                return;
            }

            socket.join(`session:${sessionId}`);

            console.log("User joined session:", sessionId);

            socket.emit("session-joined", sessionId);

        } catch (error) {
            console.error("Session join failed:", error.message);
            socket.emit("session-error", "Could not join chat session.");
        }
    });

    socket.on("disconnect", () => {
        console.log("User disconnected:", socket.userId);
    });
});

// MongoDB connection and server startup
mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log("MongoDB connected successfully!");

        server.listen(PORT, () => {
            console.log(`Server running at http://localhost:${PORT}`);
        });
    })
    .catch((error) => {
        console.error("MongoDB connection failed:", error.message);
    });
