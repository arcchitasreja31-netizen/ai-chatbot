const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },

    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },

    password: {
        type: String,
        required: true
    },

    // User role
    role: {
        type: String,
        enum: ["user", "admin"],
        default: "user"
    },

    // Personalization settings
    preferences: {
        preferredLanguage: {
            type: String,
            default: "English"
        },

        responseStyle: {
            type: String,
            enum: ["Simple", "Detailed", "Professional", "Friendly"],
            default: "Simple"
        },

        interests: {
            type: [String],
            default: []
        }
    }

}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);