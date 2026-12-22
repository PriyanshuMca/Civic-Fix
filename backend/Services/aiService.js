const {
    ALLOWED_DEPARTMENTS,
    DEPARTMENT_BY_CATEGORY,
    resolveDepartment
} = require("./routingService");

const ALLOWED_CATEGORIES = [
    "Pothole",
    "Garbage",
    "Waterlogging",
    "Streetlight",
    "Road Damage",
    "Other"
];

const ALLOWED_PRIORITIES = ["Low", "Medium", "High", "Critical"];

function detectCategoryFromText(text) {
    if (text.includes("pothole")) return "Pothole";
    if (
        text.includes("road") ||
        text.includes("crack") ||
        text.includes("asphalt") ||
        text.includes("highway")
    ) {
        return "Road Damage";
    }
    if (
        text.includes("garbage") ||
        text.includes("trash") ||
        text.includes("dump") ||
        text.includes("waste")
    ) {
        return "Garbage";
    }
    if (
        text.includes("waterlog") ||
        text.includes("flood") ||
        text.includes("drain") ||
        text.includes("sewage") ||
        text.includes("overflow")
    ) {
        return "Waterlogging";
    }
    if (
        text.includes("streetlight") ||
        text.includes("street light") ||
        text.includes("dark") ||
        text.includes("lamp") ||
        text.includes("pole")
    ) {
        return "Streetlight";
    }
    return "Other";
}

function buildFallbackTriage({ title, description, category, location }) {
    const text = `${title || ""} ${description || ""} ${location?.address || ""}`.toLowerCase();

    const resolvedCategory =
        category && ALLOWED_CATEGORIES.includes(category)
            ? category
            : detectCategoryFromText(text);

    const department = resolveDepartment({ category: resolvedCategory });

    let priority = "Medium";
    let priorityReason = `Standard municipal triage for ${resolvedCategory.toLowerCase()} issue.`;

    if (
        text.includes("accident") ||
        text.includes("spark") ||
        text.includes("live wire") ||
        text.includes("hospital") ||
        text.includes("school") ||
        text.includes("deep") ||
        text.includes("major flood") ||
        text.includes("blocked")
    ) {
        priority = "Critical";
        priorityReason = "High immediate safety or major access disruption risk detected in report.";
    } else if (
        text.includes("overflow") ||
        text.includes("broken") ||
        text.includes("smell") ||
        text.includes("stagnant") ||
        text.includes("traffic")
    ) {
        priority = "High";
        priorityReason = "Elevated public health or traffic impact noted in description.";
    } else if (
        text.includes("minor") ||
        text.includes("small") ||
        text.includes("occasional")
    ) {
        priority = "Low";
        priorityReason = "Localized, low-urgency issue suitable for scheduled maintenance.";
    }

    const recommendedActions = [
        `Dispatch ${department} field inspector to ${location?.address || "the reported site"}.`,
        "Document before-and-after site photos and log resolution notes prior to verification.",
        priority === "Critical" || priority === "High"
            ? "Place temporary warning cones/barricades and alert ward supervisor immediately."
            : "Schedule repair within the standard departmental SLA window."
    ];

    return {
        category: resolvedCategory,
        department,
        priority,
        aiAnalysis: {
            confidence: 0.72,
            priorityReason,
            recommendedActions,
            modelUsed: "rule-based-fallback-v1"
        }
    };
}

async function analyzeComplaintWithAI({ title, description, category, location }) {
    const fallbackResult = buildFallbackTriage({ title, description, category, location });

    if (!process.env.GEMINI_API_KEY) {
        return fallbackResult;
    }

    try {
        const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
        const prompt = `You are a civic complaint triage assistant. Analyze this complaint and respond with ONLY valid JSON (no markdown):
Title: ${title}
Description: ${description}
Location: ${location?.address || "N/A"}
Suggested Category: ${category || "None"}

Allowed categories: ${JSON.stringify(ALLOWED_CATEGORIES)}
Allowed departments: ${JSON.stringify(ALLOWED_DEPARTMENTS)}
Allowed priorities: ${JSON.stringify(ALLOWED_PRIORITIES)}

Return JSON with keys:
- "category": string from allowed categories
- "department": string from allowed departments
- "priority": string from allowed priorities
- "confidence": number between 0 and 1
- "priorityReason": short 1-sentence explanation
- "recommendedActions": array of 2 to 4 concise action strings`;

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": process.env.GEMINI_API_KEY
                },
                signal: AbortSignal.timeout(8000),
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                        temperature: 0.2,
                        responseMimeType: "application/json"
                    }
                })
            }
        );

        if (!response.ok) {
            return fallbackResult;
        }

        const data = await response.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) {
            return fallbackResult;
        }

        const parsed = JSON.parse(rawText);

        const finalCategory =
            category && ALLOWED_CATEGORIES.includes(category)
                ? category
                : ALLOWED_CATEGORIES.includes(parsed.category)
                    ? parsed.category
                    : fallbackResult.category;

        const finalDepartment = resolveDepartment({
            category: finalCategory,
            requestedDepartment: parsed.department
        });

        const finalPriority = ALLOWED_PRIORITIES.includes(parsed.priority)
            ? parsed.priority
            : fallbackResult.priority;

        const recommendedActions =
            Array.isArray(parsed.recommendedActions) && parsed.recommendedActions.length > 0
                ? parsed.recommendedActions.map(String)
                : fallbackResult.aiAnalysis.recommendedActions;

        const confidence =
            typeof parsed.confidence === "number" && Number.isFinite(parsed.confidence)
                ? Math.min(1, Math.max(0, parsed.confidence))
                : 0.85;

        const priorityReason =
            typeof parsed.priorityReason === "string" && parsed.priorityReason.trim()
                ? parsed.priorityReason.trim()
                : fallbackResult.aiAnalysis.priorityReason;

        return {
            category: finalCategory,
            department: finalDepartment,
            priority: finalPriority,
            aiAnalysis: {
                confidence,
                priorityReason,
                recommendedActions,
                modelUsed: model
            }
        };
    } catch (err) {
        console.warn("AI triage fallback triggered:", err.message);
        return fallbackResult;
    }
}

module.exports = {
    ALLOWED_CATEGORIES,
    ALLOWED_PRIORITIES,
    DEPARTMENT_BY_CATEGORY,
    buildFallbackTriage,
    analyzeComplaintWithAI
};