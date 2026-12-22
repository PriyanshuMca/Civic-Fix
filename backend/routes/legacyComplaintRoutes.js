const express = require("express");
const router = express.Router();
const controller = require("../controllers/ComplaintController");
const { optionalAuth, protect, authorizeRoles } = require("../middlewares/authMiddleware");
const { checkComplaintAccess } = require("../middlewares/ownershipMiddleware");

// Citizen / public submission (links createdBy automatically when Bearer token is sent)
router.post("/", optionalAuth, controller.createComplaint);

// List complaints (supports ?mine=true when authenticated)
router.get("/", optionalAuth, controller.getAllComplaints);

// Tracking lookup by trackingCode or Mongo ID
router.get("/track/:id", controller.getComplaintById);

// Protected single-complaint read (owner or staff/admin)
router.get("/:id", protect, checkComplaintAccess, controller.getComplaintById);

// Staff / Admin workflow actions
router.patch(
    "/:id/assign",
    protect,
    authorizeRoles("admin", "officer", "staff"),
    controller.assignDepartment
);

router.patch(
    "/:id/status",
    protect,
    authorizeRoles("admin", "officer", "staff"),
    controller.updateComplaintStatus
);

router.patch(
    "/:id/verify",
    protect,
    authorizeRoles("admin", "officer"),
    controller.verifyComplaint
);

module.exports = router;