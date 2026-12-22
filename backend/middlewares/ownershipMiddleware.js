const mongoose = require("mongoose");
const Complaint = require("../models/Complaint");

const STAFF_ROLES = new Set(["admin", "officer", "staff", "moderator"]);

const checkComplaintAccess = async (req, res, next) => {
    try {
        const { id } = req.params;

        const complaint = mongoose.isValidObjectId(id)
            ? await Complaint.findById(id)
            : await Complaint.findOne({ trackingCode: String(id).toUpperCase() });

        if (!complaint) {
            return res.status(404).json({
                success: false,
                message: "Complaint not found"
            });
        }

        req.complaint = complaint;

        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });
        }

        const role = String(req.user.role || "").toLowerCase();
        if (STAFF_ROLES.has(role)) {
            return next();
        }

        const userId = String(req.user.id || req.user._id || "");
        const ownerId = complaint.createdBy ? String(complaint.createdBy) : null;

        if (!ownerId || ownerId !== userId) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: you do not have permission to access this complaint."
            });
        }

        return next();
    } catch (error) {
        console.error("Ownership Check Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to verify complaint ownership",
            error: error.message
        });
    }
};

module.exports = {
    checkComplaintAccess
};