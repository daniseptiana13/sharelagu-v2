const db = require("../db");

function getSessionUser(req) {
    const userId = req.session && req.session.userId;
    if (!userId) return null;
    return db.get("users").find({ id: Number(userId) }).value() || null;
}

function optionalAuth(req, res, next) {
    const user = getSessionUser(req);
    req.user = user || null;
    next();
}

function requireAuth(req, res, next) {
    const user = getSessionUser(req);
    if (!user) {
        return res.status(401).json({
            message: "Silakan masuk terlebih dahulu untuk melakukan tindakan ini."
        });
    }
    req.user = user;
    next();
}

module.exports = {
    getSessionUser,
    optionalAuth,
    requireAuth
};
