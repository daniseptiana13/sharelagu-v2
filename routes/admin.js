const express = require("express");
const router = express.Router();

const db = require("../db");
const { sanitizeUser } = db;
const { requireAuth } = require("../middleware/auth");
const { requireAdmin } = require("../middleware/admin");

// POST /api/admin/reports (or mounted at /api/reports) — any authenticated user can submit a report
router.post("/reports", requireAuth, (req, res) => {
    const targetType = req.body.targetType || "song";
    const targetId = req.body.targetId;
    const reason = (req.body.reason || "").trim().slice(0, 400);
    if (!targetId || !reason) {
        return res.status(400).json({ message: "Target dan alasan laporan wajib diisi." });
    }
    const report = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        reporterId: req.user.id,
        targetType,
        targetId,
        reason,
        status: "open",
        createdAt: new Date().toISOString()
    };
    db.get("reports").push(report).write();
    res.status(201).json({ message: "Laporan berhasil dikirim. Terima kasih!", report });
});

// GET /api/admin/stats
router.get("/stats", requireAuth, requireAdmin, (req, res) => {
    const songs = db.get("songs").value();
    const users = db.get("users").value();
    const playlists = db.get("playlists").value();
    const comments = db.get("comments").value();
    const reports = db.get("reports").value();
    res.json({
        totalUsers: users.length,
        totalSongs: songs.length,
        totalPlaylists: playlists.length,
        totalComments: comments.length,
        totalPlays: songs.reduce((s, x) => s + (x.plays || 0), 0),
        totalLikes: songs.reduce((s, x) => s + (x.likes || 0), 0),
        openReports: reports.filter(r => r.status === "open").length
    });
});

// GET /api/admin/reports
router.get("/reports", requireAuth, requireAdmin, (req, res) => {
    const reports = db.get("reports").value().map(r => ({
        ...r,
        reporter: sanitizeUser(db.get("users").find({ id: Number(r.reporterId) }).value())
    }));
    res.json(reports);
});

// PATCH /api/admin/reports/:id
router.patch("/reports/:id", requireAuth, requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const report = db.get("reports").find({ id }).value();
    if (!report) return res.status(404).json({ message: "Laporan tidak ditemukan." });
    const status = req.body.status === "resolved" ? "resolved" : "open";
    db.get("reports").find({ id }).assign({ status }).write();
    res.json({ message: "Status laporan diperbarui.", status });
});

// PATCH /api/admin/users/:id/verify
router.patch("/users/:id/verify", requireAuth, requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const user = db.get("users").find({ id }).value();
    if (!user) return res.status(404).json({ message: "User tidak ditemukan." });
    const verified = !user.verified;
    const role = verified && user.role === "user" ? "artist" : user.role;
    db.get("users").find({ id }).assign({ verified, role }).write();
    res.json({ message: "Status verifikasi diperbarui.", verified, role });
});

module.exports = router;
