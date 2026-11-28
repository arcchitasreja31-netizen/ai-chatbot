const express = require("express");
const mongoose = require("mongoose");
const protect = require("../middleware/auth");
const Bot = require("../models/Bot");
const Session = require("../models/Session");
const Message = require("../models/Message");

const router = express.Router();

router.use(protect);

// Create a new conversation
router.post("/", async (req, res) => {
    try {
        const { botId } = req.body;

        if (!mongoose.isValidObjectId(botId)) {
            return res.status(400).json({ message: "Invalid bot ID." });
        }

        const bot = await Bot.findOne({ _id: botId, active: true });

        if (!bot) {
            return res.status(404).json({ message: "Chatbot not found." });
        }

        const session = await Session.create({
            userId: req.userId,
            botId: bot._id,
            title: "New Chat"
        });

        res.status(201).json(session);
    } catch (error) {
        res.status(500).json({ message: "Could not create conversation." });
    }
});

// Get all conversations of logged-in user
router.get("/", async (req, res) => {
    try {
        const sessions = await Session.find({ userId: req.userId })
            .populate("botId", "name slug")
            .sort({ updatedAt: -1 });

        res.json(sessions);
    } catch (error) {
        res.status(500).json({ message: "Could not fetch conversations." });
    }
});

// Get messages from a conversation
router.get("/:id/messages", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid conversation ID." });
        }

        const session = await Session.findOne({
            _id: req.params.id,
            userId: req.userId
        });

        if (!session) {
            return res.status(404).json({ message: "Conversation not found." });
        }

        const messages = await Message.find({ sessionId: session._id })
            .sort({ createdAt: 1 });

        res.json(messages);
    } catch (error) {
        res.status(500).json({ message: "Could not fetch messages." });
    }
});

// Save a user message
router.post("/:id/messages", async (req, res) => {
    try {
        const { content } = req.body;

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid conversation ID." });
        }

        if (typeof content !== "string" || !content.trim()) {
            return res.status(400).json({ message: "Message cannot be empty." });
        }

        const session = await Session.findOne({
            _id: req.params.id,
            userId: req.userId
        });

        if (!session) {
            return res.status(404).json({ message: "Conversation not found." });
        }

        const message = await Message.create({
            sessionId: session._id,
            role: "user",
            content: content.trim()
        });

        if (session.title === "New Chat") {
            session.title = content.trim().slice(0, 50);
        }

        session.updatedAt = new Date();
        await session.save();

        res.status(201).json(message);
    } catch (error) {
        res.status(500).json({ message: "Could not save message." });
    }
});

// Delete a conversation and its messages
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid conversation ID." });
        }

        const session = await Session.findOneAndDelete({
            _id: req.params.id,
            userId: req.userId
        });

        if (!session) {
            return res.status(404).json({ message: "Conversation not found." });
        }

        await Message.deleteMany({ sessionId: session._id });

        res.json({ message: "Conversation deleted successfully." });
    } catch (error) {
        res.status(500).json({ message: "Could not delete conversation." });
    }
});

module.exports = router;
