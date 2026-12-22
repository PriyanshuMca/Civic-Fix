const mongoose = require("mongoose");
const crypto = require("crypto");
const Complaint = require("../models/Complaint");
const { analyzeComplaintWithAI } = require("../Services/aiService");
const { ALLOWED_DEPARTMENTS } = require("../Services/routingService");

const ALLOWED_STATUSES = [
    "Pending",
    "Assigned",
    "In Progress",
    "Resolved",
    "Verified",
    "Rejected"
];

const ALLOWED_TRANSITIONS = {
    Pending: ["Assigned", "In Progress", "Rejected"],
    Assigned: ["In Progress", "Resolved", "Rejected"],
    "In Progress": ["Resolved", "Rejected"],
    Resolved: ["Verified", "In Progress"],
    Verified: ["Resolved"],
    Rejected: ["Pending"]
};

function isValidStatusTransition(currentStatus, nextStatus) {
    if (currentStatus === nextStatus) return true;
    const allowedNext = ALLOWED_TRANSITIONS[currentStatus] || [];
    return allowedNext.includes(nextStatus);
}

function generateTrackingCode() {
    const year = new Date().getFullYear();
    const token = crypto.randomBytes(3).toString("hex").toUpperCase();
    return `CF-${year}-${token}`;
}

function getAuthenticatedUserId(req) {
    return (
        req.user?._id?.toString() ||
        req.user?.id?.toString() ||
        req.user?.userId?.toString() ||
        null
    );
}

function getActorLabel(req) {
    return (
        req.user?.name ||
        req.user?.email ||
        req.user?._id?.toString() ||
        req.user?.id?.toString() ||
        req.body?.updatedBy ||
        "System"
    );
}

const createComplaint = async (req, res) => {
    try {
        const {
            title,
            description,
            category,
            location,
            reporterName,
            reporterEmail,
            imageUrl
        } = req.body;

        if (
            !title ||
            !description ||
            !location?.address ||
            !reporterName ||
            !reporterEmail
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Please provide title, description, location.address, reporterName, and reporterEmail"
            });
        }

        const triage = await analyzeComplaintWithAI({
            title,
            description,
            category,
            location
        });

        const createdBy = getAuthenticatedUserId(req) || req.body?.userId?.toString() || null;
        const actor = getActorLabel(req);

        const newComplaint = await Complaint.create({
            trackingCode: generateTrackingCode(),
            title,
            description,
            category: triage.category,
            location,
            reporterName,
            reporterEmail,
            imageUrl: imageUrl || "",
            priority: triage.priority,
            department: triage.department,
            createdBy,
            aiAnalysis: triage.aiAnalysis,
            progressHistory: [
                {
                    status: "Pending",
                    department: triage.department,
                    note: "Complaint submitted and triaged",
                    updatedBy: actor,
                    timestamp: new Date()
                }
            ]
        });

        res.status(201).json({
            success: true,
            message: "Complaint registered successfully!",
            complaint: newComplaint
        });
    } catch (error) {
        console.error("Create Complaint Error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to register complaint",
            error: error.message
        });
    }
};

const getAllComplaints = async (req, res) => {
    try {
        const filter = {};
        if (req.query.status) filter.status = req.query.status;
        if (req.query.department) filter.department = req.query.department;
        if (req.query.category) filter.category = req.query.category;

        if (req.query.mine === "true") {
            const userId = getAuthenticatedUserId(req);
            if (!userId) {
                return res.status(401).json({
                    success: false,
                    message: "Authentication required to filter user's complaints"
                });
            }
            filter.createdBy = userId;
        }

        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
        const skip = (page - 1) * limit;

        const [complaints, totalComplaints] = await Promise.all([
            Complaint.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
            Complaint.countDocuments(filter)
        ]);

        res.status(200).json({
            success: true,
            totalComplaints,
            page,
            totalPages: Math.ceil(totalComplaints / limit),
            complaints
        });
    } catch (error) {
        console.error("Get Complaints Error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch complaints",
            error: error.message
        });
    }
};

const getComplaintById = async (req, res) => {
    try {
        const { id } = req.params;

        const complaint = mongoose.isValidObjectId(id)
            ? await Complaint.findById(id)
            : await Complaint.findOne({ trackingCode: id.toUpperCase() });

        if (!complaint) {
            return res.status(404).json({
                success: false,
                message: "Complaint not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Complaint found successfully!",
            complaint
        });
    } catch (error) {
        console.error("Get Complaint Error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch complaint",
            error: error.message
        });
    }
};

const updateComplaintStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, note } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid complaint ID"
            });
        }

        if (!ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(", ")}`
            });
        }

        const complaint = await Complaint.findById(id);
        if (!complaint) {
            return res.status(404).json({
                success: false,
                message: "Complaint not found"
            });
        }

        const currentStatus = complaint.status;

        if (!isValidStatusTransition(currentStatus, status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid status transition from "${currentStatus}" to "${status}".`,
                allowedNextStatuses: ALLOWED_TRANSITIONS[currentStatus] || []
            });
        }

        if (status === "Verified" && !complaint.verification?.isVerified) {
            return res.status(400).json({
                success: false,
                message:
                    "Use the /verify endpoint with resolution proof before marking a complaint Verified."
            });
        }

        const actor = getActorLabel(req);
        complaint.status = status;

        if (status === "Resolved") {
            complaint.verification.isVerified = false;
            complaint.verification.verifiedAt = null;
        }

        complaint.progressHistory.push({
            status,
            department: complaint.department,
            note: note || `Status changed from ${currentStatus} to ${status}`,
            updatedBy: actor,
            timestamp: new Date()
        });

        await complaint.save();

        res.status(200).json({
            success: true,
            message: "Complaint status updated successfully!",
            complaint
        });
    } catch (error) {
        console.error("Update Complaint Status Error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to update complaint status",
            error: error.message
        });
    }
};

const assignDepartment = async (req, res) => {
    try {
        const { id } = req.params;
        const { department, note } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid complaint ID"
            });
        }

        const trimmedDept = typeof department === "string" ? department.trim() : "";
        if (!ALLOWED_DEPARTMENTS.includes(trimmedDept)) {
            return res.status(400).json({
                success: false,
                message: `Invalid department. Allowed values: ${ALLOWED_DEPARTMENTS.join(", ")}`
            });
        }

        const complaint = await Complaint.findById(id);
        if (!complaint) {
            return res.status(404).json({
                success: false,
                message: "Complaint not found"
            });
        }

        const actor = getActorLabel(req);

        complaint.department = trimmedDept;
        if (complaint.status === "Pending") {
            complaint.status = "Assigned";
        }

        complaint.progressHistory.push({
            status: complaint.status,
            department: trimmedDept,
            note: note || `Assigned to ${trimmedDept}`,
            updatedBy: actor,
            timestamp: new Date()
        });

        await complaint.save();

        res.status(200).json({
            success: true,
            message: "Department assigned successfully!",
            complaint
        });
    } catch (error) {
        console.error("Assign Department Error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to assign department",
            error: error.message
        });
    }
};

const verifyComplaint = async (req, res) => {
    try {
        const { id } = req.params;
        const { isVerified = true, notes = "", proofUrl = "" } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid complaint ID"
            });
        }

        const complaint = await Complaint.findById(id);
        if (!complaint) {
            return res.status(404).json({
                success: false,
                message: "Complaint not found"
            });
        }

        const actor = getActorLabel(req);
        const verifiedFlag = Boolean(isVerified);

        if (verifiedFlag && complaint.status !== "Resolved" && complaint.status !== "Verified") {
            return res.status(400).json({
                success: false,
                message: "Only Resolved complaints can be verified"
            });
        }

        complaint.verification = {
            isVerified: verifiedFlag,
            verifiedBy: verifiedFlag ? actor : null,
            verifiedAt: verifiedFlag ? new Date() : null,
            notes,
            proofUrl
        };

        if (verifiedFlag) {
            complaint.status = "Verified";
            complaint.progressHistory.push({
                status: "Verified",
                department: complaint.department,
                note: notes || "Complaint resolution verified",
                updatedBy: actor,
                timestamp: new Date()
            });
        } else if (complaint.status === "Verified") {
            complaint.status = "Resolved";
            complaint.progressHistory.push({
                status: "Resolved",
                department: complaint.department,
                note: notes || "Verification revoked; returned to Resolved",
                updatedBy: actor,
                timestamp: new Date()
            });
        }

        await complaint.save();

        res.status(200).json({
            success: true,
            message: verifiedFlag
                ? "Complaint resolution verified!"
                : "Verification status updated",
            complaint
        });
    } catch (error) {
        console.error("Verify Complaint Error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to verify complaint",
            error: error.message
        });
    }
};

module.exports = {
    createComplaint,
    getAllComplaints,
    getComplaintById,
    updateComplaintStatus,
    assignDepartment,
    verifyComplaint
};