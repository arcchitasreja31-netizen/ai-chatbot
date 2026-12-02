const express = require("express");
const mongoose = require("mongoose");
const protect = require("../middleware/auth");
const Session = require("../models/Session");
const Message = require("../models/Message");

const router = express.Router();

router.post("/:id", protect, async (req, res) => {
    try {
        const { content } = req.body;

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid conversation ID."
            });
        }

        if (
            typeof content !== "string" ||
            !content.trim() ||
            content.length > 12000
        ) {
            return res.status(400).json({
                message: "Enter a message under 12,000 characters."
            });
        }

        const session = await Session.findOne({
            _id: req.params.id,
            userId: req.userId
        }).populate("botId");

        if (!session || !session.botId || !session.botId.active) {
            return res.status(404).json({
                message: "Conversation or chatbot not found."
            });
        }

        const history = await Message.find({
            sessionId: session._id
        })
            .sort({ createdAt: 1 })
            .limit(30);

        const contents = history.map(message => ({
            role: message.role === "assistant" ? "model" : "user",
            parts: [{ text: message.content }]
        }));

        contents.push({
            role: "user",
            parts: [{ text: content.trim() }]
        });

        const { GoogleGenAI } = await import("@google/genai");

        const ai = new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY
        });

        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents,
            config: {
                systemInstruction: session.botId.systemPrompt
            }
        });

        const answer = response.text?.trim();

        if (!answer) {
            return res.status(502).json({
                message: "AI returned an empty response."
            });
        }

        // Save both messages in MongoDB
        const savedMessages = await Message.create([
            {
                sessionId: session._id,
                role: "user",
                content: content.trim()
            },
            {
                sessionId: session._id,
                role: "assistant",
                content: answer
            }
        ]);

        // Broadcast messages to everyone in this chat session
        const io = req.app.get("io");

        if (io) {
          const senderSocketId = req.body.socketId;

io.to(`session:${session._id}`)
    .except(
        typeof senderSocketId === "string" ? senderSocketId : ""
    )
    .emit("new-message", {
        sessionId: session._id.toString(),
        messages: savedMessages
    });        }

        // Update conversation title
        if (session.title === "New Chat") {
            session.title = content.trim().slice(0, 50);
        }

        session.updatedAt = new Date();

        await session.save();

       res.json({
    reply: answer,
    messages: savedMessages
});
    } catch (error) {
        console.error("AI request failed:", error.message);

        res.status(500).json({
            message: "AI response failed. Check server terminal."
        });
    }
});

module.exports = router;