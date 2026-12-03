const express = require("express");
const protect = require("../middleware/auth");
const User = require("../models/User");

const router = express.Router();

// Get user preferences
router.get("/", protect, async (req, res) => {
    try {
        const user = await User.findById(req.userId)
            .select("preferences");

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        res.json(user.preferences);

    } catch (error) {
        console.error("Preferences error:", error.message);

        res.status(500).json({
            message: "Could not load preferences."
        });
    }
});

// Update user preferences
router.put("/", protect, async (req, res) => {
    try {
        const {
            preferredLanguage,
            responseStyle,
            interests
        } = req.body;

        const allowedStyles = [
            "Simple",
            "Detailed",
            "Professional",
            "Friendly"
        ];

        if (
            preferredLanguage !== undefined &&
            (typeof preferredLanguage !== "string" ||
                preferredLanguage.trim().length === 0 ||
                preferredLanguage.length > 50)
        ) {
            return res.status(400).json({
                message: "Invalid preferred language."
            });
        }

        if (
            responseStyle !== undefined &&
            !allowedStyles.includes(responseStyle)
        ) {
            return res.status(400).json({
                message: "Invalid response style."
            });
        }

        if (
            interests !== undefined &&
            (!Array.isArray(interests) ||
                interests.length > 20 ||
                !interests.every(
                    item => typeof item === "string" && item.length <= 50
                ))
        ) {
            return res.status(400).json({
                message: "Invalid interests."
            });
        }

        const updates = {};

        if (preferredLanguage !== undefined) {
            updates["preferences.preferredLanguage"] =
                preferredLanguage.trim();
        }

        if (responseStyle !== undefined) {
            updates["preferences.responseStyle"] = responseStyle;
        }

        if (interests !== undefined) {
            updates["preferences.interests"] = interests.map(
                item => item.trim()
            );
        }

        const user = await User.findByIdAndUpdate(
            req.userId,
            { $set: updates },
            { new: true, runValidators: true }
        ).select("preferences");

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        res.json({
            message: "Preferences updated successfully!",
            preferences: user.preferences
        });

    } catch (error) {
        console.error("Preference update error:", error.message);

        res.status(500).json({
            message: "Could not update preferences."
        });
    }
});

module.exports = router;