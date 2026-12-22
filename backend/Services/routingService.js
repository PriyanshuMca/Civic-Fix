const ALLOWED_DEPARTMENTS = [
    "Public Works & Roads Department",
    "Sanitation & Solid Waste Management",
    "Drainage & Water Supply Department",
    "Electrical & Street Lighting Department",
    "General Municipal Administration"
];

const DEPARTMENT_BY_CATEGORY = {
    Pothole: "Public Works & Roads Department",
    "Road Damage": "Public Works & Roads Department",
    Garbage: "Sanitation & Solid Waste Management",
    Waterlogging: "Drainage & Water Supply Department",
    Streetlight: "Electrical & Street Lighting Department",
    Other: "General Municipal Administration"
};

const SLA_HOURS_BY_PRIORITY = {
    Critical: 12,
    High: 24,
    Medium: 72,
    Low: 168
};

function resolveDepartment({ category, requestedDepartment }) {
    if (typeof requestedDepartment === "string") {
        const trimmed = requestedDepartment.trim();
        if (ALLOWED_DEPARTMENTS.includes(trimmed)) {
            return trimmed;
        }
    }
    return DEPARTMENT_BY_CATEGORY[category] || "General Municipal Administration";
}

function getSlaHours(priority) {
    return SLA_HOURS_BY_PRIORITY[priority] || 72;
}

module.exports = {
    ALLOWED_DEPARTMENTS,
    DEPARTMENT_BY_CATEGORY,
    SLA_HOURS_BY_PRIORITY,
    resolveDepartment,
    getSlaHours
};