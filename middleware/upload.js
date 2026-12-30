const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const ROOT_DIR = path.join(__dirname, "..");

const AUDIO_EXTS = new Set([".mp3", ".wav", ".m4a", ".ogg", ".flac", ".aac", ".webm"]);
const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);

function ensureDir(dir) {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
}

const songStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        if (file.fieldname === "song") {
            cb(null, ensureDir(path.join(ROOT_DIR, "uploads", "songs")));
        } else if (file.fieldname === "cover") {
            cb(null, ensureDir(path.join(ROOT_DIR, "uploads", "covers")));
        } else {
            cb(new Error("Field upload tidak dikenali."));
        }
    },
    filename: function (req, file, cb) {
        const ext = path.extname(file.originalname || "").toLowerCase();
        const unique = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
        cb(null, unique);
    }
});

const songFileFilter = (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (file.fieldname === "song") {
        if (AUDIO_EXTS.has(ext) || (file.mimetype && file.mimetype.startsWith("audio/"))) {
            return cb(null, true);
        }
        return cb(new Error("Format audio tidak didukung. Gunakan MP3, WAV, M4A, OGG, atau FLAC."));
    }
    if (file.fieldname === "cover") {
        if (IMAGE_EXTS.has(ext) || (file.mimetype && file.mimetype.startsWith("image/"))) {
            return cb(null, true);
        }
        return cb(new Error("Format gambar cover tidak didukung. Gunakan JPG, PNG, atau WEBP."));
    }
    cb(new Error("Field upload tidak valid."));
};

const uploadSongMedia = multer({
    storage: songStorage,
    fileFilter: songFileFilter,
    limits: {
        fileSize: 50 * 1024 * 1024 // 50 MB max
    }
});

function createImageUploader(folder) {
    const storage = multer.diskStorage({
        destination: (req, file, cb) => {
            cb(null, ensureDir(path.join(ROOT_DIR, "uploads", folder)));
        },
        filename: (req, file, cb) => {
            const ext = path.extname(file.originalname || ".png").toLowerCase();
            const safeExt = IMAGE_EXTS.has(ext) ? ext : ".png";
            cb(null, `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${safeExt}`);
        }
    });

    return multer({
        storage,
        fileFilter: (req, file, cb) => {
            const ext = path.extname(file.originalname || "").toLowerCase();
            if (IMAGE_EXTS.has(ext) || (file.mimetype && file.mimetype.startsWith("image/"))) {
                return cb(null, true);
            }
            cb(new Error("Format gambar harus JPG, PNG, atau WEBP."));
        },
        limits: {
            fileSize: 6 * 1024 * 1024 // 6 MB max
        }
    });
}

const uploadAvatar = createImageUploader("avatar");
const uploadBanner = createImageUploader("banner");
const uploadPlaylistCover = createImageUploader("playlists");

module.exports = {
    uploadSongMedia,
    uploadAvatar,
    uploadBanner,
    uploadPlaylistCover,
    AUDIO_EXTS,
    IMAGE_EXTS
};
