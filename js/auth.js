/**
 * CivicFix AI - Role-Based Authentication & Session Management (Backend Connected)
 */

const API_BASE_URL = "http://localhost:5000/api/auth";
const AUTH_SESSION_KEY = "civicfix_session";
const AUTH_TOKEN_KEY = "civicfix_token";

function getCurrentUser() {
  const raw = localStorage.getItem(AUTH_SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

function setCurrentUser(user, token = null) {
  localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(user));
  if (token) {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  }
}

function logoutUser() {
  localStorage.removeItem(AUTH_SESSION_KEY);
  localStorage.removeItem(AUTH_TOKEN_KEY);
  window.location.href = "login.html";
}

function requireAuth(expectedRole = null) {
  const user = getCurrentUser();
  const token = getAuthToken();

  if (!user || !token) {
    window.location.href = "login.html";
    return null;
  }

  const userRole = String(user.role || "citizen").toLowerCase();
  const isAuthorityAccount =
    userRole === "authority" || userRole === "admin" || userRole === "staff";

  if (expectedRole === "authority" && !isAuthorityAccount) {
    window.location.href = "citizen-dashboard.html";
  } else if (expectedRole === "citizen" && isAuthorityAccount) {
    window.location.href = "admin-dashboard.html";
  }

  return user;
}

function showAlert(alertBox, type, message) {
  if (!alertBox) return;
  const icon = type === "success" ? "fa-circle-check" : "fa-circle-exclamation";
  alertBox.className = `alert-box alert-${type} show`;
  alertBox.innerHTML = `<i class="fa-solid ${icon}"></i> ${message}`;
}

document.addEventListener("DOMContentLoaded", () => {
  const roleTabs = document.querySelectorAll(".role-tab");
  const deptGroup = document.getElementById("deptGroup");
  const wardGroup = document.getElementById("wardGroup");
  const regWardInput = document.getElementById("regWard");
  const regDeptInput = document.getElementById("regDept");

  const activeTab = document.querySelector(".role-tab.active");
  let selectedRole = (activeTab?.dataset?.role || "citizen").toLowerCase();

  function updateRoleUI() {
    const isAuthority = selectedRole === "authority";
    if (deptGroup) deptGroup.style.display = isAuthority ? "block" : "none";
    if (wardGroup) wardGroup.style.display = isAuthority ? "none" : "block";
    if (regWardInput) regWardInput.required = !isAuthority;
    if (regDeptInput) regDeptInput.required = isAuthority;
  }

  updateRoleUI();

  roleTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      roleTabs.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      selectedRole = (tab.dataset.role || "citizen").toLowerCase();
      updateRoleUI();
    });
  });

  // LOGIN
  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("loginEmail").value.trim().toLowerCase();
      const password = document.getElementById("loginPassword").value;
      const alertBox = document.getElementById("authAlert");

      try {
        const res = await fetch(`${API_BASE_URL}/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password })
        });

        const data = await res.json();
        if (!res.ok) {
          showAlert(alertBox, "error", data.message || "Invalid credentials.");
          return;
        }

        const userRole = String(data.user?.role || "citizen").toLowerCase();
        const isAuthorityAccount =
          userRole === "authority" || userRole === "admin" || userRole === "staff";

        if (selectedRole === "authority" && !isAuthorityAccount) {
          showAlert(alertBox, "error", "This account is not registered as an authority.");
          return;
        }
        if (selectedRole === "citizen" && isAuthorityAccount) {
          showAlert(
            alertBox,
            "error",
            "Please switch to the Authority tab to log in with this account."
          );
          return;
        }

        setCurrentUser(data.user, data.token);
        window.location.href = isAuthorityAccount
          ? "admin-dashboard.html"
          : "citizen-dashboard.html";
      } catch (_) {
        showAlert(
          alertBox,
          "error",
          "Cannot reach backend server. Make sure Node/Express is running."
        );
      }
    });
  }

  // DEMO BUTTONS (fill credentials and submit)
  const demoCitizenBtn = document.getElementById("demoCitizenBtn");
  if (demoCitizenBtn) {
    demoCitizenBtn.addEventListener("click", () => {
      const emailInput = document.getElementById("loginEmail");
      const passInput = document.getElementById("loginPassword");
      if (emailInput && passInput) {
        emailInput.value = "citizen@civicfix.ai";
        passInput.value = "password123";
        selectedRole = "citizen";
        updateRoleUI();
        loginForm?.requestSubmit();
      }
    });
  }

  const demoAdminBtn = document.getElementById("demoAdminBtn");
  if (demoAdminBtn) {
    demoAdminBtn.addEventListener("click", () => {
      const emailInput = document.getElementById("loginEmail");
      const passInput = document.getElementById("loginPassword");
      if (emailInput && passInput) {
        emailInput.value = "admin@civicfix.ai";
        passInput.value = "password123";
        selectedRole = "authority";
        updateRoleUI();
        loginForm?.requestSubmit();
      }
    });
  }

  // REGISTER / SIGNUP
  const registerForm = document.getElementById("registerForm");
  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("regName").value.trim();
      const email = document.getElementById("regEmail").value.trim().toLowerCase();
      const password = document.getElementById("regPassword").value;
      const ward = regWardInput?.value.trim() || "Central Ward 01";
      const department = regDeptInput?.value || "Public Works & Roads";
      const alertBox = document.getElementById("authAlert");

      if (password.length < 6) {
        showAlert(alertBox, "error", "Password must be at least 6 characters.");
        return;
      }

      try {
        const res = await fetch(`${API_BASE_URL}/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            email,
            password,
            role: selectedRole,
            department: selectedRole === "authority" ? department : "",
            ward: selectedRole === "citizen" ? ward : ""
          })
        });

        const data = await res.json();
        if (!res.ok) {
          showAlert(alertBox, "error", data.message || "Registration failed.");
          return;
        }

        setCurrentUser(data.user, data.token);
        showAlert(alertBox, "success", "Account created! Redirecting to your dashboard...");

        const userRole = String(data.user?.role || selectedRole).toLowerCase();
        const isAuthorityAccount =
          userRole === "authority" || userRole === "admin" || userRole === "staff";

        setTimeout(() => {
          window.location.href = isAuthorityAccount
            ? "admin-dashboard.html"
            : "citizen-dashboard.html";
        }, 900);
      } catch (_) {
        showAlert(
          alertBox,
          "error",
          "Cannot reach backend server. Make sure Node/Express is running."
        );
      }
    });
  }

  document.querySelectorAll(".logout-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      logoutUser();
    });
  });
});