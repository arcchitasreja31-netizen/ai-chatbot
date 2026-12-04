const express = require("express");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const protect = require("../middleware/auth");

const Session = require("../models/Session");
const UploadedDocument = require("../models/UploadedDocument");

const router = express.Router();

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1
    },
    fileFilter: (req, file, callback) => {
        if (
            file.mimetype !== "application/pdf" ||
            !file.originalname.toLowerCase().endsWith(".pdf")
        ) {
            return callback(
                new Error("Only PDF files are allowed.")
            );
        }

        callback(null, true);
    }
});

router.post(
    "/:sessionId",
    protect,
    (req, res, next) => {
        upload.single("pdf")(req, res, (error) => {
            if (error) {
                return res.status(400).json({
                    message: error.message || "PDF upload failed."
                });
            }

            next();
        });
    },
    async (req, res) => {
        try {
            const { sessionId } = req.params;

            if (!Session.db.base.Types.ObjectId.isValid(sessionId)) {
                return res.status(400).json({
                    message: "Invalid conversation ID."
                });
            }

            if (!req.file) {
                return res.status(400).json({
                    message: "Please select a PDF file."
                });
            }

            // Verify that the PDF really has a PDF signature.
            if (req.file.buffer.subarray(0, 5).toString() !== "%PDF-") {
                return res.status(400).json({
                    message: "The uploaded file is not a valid PDF."
                });
            }

            // Verify conversation ownership.
            const session = await Session.findOne({
                _id: sessionId,
                userId: req.userId
            }).select("_id");

            if (!session) {
                return res.status(404).json({
                    message: "Conversation not found."
                });
            }

            // Extract PDF text.
            const pdfData = await pdfParse(req.file.buffer);

            const extractedText = pdfData.text
                .replace(/\s+/g, " ")
                .trim();

            if (!extractedText) {
                return res.status(400).json({
                    message: "This PDF contains no extractable text. Scanned PDFs are not supported yet."
                });
            }

            if (extractedText.length > 100000) {
                return res.status(400).json({
                    message: "This PDF contains too much text. Please upload a smaller document."
                });
            }

            // Save extracted document text.
            const document = await UploadedDocument.create({
                userId: req.userId,
                sessionId: session._id,
                fileName: req.file.originalname,
                extractedText
            });

            res.status(201).json({
                success: true,
                message: "PDF uploaded and processed successfully.",
                document: {
                    id: document._id,
                    fileName: document.fileName,
                    pages: pdfData.numpages,
                    characters: extractedText.length
                }
            });

        } catch (error) {
            console.error("PDF upload failed:", error.message);

            res.status(500).json({
                message: "Could not process this PDF. Please try another file."
            });
        }
    }
);

module.exports = router;
