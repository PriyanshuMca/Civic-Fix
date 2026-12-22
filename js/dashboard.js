/**
 * CivicFix AI - Citizen Dashboard Logic, Filtering & Detail Modal
 */

document.addEventListener("DOMContentLoaded", () => {
  const user = requireAuth("citizen");
  if (!user) return;

  const firstName = user.name.split(" ")[0];
  document.getElementById("welcomeFirstName").textContent = firstName;
  document.getElementById("userNameDisplay").textContent = user.name;
  document.getElementById("userWardDisplay").textContent = `Citizen • ${user.ward || "Smart Ward"}`;

  const sidebar = document.getElementById("sidebar");
  const sidebarToggle = document.getElementById("sidebarToggle");
  if (sidebarToggle && sidebar) {
    sidebarToggle.addEventListener("click", () => sidebar.classList.toggle("open"));
  }

  const allComplaints = JSON.parse(localStorage.getItem("civicfix_complaints")) || [];

  const userComplaints = allComplaints.filter(
    (c) => c.citizenEmail === user.email || user.email === "citizen@civicfix.ai"
  );

  updateCitizenStats(userComplaints);
  renderCitizenTable(userComplaints);

  const searchInput = document.getElementById("citizenSearchInput");
  const statusFilter = document.getElementById("citizenStatusFilter");

  const applyFilters = () => {
    const query = searchInput.value.trim().toLowerCase();
    const status = statusFilter.value;

    const filtered = userComplaints.filter((item) => {
      const matchesQuery =
        item.id.toLowerCase().includes(query) ||
        item.title.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        item.location.toLowerCase().includes(query);

      const matchesStatus = status === "All" || item.status === status;
      return matchesQuery && matchesStatus;
    });

    renderCitizenTable(filtered);
  };

  searchInput.addEventListener("input", applyFilters);
  statusFilter.addEventListener("change", applyFilters);

  const modal = document.getElementById("detailModal");
  document.getElementById("closeModalBtn").addEventListener("click", () => {
    modal.classList.remove("open");
  });
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.remove("open");
  });
});

function updateCitizenStats(complaints) {
  document.getElementById("statTotal").textContent = complaints.length;
  document.getElementById("statPending").textContent = complaints.filter(
    (c) => c.status === "Pending"
  ).length;
  document.getElementById("statProgress").textContent = complaints.filter(
    (c) => c.status === "In Progress" || c.status === "Assigned"
  ).length;
  document.getElementById("statResolved").textContent = complaints.filter(
    (c) => c.status === "Resolved"
  ).length;
}

function getStatusBadgeHTML(status) {
  const map = {
    Pending: "status-pending",
    Assigned: "status-assigned",
    "In Progress": "status-progress",
    Resolved: "status-resolved",
    Rejected: "status-rejected"
  };
  const cls = map[status] || "status-pending";
  return `<span class="badge-status ${cls}">${status}</span>`;
}

function renderCitizenTable(complaints) {
  const tbody = document.getElementById("citizenComplaintsBody");
  const emptyState = document.getElementById("citizenEmptyState");

  tbody.innerHTML = "";

  if (!complaints.length) {
    emptyState.style.display = "block";
    return;
  }

  emptyState.style.display = "none";

  complaints.forEach((item) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><span class="ticket-id">${item.id}</span></td>
      <td>
        <strong>${item.title}</strong>
        <div style="font-size: 0.8rem; color: var(--text-muted);">${item.category}</div>
      </td>
      <td>${item.location}</td>
      <td>${item.date}</td>
      <td>${getStatusBadgeHTML(item.status)}</td>
      <td>
        <button type="button" class="btn btn-glass btn-sm view-detail-btn" data-id="${item.id}">
          View Details
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  document.querySelectorAll(".view-detail-btn").forEach((btn) => {
    btn.addEventListener("click", () => openComplaintModal(btn.dataset.id));
  });
}

function openComplaintModal(complaintId) {
  const allComplaints = JSON.parse(localStorage.getItem("civicfix_complaints")) || [];
  const item = allComplaints.find((c) => c.id === complaintId);
  if (!item) return;

  document.getElementById("modalTicketId").textContent = item.id;
  document.getElementById("modalTitle").textContent = item.title;
  document.getElementById("modalStatusBadge").innerHTML = getStatusBadgeHTML(item.status);
  document.getElementById("modalImage").src = item.image;
  document.getElementById("modalDescription").textContent = item.description;
  document.getElementById("modalCategory").textContent = item.category;
  document.getElementById("modalDepartment").textContent = item.department;
  document.getElementById("modalLocation").textContent = item.location;
  document.getElementById("modalDate").textContent = item.date;
  document.getElementById("modalTrackLink").href = `track-complaint.html?id=${encodeURIComponent(item.id)}`;

  const timelineEl = document.getElementById("modalTimeline");
  timelineEl.innerHTML = (item.timeline || [])
    .map(
      (step) => `
      <div class="mini-timeline-item">
        <strong style="font-size: 0.9rem;">${step.stage}</strong>
        <span style="font-size: 0.78rem; color: var(--accent-cyan); margin-left: 8px;">${step.date}</span>
        <p style="font-size: 0.84rem; color: var(--text-muted);">${step.note}</p>
      </div>
    `
    )
    .join("");

  document.getElementById("detailModal").classList.add("open");
}
