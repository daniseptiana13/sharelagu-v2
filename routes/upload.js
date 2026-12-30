const express = require("express");
const router = express.Router();
const { requireAuth } = require("../middleware/auth");
const { uploadSongMedia } = require("../middleware/upload");

// Modular helper endpoint providing supported formats & limits for the Upload Studio UI
router.get("/config", (req, res) => {
    res.json({
        maxAudioSizeMB: 50,
        maxImageSizeMB: 6,
        acceptedAudio: [".mp3", ".wav", ".m4a", ".ogg", ".flac", ".aac", ".webm"],
        acceptedImages: [".jpg", ".jpeg", ".png", ".webp"],
        genres: [
            "Pop",
            "Indie",
            "Indie Pop",
            "Rock",
            "Pop Jawa",
            "Dangdut",
            "Hip-Hop",
            "Lo-Fi",
            "Akustik",
            "Electronic",
            "R&B",
            "Jazz",
            "Ambient"
        ]
    });
});

// Forward /api/upload/song check endpoint (uses /songs/upload handler in app)
router.post("/validate", requireAuth, (req, res, next) => {
    uploadSongMedia.fields([
        { name: "song", maxCount: 1 },
        { name: "cover", maxCount: 1 }
    ])(req, res, err => {
        if (err) return res.status(400).json({ ok: false, message: err.message });
        next();
    });
}, (req, res) => {
    res.json({ ok: true });
});

module.exports = router;
