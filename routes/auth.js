const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();

const db = require("../db");
const { sanitizeSelf } = db;
const { requireAuth, getSessionUser } = require("../middleware/auth");

function buildUserStats(userId) {
    const songs = db.get("songs").value().filter(
        s => Number(s.uploadedBy) === Number(userId) || Number(s.userId) === Number(userId)
    );
    const totalPlays = songs.reduce((sum, s) => sum + (s.plays || 0), 0);
    const totalLikes = songs.reduce((sum, s) => sum + (s.likes || 0), 0);
    const followers = db.get("follows").value().filter(f => Number(f.followingId) === Number(userId)).length;
    const following = db.get("follows").value().filter(f => Number(f.followerId) === Number(userId)).length;
    const unreadNotifications = db.get("notifications").value().filter(
        n => Number(n.userId) === Number(userId) && !n.read
    ).length;

    return {
        uploads: songs.length,
        totalPlays,
        totalLikes,
        followers,
        following,
        unreadNotifications
    };
}

// POST /api/auth/register
router.post("/register", async (req, res) => {
    try {
        const rawUsername = (req.body.username || "").trim().toLowerCase();
        const displayName = (req.body.displayName || req.body.name || "").trim();
        const email = (req.body.email || "").trim().toLowerCase();
        const password = req.body.password || "";
        const role = req.body.role === "artist" ? "artist" : "user";

        if (!rawUsername || !/^[a-z0-9_.-]{3,24}$/.test(rawUsername)) {
            return res.status(400).json({
                message: "Username harus 3–24 karakter (huruf kecil, angka, titik, garis bawah, atau tanda hubung)."
            });
        }
        if (!password || password.length < 6) {
            return res.status(400).json({
                message: "Password minimal 6 karakter."
            });
        }

        const existingUser = db.get("users").find(u => u.username.toLowerCase() === rawUsername).value();
        if (existingUser) {
            return res.status(409).json({
                message: "Username sudah dipakai, silakan pilih yang lain."
            });
        }

        if (email) {
            const existingEmail = db.get("users").find(u => (u.email || "").toLowerCase() === email).value();
            if (existingEmail) {
                return res.status(409).json({
                    message: "Email sudah terdaftar."
                });
            }
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const maxId = db.get("users").value().reduce((m, u) => Math.max(m, Number(u.id) || 0), 0);
        const newUser = {
            id: maxId + 1,
            username: rawUsername,
            displayName: displayName || rawUsername,
            email,
            password: hashedPassword,
            avatar: "/uploads/avatar/default.png",
            banner: "/uploads/banner/default.jpg",
            bio: (req.body.bio || "").trim().slice(0, 280),
            verified: false,
            role,
            followers: 0,
            following: 0,
            joinedAt: new Date().toISOString()
        };

        db.get("users").push(newUser).write();
        req.session.userId = newUser.id;

        res.status(201).json({
            message: "Akun berhasil dibuat!",
            user: {
                ...sanitizeSelf(newUser),
                stats: buildUserStats(newUser.id)
            }
        });
    } catch (err) {
        console.error("Register error:", err);
        res.status(500).json({ message: "Gagal mendaftarkan akun." });
    }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
    try {
        const identifier = (req.body.username || req.body.email || req.body.identifier || "").trim().toLowerCase();
        const password = req.body.password || "";

        if (!identifier || !password) {
            return res.status(400).json({
                message: "Username/email dan password wajib diisi."
            });
        }

        const user = db.get("users").find(u =>
            (u.username || "").toLowerCase() === identifier ||
            ((u.email || "").toLowerCase() && (u.email || "").toLowerCase() === identifier)
        ).value();

        if (!user || !user.password) {
            return res.status(401).json({
                message: "Username atau password tidak sesuai."
            });
        }

        const valid = await bcrypt.compare(password, user.password);
        if (!valid) {
            return res.status(401).json({
                message: "Username atau password tidak sesuai."
            });
        }

        req.session.userId = user.id;

        res.json({
            message: "Berhasil masuk!",
            user: {
                ...sanitizeSelf(user),
                stats: buildUserStats(user.id)
            }
        });
    } catch (err) {
        console.error("Login error:", err);
        res.status(500).json({ message: "Gagal masuk ke akun." });
    }
});

// POST /api/auth/logout
router.post("/logout", (req, res) => {
    req.session.destroy(err => {
        if (err) {
            return res.status(500).json({ message: "Gagal keluar dari sesi." });
        }
        res.clearCookie("sharelagu.sid");
        res.json({ message: "Berhasil keluar." });
    });
});

// GET /api/auth/me
router.get("/me", (req, res) => {
    const user = getSessionUser(req);
    if (!user) {
        return res.json({ user: null });
    }
    res.json({
        user: {
            ...sanitizeSelf(user),
            stats: buildUserStats(user.id)
        }
    });
});

// POST /api/auth/change-password
router.post("/change-password", requireAuth, async (req, res) => {
    try {
        const currentPassword = req.body.currentPassword || "";
        const newPassword = req.body.newPassword || "";

        if (!newPassword || newPassword.length < 6) {
            return res.status(400).json({ message: "Password baru minimal 6 karakter." });
        }
        const ok = await bcrypt.compare(currentPassword, req.user.password || "");
        if (!ok) {
            return res.status(400).json({ message: "Password lama tidak sesuai." });
        }
        const hashed = await bcrypt.hash(newPassword, 10);
        db.get("users").find({ id: req.user.id }).assign({ password: hashed }).write();
        res.json({ message: "Password berhasil diperbarui." });
    } catch (err) {
        console.error("Change password error:", err);
        res.status(500).json({ message: "Gagal mengganti password." });
    }
});

module.exports = router;
