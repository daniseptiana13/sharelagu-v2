const path = require("path");
const fs = require("fs");
const low = require("lowdb");
const FileSync = require("lowdb/adapters/FileSync");

const dbPath = path.join(__dirname, "db.json");
const adapter = new FileSync(dbPath);
const db = low(adapter);

const ensureDirs = [
    "uploads",
    "uploads/songs",
    "uploads/covers",
    "uploads/avatar",
    "uploads/banner",
    "uploads/playlists",
    "database"
];

for (const dir of ensureDirs) {
    const full = path.join(__dirname, dir);
    if (!fs.existsSync(full)) {
        fs.mkdirSync(full, { recursive: true });
    }
}

db.defaults({
    songs: [],
    users: [],
    playlists: [],
    favorites: [],
    follows: [],
    notifications: [],
    history: [],
    comments: [],
    reports: [],
    albums: [],
    genres: [],
    settings: {
        appName: "ShareLagu",
        version: "2.0.0",
        description: "Platform Musik Sosial untuk Semua Kreator"
    }
}).write();

function sanitizeUser(user) {
    if (!user) return null;
    const { password, email, ...pub } = user;
    return pub;
}

function sanitizeSelf(user) {
    if (!user) return null;
    const { password, ...safe } = user;
    return safe;
}

function createNotification({ userId, actorId = null, type, message, targetType = null, targetId = null }) {
    if (!userId || userId === actorId) return null;
    const notif = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        userId: Number(userId),
        actorId: actorId ? Number(actorId) : null,
        type,
        message,
        targetType,
        targetId,
        read: false,
        createdAt: new Date().toISOString()
    };
    db.get("notifications").push(notif).write();
    return notif;
}

module.exports = db;
module.exports.sanitizeUser = sanitizeUser;
module.exports.sanitizeSelf = sanitizeSelf;
module.exports.createNotification = createNotification;