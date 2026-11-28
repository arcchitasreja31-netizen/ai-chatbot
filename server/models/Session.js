const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    botId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Bot",
        required: true
    },
    title: { type: String, default: "New Chat" }
}, { timestamps: true });

module.exports = mongoose.model("Session", sessionSchema);
