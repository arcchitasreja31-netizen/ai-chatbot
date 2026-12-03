const express = require("express");
const User = require("../models/User");
const Session = require("../models/Session");
const Message = require("../models/Message");
const Bot = require("../models/Bot");

const protect = require("../middleware/auth");
const adminOnly = require("../middleware/admin");

const router = express.Router();

// Protect all admin routes
router.use(protect, adminOnly);

// Get dashboard analytics
router.get("/stats", async (req, res) => {
    try {
        const [
            totalUsers,
            totalSessions,
            totalMessages,
            activeBots,
            recentUsers,
            recentSessions,
            botUsage
        ] = await Promise.all([
            User.countDocuments(),
            Session.countDocuments(),
            Message.countDocuments(),
            Bot.countDocuments({ active: true }),

            User.find()
                .select("name email role createdAt")
                .sort({ createdAt: -1 })
                .limit(5),

            Session.find()
                .populate("userId", "name email")
                .populate("botId", "name slug")
                .sort({ createdAt: -1 })
                .limit(5),

            Session.aggregate([
                {
                    $group: {
                        _id: "$botId",
                        totalChats: { $sum: 1 }
                    }
                },
                {
                    $sort: { totalChats: -1 }
                },
                {
                    $limit: 5
                }
            ])
        ]);

        const botIds = botUsage.map(item => item._id);

        const bots = await Bot.find({
            _id: { $in: botIds }
        }).select("name slug");

        const mostUsedBots = botUsage.map(item => {
            const bot = bots.find(
                b => b._id.toString() === item._id.toString()
            );

            return {
                name: bot ? bot.name : "Unknown Bot",
                slug: bot ? bot.slug : null,
                totalChats: item.totalChats
            };
        });

        res.json({
            success: true,
            analytics: {
                totalUsers,
                totalSessions,
                totalMessages,
                activeBots
            },
            recentUsers,
            recentSessions,
            mostUsedBots
        });

    } catch (error) {
        console.error("Admin analytics error:", error.message);

        res.status(500).json({
            message: "Failed to fetch admin analytics."
        });
    }
});

module.exports = router;
