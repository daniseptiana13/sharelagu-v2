const express = require("express");
const path = require("path");
const fs = require("fs");
const router = express.Router();

let sharp = null;
try {
    sharp = require("sharp");
} catch {
    console.warn("ℹ️  sharp tidak tersedia di platform ini — upload gambar akan disimpan tanpa resize otomatis.");
}

const db = require("../db");
const { sanitizeUser, createNotification } = db;
const { requireAuth, optionalAuth } = require("../middleware/auth");
const { isOwnerOrAdmin } = require("../middleware/creator");
const { uploadSongMedia, uploadPlaylistCover } = require("../middleware/upload");

const ROOT_DIR = path.join(__dirname, "..");

const MIME_BY_EXT = {
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".m4a": "audio/mp4",
    ".ogg": "audio/ogg",
    ".flac": "audio/flac",
    ".aac": "audio/aac",
    ".webm": "audio/webm"
};

function enrichSong(song, viewerId = null) {
    if (!song) return null;
    const ownerId = song.uploadedBy || song.userId || null;
    const uploader = ownerId ? db.get("users").find({ id: Number(ownerId) }).value() : null;
    const favorites = db.get("favorites").value();
    const comments = db.get("comments").value();
    const isLiked = viewerId
        ? favorites.some(f => Number(f.userId) === Number(viewerId) && Number(f.songId) === Number(song.id))
        : false;
    const commentsCount = comments.filter(c => Number(c.songId) === Number(song.id)).length;
    const likeRowsCount = favorites.filter(f => Number(f.songId) === Number(song.id)).length;
    const likes = Math.max(Number(song.likes) || 0, likeRowsCount);

    return {
        ...song,
        likes,
        commentsCount,
        isLiked,
        uploader: uploader ? sanitizeUser(uploader) : null
    };
}

async function extractAudioDuration(filePath) {
    try {
        const mm = await import("music-metadata");
        const meta = await mm.parseFile(filePath, { duration: true });
        if (meta?.format?.duration && isFinite(meta.format.duration)) {
            return {
                duration: Math.round(meta.format.duration),
                title: meta.common?.title || "",
                artist: meta.common?.artist || "",
                album: meta.common?.album || "",
                year: meta.common?.year || null,
                genre: Array.isArray(meta.common?.genre) ? meta.common.genre[0] : (meta.common?.genre || "")
            };
        }
    } catch (err) {
        // Fallback silently for files without metadata tags
    }
    return { duration: 0, title: "", artist: "", album: "", year: null, genre: "" };
}

async function optimizeCover(filePath) {
    if (!sharp) {
        return "/uploads/covers/" + path.basename(filePath);
    }
    try {
        const outName = path.basename(filePath, path.extname(filePath)) + ".webp";
        const outPath = path.join(path.dirname(filePath), outName);
        await sharp(filePath)
            .resize(640, 640, { fit: "cover" })
            .webp({ quality: 84 })
            .toFile(outPath);
        if (outPath !== filePath && fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        return "/uploads/covers/" + outName;
    } catch {
        return "/uploads/covers/" + path.basename(filePath);
    }
}

// =====================
// GET ALL SONGS
// =====================
router.get("/", optionalAuth, (req, res) => {
    const viewerId = req.user?.id || null;
    let songs = db.get("songs").value().map(s => enrichSong(s, viewerId));

    if (req.query.genre) {
        const g = req.query.genre.toLowerCase();
        songs = songs.filter(s => (s.genre || "").toLowerCase() === g);
    }
    if (req.query.artist) {
        const a = req.query.artist.toLowerCase().trim();
        songs = songs.filter(s => (s.artist || "").toLowerCase().trim() === a);
    }
    if (req.query.sort === "popular") {
        songs.sort((a, b) => (b.plays || 0) - (a.plays || 0));
    } else if (req.query.sort === "liked") {
        songs.sort((a, b) => (b.likes || 0) - (a.likes || 0));
    } else {
        songs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    res.json(songs);
});

// =====================
// SOCIAL FEED
// =====================
router.get("/feed", optionalAuth, (req, res) => {
    const viewerId = req.user?.id || null;
    const allSongs = db.get("songs").value();
    const allComments = db.get("comments").value();
    const follows = db.get("follows").value();
    const followingIds = viewerId
        ? new Set(follows.filter(f => Number(f.followerId) === Number(viewerId)).map(f => Number(f.followingId)))
        : new Set();

    const scope = req.query.scope === "following" && viewerId ? "following" : "all";
    let filtered = allSongs;
    if (scope === "following") {
        filtered = allSongs.filter(s => followingIds.has(Number(s.uploadedBy || s.userId)));
    }

    const feedItems = [...filtered]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 30)
        .map(song => {
            const enriched = enrichSong(song, viewerId);
            const recentComments = allComments
                .filter(c => Number(c.songId) === Number(song.id))
                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                .slice(0, 2)
                .map(c => {
                    const author = db.get("users").find({ id: Number(c.userId) }).value();
                    return {
                        ...c,
                        user: sanitizeUser(author)
                    };
                });
            const ownerId = song.uploadedBy || song.userId;
            return {
                ...enriched,
                isFollowingUploader: ownerId ? followingIds.has(Number(ownerId)) : false,
                recentComments
            };
        });

    res.json({
        scope,
        items: feedItems
    });
});

// =====================
// LIKED SONGS (AUTH)
// =====================
router.get("/liked", requireAuth, (req, res) => {
    const favs = db.get("favorites").value()
        .filter(f => Number(f.userId) === Number(req.user.id))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const songs = favs
        .map(f => db.get("songs").find({ id: Number(f.songId) }).value())
        .filter(Boolean)
        .map(s => enrichSong(s, req.user.id));

    res.json(songs);
});

// =====================
// SEARCH SONGS & ALL
// =====================
router.get("/search", optionalAuth, (req, res) => {
    const q = (req.query.q || "").trim().toLowerCase();
    const type = (req.query.type || "song").toLowerCase();
    const viewerId = req.user?.id || null;

    if (!q) {
        return res.json(type === "all" ? { songs: [], artists: [], albums: [], playlists: [], users: [] } : []);
    }

    const allSongs = db.get("songs").value().map(s => enrichSong(s, viewerId));

    const songs = allSongs.filter(song =>
        (song.title || "").toLowerCase().includes(q) ||
        (song.artist || "").toLowerCase().includes(q) ||
        (song.album || "").toLowerCase().includes(q) ||
        (song.genre || "").toLowerCase().includes(q) ||
        (song.description || "").toLowerCase().includes(q)
    );

    if (type === "song") {
        return res.json(songs);
    }

    const artistMap = {};
    allSongs.forEach(song => {
        const name = (song.artist || "Unknown").trim();
        if (!artistMap[name]) {
            artistMap[name] = { name, cover: song.coverUrl || "/uploads/covers/default.png", totalSongs: 0, totalPlays: 0 };
        }
        artistMap[name].totalSongs++;
        artistMap[name].totalPlays += song.plays || 0;
    });
    const artists = Object.values(artistMap).filter(a => a.name.toLowerCase().includes(q));

    const albumMap = {};
    allSongs.forEach(song => {
        const name = (song.album || "Single").trim();
        if (!albumMap[name]) {
            albumMap[name] = { album: name, artist: song.artist, coverUrl: song.coverUrl || "/uploads/covers/default.png", year: song.year, totalTracks: 0 };
        }
        albumMap[name].totalTracks++;
    });
    const albums = Object.values(albumMap).filter(a =>
        a.album.toLowerCase().includes(q) || (a.artist || "").toLowerCase().includes(q)
    );

    const playlists = db.get("playlists").value()
        .filter(p => p.isPublic !== false && (
            (p.name || "").toLowerCase().includes(q) ||
            (p.description || "").toLowerCase().includes(q)
        ))
        .map(p => ({
            ...p,
            owner: sanitizeUser(db.get("users").find({ id: Number(p.userId) }).value()),
            totalSongs: (p.songIds || []).length
        }));

    const users = db.get("users").value()
        .filter(u =>
            (u.username || "").toLowerCase().includes(q) ||
            (u.displayName || "").toLowerCase().includes(q) ||
            (u.bio || "").toLowerCase().includes(q)
        )
        .map(sanitizeUser);

    if (type === "artist") return res.json(artists);
    if (type === "album") return res.json(albums);
    if (type === "playlist") return res.json(playlists);
    if (type === "user") return res.json(users);

    return res.json({ songs, artists, albums, playlists, users });
});

// =====================
// LIST ENDPOINTS (MUST STAY ABOVE /:id)
// =====================
router.get("/trending/list", optionalAuth, (req, res) => {
    const viewerId = req.user?.id || null;
    const songs = db.get("songs").value()
        .map(s => enrichSong(s, viewerId))
        .sort((a, b) => (b.plays || 0) - (a.plays || 0))
        .slice(0, 12);
    res.json(songs);
});

router.get("/latest/list", optionalAuth, (req, res) => {
    const viewerId = req.user?.id || null;
    const songs = db.get("songs").value()
        .map(s => enrichSong(s, viewerId))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 12);
    res.json(songs);
});

router.get("/new/list", optionalAuth, (req, res) => {
    const viewerId = req.user?.id || null;
    const songs = db.get("songs").value()
        .map(s => enrichSong(s, viewerId))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 12);
    res.json(songs);
});

router.get("/recent/list", optionalAuth, (req, res) => {
    const viewerId = req.user?.id || null;
    const songs = db.get("songs").value()
        .map(s => enrichSong(s, viewerId))
        .filter(s => (s.lastPlayed || 0) > 0)
        .sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0))
        .slice(0, 12);
    res.json(songs);
});

router.get("/favorites/list", optionalAuth, (req, res) => {
    const viewerId = req.user?.id || null;
    const songs = db.get("songs").value()
        .map(s => enrichSong(s, viewerId))
        .sort((a, b) => (b.likes || 0) - (a.likes || 0))
        .slice(0, 12);
    res.json(songs);
});

router.get("/artists/list", (req, res) => {
    const songs = db.get("songs").value();
    const artists = {};
    songs.forEach(song => {
        const key = (song.artist || "Unknown").trim();
        if (!artists[key]) {
            artists[key] = {
                name: key,
                cover: song.coverUrl || "/uploads/covers/default.png",
                totalSongs: 0,
                totalPlays: 0,
                totalLikes: 0
            };
        }
        artists[key].totalSongs++;
        artists[key].totalPlays += song.plays || 0;
        artists[key].totalLikes += song.likes || 0;
    });
    res.json(Object.values(artists).sort((a, b) => b.totalPlays - a.totalPlays));
});

router.get("/playlists/list", (req, res) => {
    const songs = db.get("songs").value();
    const groups = {};
    songs.forEach(song => {
        const genre = (song.genre || "Lainnya").trim();
        if (!groups[genre]) groups[genre] = [];
        groups[genre].push(song);
    });
    const playlists = Object.keys(groups).map(genre => ({
        id: "genre-" + encodeURIComponent(genre.toLowerCase()),
        genre,
        name: `Mix ${genre}`,
        description: `Kurasi lagu ${genre} dari komunitas ShareLagu.`,
        cover: groups[genre][0].coverUrl || "/uploads/covers/default.png",
        total: groups[genre].length,
        songs: groups[genre]
    }));
    res.json(playlists);
});

router.get("/genres/list", (req, res) => {
    const songs = db.get("songs").value();
    const counts = {};
    songs.forEach(s => {
        const g = (s.genre || "Lainnya").trim();
        counts[g] = (counts[g] || 0) + 1;
    });
    const list = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    res.json(list);
});

router.get("/albums/list", (req, res) => {
    const songs = db.get("songs").value();
    const map = {};
    songs.forEach(song => {
        const name = (song.album || "Single").trim();
        if (!map[name]) {
            map[name] = {
                id: name,
                album: name,
                albumType: song.albumType || "single",
                artist: (song.artist || "Unknown").trim(),
                year: song.year || null,
                coverUrl: song.coverUrl || "/uploads/covers/default.png",
                totalTracks: 0,
                totalPlays: 0
            };
        }
        map[name].totalTracks++;
        map[name].totalPlays += song.plays || 0;
    });
    res.json(Object.values(map).sort((a, b) => b.totalPlays - a.totalPlays));
});

router.get("/album/:album", optionalAuth, (req, res) => {
    const viewerId = req.user?.id || null;
    const albumName = decodeURIComponent(req.params.album).trim().toLowerCase();
    const albumSongs = db.get("songs").value()
        .filter(song => (song.album || "").trim().toLowerCase() === albumName)
        .sort((a, b) => (a.discNumber || 1) - (b.discNumber || 1) || (a.trackNumber || 1) - (b.trackNumber || 1))
        .map(s => enrichSong(s, viewerId));
    res.json(albumSongs);
});

router.get("/artist/:artist", optionalAuth, (req, res) => {
    const viewerId = req.user?.id || null;
    const artistName = decodeURIComponent(req.params.artist).trim().toLowerCase();
    const artistSongs = db.get("songs").value()
        .filter(song => (song.artist || "").trim().toLowerCase() === artistName)
        .sort((a, b) => (b.plays || 0) - (a.plays || 0))
        .map(s => enrichSong(s, viewerId));
    res.json(artistSongs);
});

router.get("/artist-info/:artist", (req, res) => {
    const artistName = decodeURIComponent(req.params.artist).trim();
    const artistSongs = db.get("songs").value().filter(
        song => (song.artist || "").trim().toLowerCase() === artistName.toLowerCase()
    );
    if (artistSongs.length === 0) {
        return res.status(404).json({ message: "Artis tidak ditemukan." });
    }
    const totalPlays = artistSongs.reduce((sum, s) => sum + (s.plays || 0), 0);
    const totalLikes = artistSongs.reduce((sum, s) => sum + (s.likes || 0), 0);
    const albums = [...new Set(artistSongs.map(s => s.album || "Single"))];
    res.json({
        name: artistSongs[0].artist.trim(),
        cover: artistSongs[0].coverUrl || "/uploads/covers/default.png",
        totalSongs: artistSongs.length,
        totalPlays,
        totalLikes,
        albums
    });
});

// =====================
// UPLOAD SONG
// =====================
router.post(
    "/upload",
    requireAuth,
    (req, res, next) => {
        uploadSongMedia.fields([
            { name: "song", maxCount: 1 },
            { name: "cover", maxCount: 1 }
        ])(req, res, err => {
            if (err) {
                return res.status(400).json({ message: err.message || "Gagal mengunggah file." });
            }
            next();
        });
    },
    async (req, res) => {
        try {
            const songFile = req.files?.song?.[0];
            if (!songFile) {
                return res.status(400).json({ message: "File lagu wajib diunggah." });
            }

            const meta = await extractAudioDuration(songFile.path);
            let coverUrl = "/uploads/covers/default.png";
            if (req.files?.cover?.[0]) {
                coverUrl = await optimizeCover(req.files.cover[0].path);
            }

            const id = Date.now() + Math.floor(Math.random() * 100);
            const fallbackTitle = path.basename(songFile.originalname, path.extname(songFile.originalname))
                .replace(/[_-]+/g, " ")
                .trim();

            const song = {
                id,
                title: (req.body.title || meta.title || fallbackTitle || "Tanpa Judul").trim(),
                artist: (req.body.artist || meta.artist || req.user.displayName || req.user.username).trim(),
                album: (req.body.album || meta.album || "Single").trim(),
                albumType: ["single", "ep", "album"].includes(req.body.albumType) ? req.body.albumType : "single",
                trackNumber: Math.max(1, Number(req.body.trackNumber) || 1),
                discNumber: Math.max(1, Number(req.body.discNumber) || 1),
                genre: (req.body.genre || meta.genre || "Pop").trim(),
                language: (req.body.language || "Indonesia").trim(),
                year: Number(req.body.year) || meta.year || new Date().getFullYear(),
                duration: meta.duration || 0,
                description: (req.body.description || "").trim().slice(0, 600),
                lyrics: (req.body.lyrics || "").trim().slice(0, 5000),
                filename: songFile.filename,
                url: `/songs/stream/${id}`,
                coverUrl,
                uploadedBy: req.user.id,
                userId: req.user.id,
                plays: 0,
                likes: 0,
                createdAt: new Date().toISOString(),
                uploadedAt: new Date().toISOString(),
                lastPlayed: 0
            };

            db.get("songs").push(song).write();

            // Notify followers
            const followers = db.get("follows").value().filter(f => Number(f.followingId) === Number(req.user.id));
            followers.forEach(f => {
                createNotification({
                    userId: f.followerId,
                    actorId: req.user.id,
                    type: "new_upload",
                    message: `${req.user.displayName} mengunggah lagu baru: "${song.title}"`,
                    targetType: "song",
                    targetId: song.id
                });
            });

            res.status(201).json(enrichSong(song, req.user.id));
        } catch (err) {
            console.error("Upload error:", err);
            res.status(500).json({ message: "Terjadi kesalahan saat memproses upload lagu." });
        }
    }
);

// =====================
// STREAM SONG WITH HTTP RANGE (206)
// =====================
router.get("/stream/:id", (req, res) => {
    const id = Number(req.params.id);
    const song = db.get("songs").find({ id }).value();
    if (!song) {
        return res.status(404).json({ message: "Lagu tidak ditemukan." });
    }

    const filePath = path.join(ROOT_DIR, "uploads", "songs", song.filename);
    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ message: "File audio tidak ditemukan di server." });
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const ext = path.extname(song.filename).toLowerCase();
    const contentType = MIME_BY_EXT[ext] || "audio/mpeg";
    const range = req.headers.range;

    if (range) {
        const parts = range.replace(/bytes=/, "").split("-");
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        if (isNaN(start) || start >= fileSize || end >= fileSize || start > end) {
            return res.status(416).set("Content-Range", `bytes */${fileSize}`).end();
        }
        const chunkSize = end - start + 1;
        res.writeHead(206, {
            "Content-Range": `bytes ${start}-${end}/${fileSize}`,
            "Accept-Ranges": "bytes",
            "Content-Length": chunkSize,
            "Content-Type": contentType
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
        res.writeHead(200, {
            "Content-Length": fileSize,
            "Accept-Ranges": "bytes",
            "Content-Type": contentType
        });
        fs.createReadStream(filePath).pipe(res);
    }
});

// =====================
// INCREMENT PLAY COUNT
// =====================
router.post("/play/:id", optionalAuth, (req, res) => {
    const id = Number(req.params.id);
    const song = db.get("songs").find({ id }).value();
    if (!song) {
        return res.status(404).json({ message: "Lagu tidak ditemukan." });
    }
    const plays = (song.plays || 0) + 1;
    const now = Date.now();
    db.get("songs").find({ id }).assign({ plays, lastPlayed: now }).write();

    db.get("history").push({
        id: now + Math.floor(Math.random() * 1000),
        songId: id,
        userId: req.user?.id || null,
        playedAt: new Date(now).toISOString()
    }).write();

    // Trim history to latest 300 entries
    const allHist = db.get("history").value();
    if (allHist.length > 300) {
        db.set("history", allHist.slice(allHist.length - 300)).write();
    }

    res.json({ id, plays, lastPlayed: now });
});

// =====================
// TOGGLE LIKE SONG
// =====================
router.post("/:id/like", requireAuth, (req, res) => {
    const songId = Number(req.params.id);
    const song = db.get("songs").find({ id: songId }).value();
    if (!song) {
        return res.status(404).json({ message: "Lagu tidak ditemukan." });
    }

    const existing = db.get("favorites")
        .find(f => Number(f.userId) === Number(req.user.id) && Number(f.songId) === songId)
        .value();

    let isLiked = false;
    let newLikes = Number(song.likes) || 0;

    if (existing) {
        db.get("favorites")
            .remove(f => Number(f.userId) === Number(req.user.id) && Number(f.songId) === songId)
            .write();
        newLikes = Math.max(0, newLikes - 1);
        isLiked = false;
    } else {
        db.get("favorites").push({
            id: Date.now() + Math.floor(Math.random() * 1000),
            userId: req.user.id,
            songId,
            createdAt: new Date().toISOString()
        }).write();
        newLikes = newLikes + 1;
        isLiked = true;

        const ownerId = song.uploadedBy || song.userId;
        if (ownerId) {
            createNotification({
                userId: ownerId,
                actorId: req.user.id,
                type: "like",
                message: `${req.user.displayName} menyukai lagu "${song.title}"`,
                targetType: "song",
                targetId: songId
            });
        }
    }

    db.get("songs").find({ id: songId }).assign({ likes: newLikes }).write();

    res.json({
        message: isLiked ? "Ditambahkan ke Lagu Disukai" : "Dihapus dari Lagu Disukai",
        isLiked,
        likes: newLikes
    });
});

// =====================
// COMMENTS ON SONG
// =====================
router.get("/:id/comments", (req, res) => {
    const songId = Number(req.params.id);
    const comments = db.get("comments").value()
        .filter(c => Number(c.songId) === songId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .map(c => {
            const author = db.get("users").find({ id: Number(c.userId) }).value();
            return {
                ...c,
                user: sanitizeUser(author)
            };
        });
    res.json(comments);
});

router.post("/:id/comments", requireAuth, (req, res) => {
    const songId = Number(req.params.id);
    const song = db.get("songs").find({ id: songId }).value();
    if (!song) {
        return res.status(404).json({ message: "Lagu tidak ditemukan." });
    }
    const text = (req.body.text || "").trim().slice(0, 500);
    if (!text) {
        return res.status(400).json({ message: "Komentar tidak boleh kosong." });
    }

    const comment = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        songId,
        userId: req.user.id,
        text,
        createdAt: new Date().toISOString()
    };

    db.get("comments").push(comment).write();

    const ownerId = song.uploadedBy || song.userId;
    if (ownerId) {
        createNotification({
            userId: ownerId,
            actorId: req.user.id,
            type: "comment",
            message: `${req.user.displayName} mengomentari "${song.title}": "${text.slice(0, 60)}"`,
            targetType: "song",
            targetId: songId
        });
    }

    res.status(201).json({
        ...comment,
        user: sanitizeUser(req.user)
    });
});

router.delete("/:id/comments/:commentId", requireAuth, (req, res) => {
    const songId = Number(req.params.id);
    const commentId = Number(req.params.commentId);
    const comment = db.get("comments").find({ id: commentId, songId }).value();
    if (!comment) {
        return res.status(404).json({ message: "Komentar tidak ditemukan." });
    }
    if (!isOwnerOrAdmin(req.user, comment.userId)) {
        return res.status(403).json({ message: "Kamu tidak bisa menghapus komentar orang lain." });
    }
    db.get("comments").remove({ id: commentId }).write();
    res.json({ message: "Komentar berhasil dihapus." });
});

// =====================
// EDIT SONG
// =====================
router.patch(
    "/:id",
    requireAuth,
    (req, res, next) => {
        uploadSongMedia.fields([{ name: "cover", maxCount: 1 }])(req, res, err => {
            if (err) return res.status(400).json({ message: err.message });
            next();
        });
    },
    async (req, res) => {
        const id = Number(req.params.id);
        const song = db.get("songs").find({ id }).value();
        if (!song) return res.status(404).json({ message: "Lagu tidak ditemukan." });
        if (!isOwnerOrAdmin(req.user, song.uploadedBy || song.userId)) {
            return res.status(403).json({ message: "Kamu tidak memiliki izin mengedit lagu ini." });
        }

        const updates = {};
        if (typeof req.body.title === "string" && req.body.title.trim()) updates.title = req.body.title.trim();
        if (typeof req.body.artist === "string" && req.body.artist.trim()) updates.artist = req.body.artist.trim();
        if (typeof req.body.album === "string" && req.body.album.trim()) updates.album = req.body.album.trim();
        if (typeof req.body.genre === "string" && req.body.genre.trim()) updates.genre = req.body.genre.trim();
        if (typeof req.body.language === "string") updates.language = req.body.language.trim() || "Indonesia";
        if (req.body.year) updates.year = Number(req.body.year) || song.year;
        if (typeof req.body.description === "string") updates.description = req.body.description.trim().slice(0, 600);
        if (typeof req.body.lyrics === "string") updates.lyrics = req.body.lyrics.trim().slice(0, 5000);
        if (req.files?.cover?.[0]) {
            updates.coverUrl = await optimizeCover(req.files.cover[0].path);
        }

        db.get("songs").find({ id }).assign(updates).write();
        const updated = db.get("songs").find({ id }).value();
        res.json(enrichSong(updated, req.user.id));
    }
);

// =====================
// DELETE SONG
// =====================
router.delete("/:id", requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const song = db.get("songs").find({ id }).value();
    if (!song) {
        return res.status(404).json({ message: "Lagu tidak ditemukan." });
    }
    if (!isOwnerOrAdmin(req.user, song.uploadedBy || song.userId)) {
        return res.status(403).json({ message: "Kamu tidak memiliki izin menghapus lagu ini." });
    }

    const songPath = path.join(ROOT_DIR, "uploads", "songs", song.filename || "");
    if (song.filename && fs.existsSync(songPath)) {
        try { fs.unlinkSync(songPath); } catch {}
    }

    if (song.coverUrl && !song.coverUrl.includes("default.") && song.coverUrl.startsWith("/uploads/covers/")) {
        const coverPath = path.join(ROOT_DIR, song.coverUrl.replace(/^\/+/, ""));
        if (fs.existsSync(coverPath)) {
            try { fs.unlinkSync(coverPath); } catch {}
        }
    }

    db.get("songs").remove({ id }).write();
    db.get("favorites").remove({ songId: id }).write();
    db.get("comments").remove({ songId: id }).write();

    // Remove song from playlists
    const playlists = db.get("playlists").value().map(p => ({
        ...p,
        songIds: (p.songIds || []).filter(sid => Number(sid) !== id)
    }));
    db.set("playlists", playlists).write();

    res.json({ message: "Lagu berhasil dihapus." });
});

// =====================
// GET SONG DETAIL
// =====================
router.get("/:id", optionalAuth, (req, res) => {
    const id = Number(req.params.id);
    const song = db.get("songs").find({ id }).value();
    if (!song) {
        return res.status(404).json({ message: "Lagu tidak ditemukan." });
    }
    res.json(enrichSong(song, req.user?.id || null));
});

module.exports = router;
module.exports.enrichSong = enrichSong;