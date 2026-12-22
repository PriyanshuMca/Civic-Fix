/**
 * CivicFix AI - Issue Reporting & Simulated AI Visual Triage Studio
 */

const CATEGORY_TO_DEPT = {
  "Road Damage & Potholes": "Public Works & Roads",
  "Garbage & Sanitation": "Sanitation & Solid Waste",
  "Broken Streetlights": "Electrical & Street Lighting",
  "Water Leakage": "Water Supply & Drainage",
  "Waterlogging": "Water Supply & Drainage",
  "Damaged Sidewalks & Drainage": "Urban Infrastructure & Civil"
};

const AI_URL = "http://localhost:8001";
let imageHash = null;
let uploadedImageDataUrl =
  "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=800&q=80";

document.addEventListener("DOMContentLoaded", () => {
  const user = requireAuth("citizen");
  if (user) {
    const nameEl = document.getElementById("userNameDisplay");
    const wardEl = document.getElementById("userWardDisplay");
    if (nameEl) nameEl.textContent = user.name;
    if (wardEl) wardEl.textContent = `Citizen • ${user.ward || "Smart Ward"}`;
  }

  const sidebar = document.getElementById("sidebar");
  const sidebarToggle = document.getElementById("sidebarToggle");
  if (sidebarToggle && sidebar) {
    sidebarToggle.addEventListener("click", () => sidebar.classList.toggle("open"));
  }

  const imageInput = document.getElementById("issueImageInput");
  const dropZone = document.getElementById("uploadDropZone");
  const previewContainer = document.getElementById("aiPreviewContainer");
  const previewImg = document.getElementById("uploadedPreviewImg");
  const scanLine = document.getElementById("aiScanLine");
  const scanStatusBadge = document.getElementById("aiScanStatus");
  const aiResultCard = document.getElementById("aiResultCard");
  const predictedCategoryEl = document.getElementById("predictedCategoryText");
  const predictedDeptEl = document.getElementById("predictedDeptText");
  const categorySelect = document.getElementById("issueCategory");
  const titleInput = document.getElementById("issueTitle");

  dropZone.addEventListener("click", () => imageInput.click());

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.style.borderColor = "var(--accent-cyan)";
  });

  dropZone.addEventListener("dragleave", () => {
    dropZone.style.borderColor = "var(--glass-border)";
  });

  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.style.borderColor = "var(--glass-border)";
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageFile(e.dataTransfer.files[0]);
    }
  });

  imageInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) {
      handleImageFile(e.target.files[0]);
    }
  });

  document.querySelectorAll(".sample-img-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sampleUrl = btn.dataset.url;
      uploadedImageDataUrl = sampleUrl;
      runAIScan(sampleUrl);
    });
  });

  function handleImageFile(file) {
    if (!file.type.startsWith("image/")) {
      showReportAlert("Please upload a valid JPG, PNG, or WebP image file.", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      uploadedImageDataUrl = event.target.result;
      runAIScan(uploadedImageDataUrl);
    };
    reader.readAsDataURL(file);
  }

  let scanId = 0;
  async function runAIScan(imageSrc) {
    const id = ++scanId;
    imageHash = null;
    previewContainer.style.display = "block";
    previewImg.src = imageSrc;
    aiResultCard.style.display = "none";
    scanLine.classList.add("scanning");
    scanStatusBadge.textContent = "Analysing photo...";
    try {
      const body = new FormData();
      body.append("file", await (await fetch(imageSrc)).blob(), "photo.jpg");
      const res = await fetch(`${AI_URL}/classify`, { method: "POST", body });
      if (!res.ok) throw new Error(res.status);
      const result = await res.json();
      if (id !== scanId) return;
      imageHash = result.imageHash;
      const percent = Math.round(result.confidence * 100);
      if (result.category) {
        categorySelect.value = result.category;
        predictedCategoryEl.textContent = `${result.category} (${percent}% confidence)`;
        predictedDeptEl.textContent = CATEGORY_TO_DEPT[result.category];
      } else {
        predictedCategoryEl.textContent = "Not sure. Please choose the category yourself.";
        predictedDeptEl.textContent = "Depends on your choice";
      }
      scanStatusBadge.textContent = "Analysis done";
      aiResultCard.style.display = "block";
    } catch {
      if (id === scanId) scanStatusBadge.textContent = "AI service unavailable. Choose the category manually.";
    }
    if (id === scanId) scanLine.classList.remove("scanning");
  }

  document.getElementById("confirmCategoryBtn").addEventListener("click", () => {
    showReportAlert("Suggested category confirmed and locked into the report form.", "success");
  });

  const reportForm = document.getElementById("reportIssueForm");
  reportForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const title = titleInput.value.trim();
    const category = categorySelect.value;
    const location = document.getElementById("issueLocation").value.trim();
    const description = document.getElementById("issueDescription").value.trim();

    if (!title || !location || !description) {
      showReportAlert("Please complete all required fields before submitting.", "error");
      return;
    }

    const submitBtn = reportForm.querySelector('[type="submit"]');
    submitBtn.disabled = true;
    let analysis = null;
    try {
      const existing = (JSON.parse(localStorage.getItem("civicfix_complaints")) || []).map(
        ({ image, timeline, ...rest }) => rest
      );
      const res = await fetch(`${AI_URL}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          complaint: { title, description, category, location, imageHash, ...(pickedLocation || {}) },
          existing
        })
      });
      if (res.ok) analysis = await res.json();
    } catch {
      // service off: save the complaint without a priority score
    }
    if (analysis?.duplicates.length) {
      const list = analysis.duplicates.map((d) => `${d.id}: ${d.title}`).join("\n");
      if (!confirm(`This may already be reported:\n${list}\n\nSubmit anyway?`)) {
        submitBtn.disabled = false;
        return;
      }
    }

    const complaints = JSON.parse(localStorage.getItem("civicfix_complaints")) || [];
    const nextNumber = 101 + complaints.length;
    const newId = `CF-2026-${nextNumber}`;
    const today = new Date().toISOString().split("T")[0];
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    const newComplaint = {
      id: newId,
      title,
      category,
      department: CATEGORY_TO_DEPT[category] || "Municipal General Services",
      location,
      ...(pickedLocation || {}),
      description,
      status: "Pending",
      date: today,
      citizenName: user ? user.name : "Citizen User",
      citizenEmail: user ? user.email : "citizen@civicfix.ai",
      image: uploadedImageDataUrl,
      imageHash,
      priority: analysis?.priority,
      possibleDuplicateOf: analysis?.duplicates.map((d) => d.id) || [],
      timeline: [
        {
          stage: "Submitted",
          date: `${today}, ${nowTime}`,
          note: "Complaint submitted via CivicFix AI Reporting Studio."
        }
      ]
    };

    complaints.unshift(newComplaint);
    localStorage.setItem("civicfix_complaints", JSON.stringify(complaints));

    showReportAlert(
      `Complaint ${newId} submitted successfully! Redirecting to live tracker...`,
      "success"
    );

    setTimeout(() => {
      window.location.href = `track-complaint.html?id=${encodeURIComponent(newId)}`;
    }, 1200);
  });
});

function showReportAlert(message, type) {
  const alertBox = document.getElementById("reportAlert");
  alertBox.className = `alert-box ${type === "error" ? "alert-error" : "alert-success"} show`;
  alertBox.innerHTML = `<i class="fa-solid ${
    type === "error" ? "fa-circle-exclamation" : "fa-circle-check"
  }"></i> ${message}`;
}
