const mongoose = require("mongoose");

const uploadedDocumentSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },
    sessionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Session",
        required: true,
        index: true
    },
    fileName: {
        type: String,
        required: true
    },
    extractedText: {
        type: String,
        required: true
    }
}, {
    timestamps: true
});

module.exports = mongoose.model(
    "UploadedDocument",
    uploadedDocumentSchema
);
