function requireCreator(req, res, next) {
    if (!req.user) {
        return res.status(401).json({
            message: "Autentikasi diperlukan."
        });
    }
    const allowedRoles = ["user", "artist", "creator", "admin"];
    if (!allowedRoles.includes(req.user.role || "user")) {
        return res.status(403).json({
            message: "Akun kamu tidak memiliki izin mengunggah konten."
        });
    }
    next();
}

function isOwnerOrAdmin(user, resourceOwnerId) {
    if (!user) return false;
    if (user.role === "admin") return true;
    return Number(user.id) === Number(resourceOwnerId);
}

module.exports = {
    requireCreator,
    isOwnerOrAdmin
};
