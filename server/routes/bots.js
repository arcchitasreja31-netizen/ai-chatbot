const express = require("express");
const Bot = require("../models/Bot");

const router = express.Router();

// Get all active chatbots
router.get("/", async (req, res) => {
    try {
        const bots = await Bot.find({ active: true })
            .select("name slug description");

        res.json(bots);
    } catch (error) {
        res.status(500).json({ message: "Could not fetch chatbots." });
    }
});

module.exports = router;
