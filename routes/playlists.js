const express = require("express");
const router = express.Router();

const db = require("../db");
const { sanitizeUser } = db;
const { requireAuth, optionalAuth } = require("../middleware/auth");
const { isOwnerOrAdmin } = require("../middleware/creator");
const { uploadPlaylistCover } = require("../middleware/upload");
const { enrichSong } = require("./songs");

function formatPlaylist(p, viewerId = null, includeSongs = false) {
    const owner = db.get("users").find({ id: Number(p.userId) }).value();
    const songObjs = (p.songIds || [])
        .map(id => db.get("songs").find({ id: Number(id) }).value())
        .filter(Boolean);
    const cover = p.coverUrl || songObjs[0]?.coverUrl || "/uploads/covers/default.png";
    const result = {
        ...p,
        coverUrl: cover,
        totalSongs: songObjs.length,
        owner: sanitizeUser(owner)
    };
    if (includeSongs) {
        result.songs = songObjs.map(s => enrichSong(s, viewerId));
    }
    return result;
}

// GET /playlists (public playlists)
router.get("/", optionalAuth, (req, res) => {
    const viewerId = req.user?.id || null;
    const list = db.get("playlists").value()
        .filter(p => p.isPublic !== false || (viewerId && Number(p.userId) === Number(viewerId)))
        .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
        .map(p => formatPlaylist(p, viewerId, false));
    res.json(list);
});

// GET /playlists/mine
router.get("/mine", requireAuth, (req, res) => {
    const list = db.get("playlists").value()
        .filter(p => Number(p.userId) === Number(req.user.id))
        .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
        .map(p => formatPlaylist(p, req.user.id, false));
    res.json(list);
});

// POST /playlists
router.post("/", requireAuth, (req, res, next) => {
    uploadPlaylistCover.single("cover")(req, res, err => {
        if (err) return res.status(400).json({ message: err.message });
        next();
    });
}, (req, res) => {
    const name = (req.body.name || "").trim().slice(0, 80);
    if (!name) {
        return res.status(400).json({ message: "Nama playlist wajib diisi." });
    }
    const now = new Date().toISOString();
    const playlist = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        userId: req.user.id,
        name,
        description: (req.body.description || "").trim().slice(0, 300),
        isPublic: req.body.isPublic === "false" || req.body.isPublic === false ? false : true,
        coverUrl: req.file ? `/uploads/playlists/${req.file.filename}` : null,
        songIds: Array.isArray(req.body.songIds) ? req.body.songIds.map(Number).filter(Boolean) : [],
        createdAt: now,
        updatedAt: now
    };
    db.get("playlists").push(playlist).write();
    res.status(201).json(formatPlaylist(playlist, req.user.id, true));
});

// GET /playlists/:id
router.get("/:id", optionalAuth, (req, res) => {
    const rawId = req.params.id;
    // Support virtual genre playlists: genre-pop
    if (String(rawId).startsWith("genre-")) {
        const genreQuery = decodeURIComponent(String(rawId).slice(6)).toLowerCase();
        const songs = db.get("songs").value()
            .filter(s => (s.genre || "Lainnya").trim().toLowerCase() === genreQuery)
            .map(s => enrichSong(s, req.user?.id || null));
        if (!songs.length) return res.status(404).json({ message: "Playlist genre tidak ditemukan." });
        const genreName = songs[0].genre || "Lainnya";
        return res.json({
            id: rawId,
            virtual: true,
            name: `Mix ${genreName}`,
            description: `Kumpulan lagu ${genreName} pilihan komunitas ShareLagu.`,
            coverUrl: songs[0].coverUrl || "/uploads/covers/default.png",
            isPublic: true,
            owner: { displayName: "ShareLagu Curated", username: "sharelagu" },
            totalSongs: songs.length,
            songs
        });
    }

    const id = Number(rawId);
    const playlist = db.get("playlists").find({ id }).value();
    if (!playlist) {
        return res.status(404).json({ message: "Playlist tidak ditemukan." });
    }
    if (playlist.isPublic === false && !isOwnerOrAdmin(req.user, playlist.userId)) {
        return res.status(403).json({ message: "Playlist ini bersifat privat." });
    }
    res.json(formatPlaylist(playlist, req.user?.id || null, true));
});

// PATCH /playlists/:id
router.patch("/:id", requireAuth, (req, res, next) => {
    uploadPlaylistCover.single("cover")(req, res, err => {
        if (err) return res.status(400).json({ message: err.message });
        next();
    });
}, (req, res) => {
    const id = Number(req.params.id);
    const playlist = db.get("playlists").find({ id }).value();
    if (!playlist) return res.status(404).json({ message: "Playlist tidak ditemukan." });
    if (!isOwnerOrAdmin(req.user, playlist.userId)) {
        return res.status(403).json({ message: "Kamu tidak memiliki izin mengedit playlist ini." });
    }
    const updates = { updatedAt: new Date().toISOString() };
    if (typeof req.body.name === "string" && req.body.name.trim()) updates.name = req.body.name.trim().slice(0, 80);
    if (typeof req.body.description === "string") updates.description = req.body.description.trim().slice(0, 300);
    if (req.body.isPublic !== undefined) updates.isPublic = !(req.body.isPublic === "false" || req.body.isPublic === false);
    if (req.file) updates.coverUrl = `/uploads/playlists/${req.file.filename}`;

    db.get("playlists").find({ id }).assign(updates).write();
    const updated = db.get("playlists").find({ id }).value();
    res.json(formatPlaylist(updated, req.user.id, true));
});

// DELETE /playlists/:id
router.delete("/:id", requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const playlist = db.get("playlists").find({ id }).value();
    if (!playlist) return res.status(404).json({ message: "Playlist tidak ditemukan." });
    if (!isOwnerOrAdmin(req.user, playlist.userId)) {
        return res.status(403).json({ message: "Kamu tidak memiliki izin menghapus playlist ini." });
    }
    db.get("playlists").remove({ id }).write();
    res.json({ message: "Playlist berhasil dihapus." });
});

// POST /playlists/:id/songs
router.post("/:id/songs", requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const songId = Number(req.body.songId);
    const playlist = db.get("playlists").find({ id }).value();
    if (!playlist) return res.status(404).json({ message: "Playlist tidak ditemukan." });
    if (!isOwnerOrAdmin(req.user, playlist.userId)) {
        return res.status(403).json({ message: "Kamu tidak bisa mengubah playlist orang lain." });
    }
    const song = db.get("songs").find({ id: songId }).value();
    if (!song) return res.status(404).json({ message: "Lagu tidak ditemukan." });

    const ids = (playlist.songIds || []).map(Number);
    if (!ids.includes(songId)) {
        ids.push(songId);
        db.get("playlists").find({ id }).assign({ songIds: ids, updatedAt: new Date().toISOString() }).write();
    }
    const updated = db.get("playlists").find({ id }).value();
    res.json({ message: `Ditambahkan ke "${playlist.name}"`, playlist: formatPlaylist(updated, req.user.id, true) });
});

// DELETE /playlists/:id/songs/:songId
router.delete("/:id/songs/:songId", requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const songId = Number(req.params.songId);
    const playlist = db.get("playlists").find({ id }).value();
    if (!playlist) return res.status(404).json({ message: "Playlist tidak ditemukan." });
    if (!isOwnerOrAdmin(req.user, playlist.userId)) {
        return res.status(403).json({ message: "Kamu tidak bisa mengubah playlist orang lain." });
    }
    const ids = (playlist.songIds || []).map(Number).filter(s => s !== songId);
    db.get("playlists").find({ id }).assign({ songIds: ids, updatedAt: new Date().toISOString() }).write();
    res.json({ message: "Lagu dihapus dari playlist.", songIds: ids });
});

module.exports = router;
