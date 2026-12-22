/**
 * CivicFix AI - Authority / Admin Dashboard Management & Chart.js Analytics
 */

let categoryChartInstance = null;
let areaChartInstance = null;

document.addEventListener("DOMContentLoaded", () => {
  const admin = requireAuth("authority");
  if (admin) {
    const nameEl = document.getElementById("adminNameDisplay");
    if (nameEl) nameEl.textContent = admin.name;
  }

  const sidebar = document.getElementById("sidebar");
  const sidebarToggle = document.getElementById("sidebarToggle");
  if (sidebarToggle && sidebar) {
    sidebarToggle.addEventListener("click", () => sidebar.classList.toggle("open"));
  }

  refreshAuthorityDashboard();

  ["adminCategoryFilter", "adminStatusFilter", "adminDateFilter", "adminLocationFilter"].forEach(
    (id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("input", () => renderAdminTable(getFilteredComplaints()));
        el.addEventListener("change", () => renderAdminTable(getFilteredComplaints()));
      }
    }
  );

  const resetBtn = document.getElementById("resetFiltersBtn");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      document.getElementById("adminCategoryFilter").value = "All";
      document.getElementById("adminStatusFilter").value = "All";
      document.getElementById("adminDateFilter").value = "";
      document.getElementById("adminLocationFilter").value = "";
      renderAdminTable(getAllComplaints());
    });
  }
});

function getAllComplaints() {
  return JSON.parse(localStorage.getItem("civicfix_complaints")) || [];
}

function saveAllComplaints(list) {
  localStorage.setItem("civicfix_complaints", JSON.stringify(list));
}

function getFilteredComplaints() {
  const cat = document.getElementById("adminCategoryFilter").value;
  const status = document.getElementById("adminStatusFilter").value;
  const date = document.getElementById("adminDateFilter").value;
  const loc = document.getElementById("adminLocationFilter").value.trim().toLowerCase();

  return getAllComplaints().filter((item) => {
    const matchCat = cat === "All" || item.category === cat;
    const matchStatus = status === "All" || item.status === status;
    const matchDate = !date || item.date === date;
    const matchLoc =
      !loc ||
      item.location.toLowerCase().includes(loc) ||
      item.id.toLowerCase().includes(loc) ||
      item.title.toLowerCase().includes(loc);
    return matchCat && matchStatus && matchDate && matchLoc;
  });
}

function refreshAuthorityDashboard() {
  const complaints = getAllComplaints();
  updateAdminKPIs(complaints);
  renderAdminTable(getFilteredComplaints());
  renderRecentActivity(complaints);
  renderAdminCharts(complaints);
}

function updateAdminKPIs(complaints) {
  document.getElementById("adminTotal").textContent = complaints.length;
  document.getElementById("adminPending").textContent = complaints.filter(
    (c) => c.status === "Pending"
  ).length;
  document.getElementById("adminAssigned").textContent = complaints.filter(
    (c) => c.status === "Assigned" || c.status === "In Progress"
  ).length;
  document.getElementById("adminResolved").textContent = complaints.filter(
    (c) => c.status === "Resolved"
  ).length;
  document.getElementById("adminRejected").textContent = complaints.filter(
    (c) => c.status === "Rejected"
  ).length;
}

function renderAdminTable(complaints) {
  const tbody = document.getElementById("adminComplaintsBody");
  const emptyEl = document.getElementById("adminEmptyState");
  tbody.innerHTML = "";

  if (!complaints.length) {
    emptyEl.style.display = "block";
    return;
  }
  emptyEl.style.display = "none";

  const departments = [
    "Public Works & Roads",
    "Sanitation & Solid Waste",
    "Electrical & Street Lighting",
    "Water Supply & Drainage",
    "Urban Infrastructure & Civil"
  ];

  const statuses = ["Pending", "Assigned", "In Progress", "Resolved", "Rejected"];

  complaints.forEach((item) => {
    const tr = document.createElement("tr");

    const deptOptions = departments
      .map(
        (d) => `<option value="${d}" ${item.department === d ? "selected" : ""}>${d}</option>`
      )
      .join("");

    const statusOptions = statuses
      .map((s) => `<option value="${s}" ${item.status === s ? "selected" : ""}>${s}</option>`)
      .join("");

    tr.innerHTML = `
      <td>
        <span class="ticket-id">${item.id}</span>
        <div style="font-size: 0.78rem; color: var(--text-muted);">${item.date}</div>
      </td>
      <td>
        <strong>${item.title}</strong>
        <div style="font-size: 0.8rem; color: var(--accent-cyan);">${item.category}</div>
        ${item.priority ? `<div style="font-size: 0.8rem;" title="${item.priority.reasons.join(", ")}">Priority: <strong>${item.priority.level}</strong> (${item.priority.score}/100)</div>` : ""}
        ${item.possibleDuplicateOf?.length ? `<div style="font-size: 0.8rem;">Possible duplicate of ${item.possibleDuplicateOf.join(", ")}</div>` : ""}
      </td>
      <td>${item.location}</td>
      <td>
        <select class="form-control no-icon dept-select" data-id="${item.id}" style="padding: 8px 10px; font-size: 0.84rem; min-width: 190px;">
          ${deptOptions}
        </select>
      </td>
      <td>
        <select class="form-control no-icon status-select" data-id="${item.id}" style="padding: 8px 10px; font-size: 0.84rem; min-width: 135px;">
          ${statusOptions}
        </select>
      </td>
      <td>
        <a href="track-complaint.html?id=${encodeURIComponent(item.id)}" class="btn btn-glass btn-sm">
          Track
        </a>
      </td>
    `;
    tbody.appendChild(tr);
  });

  document.querySelectorAll(".dept-select").forEach((sel) => {
    sel.addEventListener("change", (e) => {
      const id = e.target.dataset.id;
      const newDept = e.target.value;
      updateComplaintRecord(id, { department: newDept }, `Assigned to ${newDept}.`);
    });
  });

  document.querySelectorAll(".status-select").forEach((sel) => {
    sel.addEventListener("change", (e) => {
      const id = e.target.dataset.id;
      const newStatus = e.target.value;
      updateComplaintRecord(
        id,
        { status: newStatus },
        `Status updated to "${newStatus}" by Municipal Command.`
      );
    });
  });
}

function updateComplaintRecord(id, updates, timelineNote) {
  const list = getAllComplaints();
  const idx = list.findIndex((c) => c.id === id);
  if (idx === -1) return;

  list[idx] = { ...list[idx], ...updates };

  const now = new Date();
  const stamp = `${now.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric"
  })}, ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;

  list[idx].timeline = list[idx].timeline || [];
  list[idx].timeline.push({
    stage: updates.status || "Assigned",
    date: stamp,
    note: timelineNote
  });

  saveAllComplaints(list);
  refreshAuthorityDashboard();

  const toast = document.getElementById("adminToast");
  if (toast) {
    toast.className = "alert-box alert-success show";
    toast.innerHTML = `<i class="fa-solid fa-circle-check"></i> Updated <strong>${id}</strong>: ${timelineNote}`;
    setTimeout(() => toast.classList.remove("show"), 3200);
  }
}

function renderRecentActivity(complaints) {
  const container = document.getElementById("recentActivityList");
  if (!container) return;

  const events = [];
  complaints.forEach((c) => {
    const latest = (c.timeline || [])[c.timeline.length - 1];
    if (latest) {
      events.push({ id: c.id, title: c.title, stage: latest.stage, date: latest.date, note: latest.note });
    }
  });

  container.innerHTML = events
    .slice(0, 5)
    .map(
      (ev) => `
      <div style="padding: 12px 0; border-bottom: 1px solid rgba(248,250,252,0.07);">
        <div style="display: flex; justify-content: space-between; font-size: 0.84rem;">
          <span class="ticket-id">${ev.id}</span>
          <span style="color: var(--text-muted);">${ev.date}</span>
        </div>
        <div style="font-weight: 600; font-size: 0.92rem; margin: 3px 0;">${ev.title}</div>
        <div style="font-size: 0.82rem; color: var(--text-muted);">${ev.note}</div>
      </div>
    `
    )
    .join("");
}

function renderAdminCharts(complaints) {
  const catCanvas = document.getElementById("categoryChart");
  const areaCanvas = document.getElementById("areaChart");
  if (!catCanvas || !areaCanvas || typeof Chart === "undefined") return;

  const catCounts = {};
  complaints.forEach((c) => {
    catCounts[c.category] = (catCounts[c.category] || 0) + 1;
  });

  if (categoryChartInstance) categoryChartInstance.destroy();
  categoryChartInstance = new Chart(catCanvas, {
    type: "doughnut",
    data: {
      labels: Object.keys(catCounts),
      datasets: [
        {
          data: Object.values(catCounts),
          backgroundColor: ["#3B82F6", "#22D3EE", "#8B5CF6", "#10B981", "#F59E0B"],
          borderColor: "#0B1020",
          borderWidth: 2
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "bottom",
          labels: { color: "#F8FAFC", padding: 14, font: { family: "Plus Jakarta Sans" } }
        }
      }
    }
  });

  const wardCounts = {};
  complaints.forEach((c) => {
    const wardMatch = c.location.match(/Ward\s*\d+/i);
    const label = wardMatch ? wardMatch[0] : c.location.split(",")[0];
    wardCounts[label] = (wardCounts[label] || 0) + 1;
  });

  if (areaChartInstance) areaChartInstance.destroy();
  areaChartInstance = new Chart(areaCanvas, {
    type: "bar",
    data: {
      labels: Object.keys(wardCounts),
      datasets: [
        {
          label: "Complaints Logged",
          data: Object.values(wardCounts),
          backgroundColor: "rgba(34, 211, 238, 0.65)",
          borderColor: "#22D3EE",
          borderWidth: 1,
          borderRadius: 8
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { ticks: { color: "#94A3B8" }, grid: { display: false } },
        y: {
          beginAtZero: true,
          ticks: { color: "#94A3B8", stepSize: 1 },
          grid: { color: "rgba(248, 250, 252, 0.06)" }
        }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });
}
