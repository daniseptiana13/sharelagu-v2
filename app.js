const express = require("express");
const cors = require("cors");
const path = require("path");
const cookieParser = require("cookie-parser");
const session = require("express-session");

// Ensure DB initializes defaults & upload folders
require("./db");

const app = express();

/* =====================================
   MIDDLEWARE
===================================== */
app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

app.use(
    session({
        name: "sharelagu.sid",
        secret: process.env.SESSION_SECRET || "sharelagu-v2-dev-secret-change-in-production",
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        }
    })
);

/* =====================================
   STATIC FILES
===================================== */
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use(express.static(path.join(__dirname, "public")));

/* =====================================
   ROUTES
===================================== */
const authRoutes = require("./routes/auth");
const songsRoutes = require("./routes/songs");
const usersRoutes = require("./routes/users");
const playlistsRoutes = require("./routes/playlists");
const uploadRoutes = require("./routes/upload");
const adminRoutes = require("./routes/admin");

app.use("/api/auth", authRoutes);
app.use("/auth", authRoutes);

app.use("/songs", songsRoutes);
app.use("/api/songs", songsRoutes);

app.use("/users", usersRoutes);
app.use("/api/users", usersRoutes);

app.use("/playlists", playlistsRoutes);
app.use("/api/playlists", playlistsRoutes);

app.use("/api/upload", uploadRoutes);
app.use("/api/admin", adminRoutes);

/* =====================================
   API INFO
===================================== */
app.get("/api", (req, res) => {
    res.json({
        app: "ShareLagu",
        version: "2.0.0",
        status: "online",
        features: [
            "auth",
            "upload",
            "range-streaming",
            "social-feed",
            "comments",
            "likes",
            "follows",
            "playlists",
            "notifications",
            "search"
        ]
    });
});

/* =====================================
   ERROR HANDLER FOR API
===================================== */
app.use((err, req, res, next) => {
    console.error("Server error:", err);
    if (res.headersSent) return next(err);
    res.status(err.status || 500).json({
        message: err.message || "Terjadi kesalahan pada server."
    });
});

/* =====================================
   SPA FALLBACK (Express 5 safe)
===================================== */
app.use((req, res) => {
    if (req.path.startsWith("/api/")) {
        return res.status(404).json({ message: "Endpoint API tidak ditemukan." });
    }
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

/* =====================================
   START SERVER
===================================== */
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log("=================================");
    console.log("🎵 ShareLagu v2 Server");
    console.log("=================================");
    console.log(`🚀 Server : http://localhost:${PORT}`);
    console.log(`📁 Public : ${path.join(__dirname, "public")}`);
    console.log(`🎵 Upload : ${path.join(__dirname, "uploads")}`);
    console.log("=================================");
});