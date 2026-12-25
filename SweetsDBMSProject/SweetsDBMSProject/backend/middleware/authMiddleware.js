const jwt = require("jsonwebtoken");

// Verifies the Bearer token and puts { user_id, username, role, customer_id } on req.user
function authenticateToken(req, res, next) {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
        return res.status(401).json({ error: "Access denied. Please login first." });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: "Invalid or expired token." });
        }
        req.user = user;
        next();
    });
}

// Only let the listed roles through, e.g. router.use(requireRole("admin"))
function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({ error: "You do not have permission to do that." });
        }
        next();
    };
}

module.exports = authenticateToken;
module.exports.requireRole = requireRole;
module.exports.requireAdmin = requireRole("admin");
