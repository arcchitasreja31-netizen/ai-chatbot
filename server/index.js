require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit").rateLimit;
const http = require("http");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

const Session = require("./models/Session");

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;

// Security headers
app.use(helmet());

// CORS
const allowedOrigins = [
    "http://localhost:3000",
    ...(process.env.CLIENT_URL || "").split(",").map(origin => origin.trim()).filter(Boolean)
];

const corsOptions = {
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error("Not allowed by CORS"));
        }
    },
    methods: ["GET", "POST", "PUT", "DELETE"]
};

app.use(cors(corsOptions));

// JSON body limit
app.use(express.json({ limit: "1mb" }));

// General API rate limiter
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many requests. Please try again later."
    }
});

// Authentication rate limiter
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many login or registration attempts. Please try again later."
    }
});

// Health check
app.get("/", (req, res) => {
    res.send("AI Chat Bot Backend is running!");
});

// Apply API rate limiting
app.use("/api", apiLimiter);

// API routes
app.use("/api/auth", authLimiter, require("./routes/auth"));
app.use("/api/bots", require("./routes/bots"));
app.use("/api/chats", require("./routes/chats"));
app.use("/api/ai", require("./routes/ai"));
app.use("/api/documents", require("./routes/documents"));
app.use("/api/preferences", require("./routes/preferences"));
app.use("/api/admin", require("./routes/admin"));

// Socket.IO
const io = new Server(server, {
    cors: corsOptions
});

app.set("io", io);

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

    socket.on("join-session", async (sessionId) => {
        try {
            if (typeof sessionId !== "string") {
                return;
            }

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

            socket.emit(
                "session-error",
                "Could not join chat session."
            );
        }
    });

    socket.on("disconnect", () => {
        console.log("User disconnected:", socket.userId);
    });
});

// MongoDB connection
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

