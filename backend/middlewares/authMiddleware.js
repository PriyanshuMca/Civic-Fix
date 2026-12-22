const jwt = require("jsonwebtoken");

function normalizeUser(payload) {
    if (!payload || typeof payload !== "object") return null;

    const rawId = payload._id || payload.id || payload.userId || payload.sub || null;
    const id = rawId ? String(rawId) : null;

    if (!id) return null;

    return {
        _id: id,
        id,
        userId: id,
        name: payload.name || payload.fullName || "",
        email: payload.email || "",
        role: (payload.role || "citizen").toLowerCase(),
        department: payload.department || ""
    };
}

function extractBearerToken(req) {
    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
        return authHeader.slice(7).trim();
    }
    return null;
}

const optionalAuth = (req, res, next) => {
    const token = extractBearerToken(req);
    if (!token) {
        return next();
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
        return next();
    }

    try {
        const decoded = jwt.verify(token, secret);
        const normalized = normalizeUser(decoded);
        if (normalized) {
            req.user = normalized;
        }
    } catch (_) {
        // Ignore invalid/expired token on optional routes; protected routes reject it
    }

    return next();
};

const protect = (req, res, next) => {
    const token = extractBearerToken(req);
    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Authentication required. Missing Bearer token."
        });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
        return res.status(500).json({
            success: false,
            message: "JWT_SECRET is not configured on the server."
        });
    }

    try {
        const decoded = jwt.verify(token, secret);
        const normalized = normalizeUser(decoded);

        if (!normalized) {
            return res.status(401).json({
                success: false,
                message: "Invalid token payload: missing user identifier."
            });
        }

        req.user = normalized;
        return next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message:
                error.name === "TokenExpiredError"
                    ? "Session expired. Please log in again."
                    : "Invalid authentication token."
        });
    }
};

const authorizeRoles = (...allowedRoles) => {
    const normalizedAllowed = allowedRoles.map((r) => String(r).toLowerCase());

    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });
        }

        const userRole = String(req.user.role || "").toLowerCase();
        if (!normalizedAllowed.includes(userRole)) {
            return res.status(403).json({
                success: false,
                message: `Forbidden: requires one of roles [${allowedRoles.join(", ")}].`
            });
        }

        return next();
    };
};

module.exports = {
    optionalAuth,
    protect,
    authorizeRoles
};