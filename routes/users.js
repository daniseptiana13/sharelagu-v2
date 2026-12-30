const express = require("express");
const path = require("path");
const fs = require("fs");
const router = express.Router();

let sharp = null;
try {
    sharp = require("sharp");
} catch {
    // Disimpan tanpa resize jika sharp tidak tersedia (mis. Termux android-arm64)
}

const db = require("../db");
const { sanitizeUser, sanitizeSelf, createNotification } = db;
const { requireAuth, optionalAuth } = require("../middleware/auth");
const { uploadAvatar, uploadBanner } = require("../middleware/upload");
const { enrichSong } = require("./songs");

function enrichUser(user, viewerId = null) {
    if (!user) return null;
    const songs = db.get("songs").value().filter(
        s => Number(s.uploadedBy) === Number(user.id) || Number(s.userId) === Number(user.id)
    );
    const follows = db.get("follows").value();
    const followers = follows.filter(f => Number(f.followingId) === Number(user.id)).length;
    const following = follows.filter(f => Number(f.followerId) === Number(user.id)).length;
    const totalPlays = songs.reduce((sum, s) => sum + (s.plays || 0), 0);
    const totalLikes = songs.reduce((sum, s) => sum + (s.likes || 0), 0);
    const isFollowing = viewerId
        ? follows.some(f => Number(f.followerId) === Number(viewerId) && Number(f.followingId) === Number(user.id))
        : false;

    return {
        ...sanitizeUser(user),
        followers,
        following,
        totalUploads: songs.length,
        totalPlays,
        totalLikes,
        isFollowing
    };
}

async function optimizeImage(filePath, width, height, prefix) {
    if (!sharp) {
        return `/uploads/${prefix}/${path.basename(filePath)}`;
    }
    try {
        const outName = path.basename(filePath, path.extname(filePath)) + ".webp";
        const outPath = path.join(path.dirname(filePath), outName);
        await sharp(filePath)
            .resize(width, height, { fit: "cover" })
            .webp({ quality: 84 })
            .toFile(outPath);
        if (outPath !== filePath && fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        return `/uploads/${prefix}/${outName}`;
    } catch {
        return `/uploads/${prefix}/${path.basename(filePath)}`;
    }
}

// GET /users/me/notifications
router.get("/me/notifications", requireAuth, (req, res) => {
    const items = db.get("notifications").value()
        .filter(n => Number(n.userId) === Number(req.user.id))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 40)
        .map(n => ({
            ...n,
            actor: n.actorId ? sanitizeUser(db.get("users").find({ id: Number(n.actorId) }).value()) : null
        }));
    res.json(items);
});

// POST /users/me/notifications/read
router.post("/me/notifications/read", requireAuth, (req, res) => {
    const updated = db.get("notifications").value().map(n =>
        Number(n.userId) === Number(req.user.id) ? { ...n, read: true } : n
    );
    db.set("notifications", updated).write();
    res.json({ message: "Semua notifikasi ditandai sudah dibaca." });
});

// GET /users/me/following
router.get("/me/following", requireAuth, (req, res) => {
    const follows = db.get("follows").value().filter(f => Number(f.followerId) === Number(req.user.id));
    const list = follows
        .map(f => db.get("users").find({ id: Number(f.followingId) }).value())
        .filter(Boolean)
        .map(u => enrichUser(u, req.user.id));
    res.json(list);
});

// PATCH /users/me
router.patch("/me", requireAuth, (req, res) => {
    const updates = {};
    if (typeof req.body.displayName === "string" && req.body.displayName.trim()) {
        updates.displayName = req.body.displayName.trim().slice(0, 60);
    }
    if (typeof req.body.bio === "string") {
        updates.bio = req.body.bio.trim().slice(0, 280);
    }
    if (typeof req.body.email === "string") {
        updates.email = req.body.email.trim().toLowerCase().slice(0, 120);
    }
    db.get("users").find({ id: req.user.id }).assign(updates).write();
    const updated = db.get("users").find({ id: req.user.id }).value();
    res.json({
        message: "Profil berhasil diperbarui.",
        user: sanitizeSelf(updated)
    });
});

// POST /users/me/avatar
router.post("/me/avatar", requireAuth, (req, res, next) => {
    uploadAvatar.single("avatar")(req, res, err => {
        if (err) return res.status(400).json({ message: err.message });
        next();
    });
}, async (req, res) => {
    if (!req.file) return res.status(400).json({ message: "File avatar wajib dipilih." });
    const avatarUrl = await optimizeImage(req.file.path, 400, 400, "avatar");
    db.get("users").find({ id: req.user.id }).assign({ avatar: avatarUrl }).write();
    res.json({ message: "Avatar diperbarui.", avatar: avatarUrl });
});

// POST /users/me/banner
router.post("/me/banner", requireAuth, (req, res, next) => {
    uploadBanner.single("banner")(req, res, err => {
        if (err) return res.status(400).json({ message: err.message });
        next();
    });
}, async (req, res) => {
    if (!req.file) return res.status(400).json({ message: "File banner wajib dipilih." });
    const bannerUrl = await optimizeImage(req.file.path, 1400, 420, "banner");
    db.get("users").find({ id: req.user.id }).assign({ banner: bannerUrl }).write();
    res.json({ message: "Banner diperbarui.", banner: bannerUrl });
});

// GET /users
router.get("/", optionalAuth, (req, res) => {
    const viewerId = req.user?.id || null;
    const users = db.get("users").value()
        .map(u => enrichUser(u, viewerId))
        .sort((a, b) => b.followers - a.followers || b.totalPlays - a.totalPlays);
    res.json(users);
});

// GET /users/:username
router.get("/:username", optionalAuth, (req, res) => {
    const username = req.params.username.toLowerCase();
    const user = db.get("users").find(u => (u.username || "").toLowerCase() === username).value();
    if (!user) {
        return res.status(404).json({ message: "User tidak ditemukan." });
    }
    res.json(enrichUser(user, req.user?.id || null));
});

// GET /users/:username/uploads
router.get("/:username/uploads", optionalAuth, (req, res) => {
    const username = req.params.username.toLowerCase();
    const user = db.get("users").find(u => (u.username || "").toLowerCase() === username).value();
    if (!user) {
        return res.status(404).json({ message: "User tidak ditemukan." });
    }
    const viewerId = req.user?.id || null;
    const songs = db.get("songs").value()
        .filter(s => Number(s.uploadedBy) === Number(user.id) || Number(s.userId) === Number(user.id))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .map(s => enrichSong(s, viewerId));
    res.json(songs);
});

// GET /users/:username/playlists
router.get("/:username/playlists", optionalAuth, (req, res) => {
    const username = req.params.username.toLowerCase();
    const user = db.get("users").find(u => (u.username || "").toLowerCase() === username).value();
    if (!user) {
        return res.status(404).json({ message: "User tidak ditemukan." });
    }
    const isSelf = req.user && Number(req.user.id) === Number(user.id);
    const playlists = db.get("playlists").value()
        .filter(p => Number(p.userId) === Number(user.id) && (isSelf || p.isPublic !== false))
        .map(p => {
            const firstSong = (p.songIds || []).map(sid => db.get("songs").find({ id: Number(sid) }).value()).find(Boolean);
            return {
                ...p,
                cover: p.coverUrl || firstSong?.coverUrl || "/uploads/covers/default.png",
                totalSongs: (p.songIds || []).length,
                owner: sanitizeUser(user)
            };
        });
    res.json(playlists);
});

// POST /users/:username/follow (toggle)
router.post("/:username/follow", requireAuth, (req, res) => {
    const username = req.params.username.toLowerCase();
    const target = db.get("users").find(u => (u.username || "").toLowerCase() === username).value();
    if (!target) {
        return res.status(404).json({ message: "User tidak ditemukan." });
    }
    if (Number(target.id) === Number(req.user.id)) {
        return res.status(400).json({ message: "Tidak dapat mengikuti akun sendiri." });
    }

    const existing = db.get("follows")
        .find(f => Number(f.followerId) === Number(req.user.id) && Number(f.followingId) === Number(target.id))
        .value();

    let isFollowing = false;
    if (existing) {
        db.get("follows")
            .remove(f => Number(f.followerId) === Number(req.user.id) && Number(f.followingId) === Number(target.id))
            .write();
        isFollowing = false;
    } else {
        db.get("follows").push({
            id: Date.now() + Math.floor(Math.random() * 1000),
            followerId: req.user.id,
            followingId: target.id,
            createdAt: new Date().toISOString()
        }).write();
        isFollowing = true;

        createNotification({
            userId: target.id,
            actorId: req.user.id,
            type: "follow",
            message: `${req.user.displayName} mulai mengikuti kamu`,
            targetType: "user",
            targetId: req.user.username
        });
    }

    const followers = db.get("follows").value().filter(f => Number(f.followingId) === Number(target.id)).length;
    db.get("users").find({ id: target.id }).assign({ followers }).write();

    const myFollowing = db.get("follows").value().filter(f => Number(f.followerId) === Number(req.user.id)).length;
    db.get("users").find({ id: req.user.id }).assign({ following: myFollowing }).write();

    res.json({
        message: isFollowing ? `Mengikuti ${target.displayName}` : `Berhenti mengikuti ${target.displayName}`,
        isFollowing,
        followers
    });
});

module.exports = router;