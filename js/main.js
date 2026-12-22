/**
 * CivicFix AI - Core UI Interactions, Counters & Demo Data Initialization
 */

document.addEventListener("DOMContentLoaded", () => {
  seedDemoData();
  initNavbar();
  initScrollReveal();
  initCounters();
});

function seedDemoData() {
  if (!localStorage.getItem("civicfix_complaints")) {
    const initialComplaints = [
      {
        id: "CF-2026-101",
        title: "Deep Pothole near MG Road Junction",
        category: "Road Damage & Potholes",
        department: "Public Works & Roads",
        location: "MG Road, Sector 14, Ward 08",
        description: "Large crater on the left lane causing severe traffic bottlenecks during peak hours.",
        status: "In Progress",
        date: "2026-11-15",
        citizenName: "Aarav Sharma",
        citizenEmail: "citizen@civicfix.ai",
        image: "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=800&q=80",
        timeline: [
          { stage: "Submitted", date: "Nov 15, 09:20 AM", note: "Issue reported via CivicFix Web Portal." },
          { stage: "Verified", date: "Nov 15, 09:45 AM", note: "Photo & GPS coordinates verified." },
          { stage: "Assigned", date: "Nov 15, 11:10 AM", note: "Assigned to Public Works & Roads Dept." },
          { stage: "In Progress", date: "Nov 16, 02:30 PM", note: "Asphalt repair crew dispatched to site." }
        ]
      },
      {
        id: "CF-2026-102",
        title: "Overflowing Garbage Bin Behind Central Market",
        category: "Garbage & Sanitation",
        department: "Sanitation & Solid Waste",
        location: "Central Market Block C, Ward 12",
        description: "Uncollected municipal waste spilling onto the pedestrian walkway for two days.",
        status: "Resolved",
        date: "2026-11-12",
        citizenName: "Aarav Sharma",
        citizenEmail: "citizen@civicfix.ai",
        image: "https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=800&q=80",
        timeline: [
          { stage: "Submitted", date: "Nov 12, 08:15 AM", note: "Citizen uploaded photo report." },
          { stage: "Verified", date: "Nov 12, 08:30 AM", note: "Categorized under Sanitation." },
          { stage: "Assigned", date: "Nov 12, 09:00 AM", note: "Routed to Zone-3 Sanitation Supervisor." },
          { stage: "In Progress", date: "Nov 12, 11:40 AM", note: "Compactor truck arrived at Block C." },
          { stage: "Resolved", date: "Nov 12, 01:15 PM", note: "Area cleared and sanitized." }
        ]
      },
      {
        id: "CF-2026-103",
        title: "Flickering & Dead LED Streetlights",
        category: "Broken Streetlights",
        department: "Electrical & Street Lighting",
        location: "Green Park Avenue, Ward 04",
        description: "Four consecutive streetlamp poles are non-functional, making the stretch dark at night.",
        status: "Assigned",
        date: "2026-11-17",
        citizenName: "Priya Verma",
        citizenEmail: "priya@civicfix.ai",
        image: "https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=800&q=80",
        timeline: [
          { stage: "Submitted", date: "Nov 17, 07:45 PM", note: "Reported during evening commute." },
          { stage: "Verified", date: "Nov 18, 09:10 AM", note: "Pole IDs #GP-14 to #GP-17 logged." },
          { stage: "Assigned", date: "Nov 18, 10:30 AM", note: "Assigned to Electrical Maintenance Unit." }
        ]
      },
      {
        id: "CF-2026-104",
        title: "Main Pipeline Water Leakage",
        category: "Water Leakage",
        department: "Water Supply & Drainage",
        location: "Shastri Nagar Crossroad, Ward 19",
        description: "Continuous clean water leakage from underground valve causing waterlogging.",
        status: "Pending",
        date: "2026-11-19",
        citizenName: "Aarav Sharma",
        citizenEmail: "citizen@civicfix.ai",
        image: "https://images.unsplash.com/photo-1584467541268-b040f83be3fd?auto=format&fit=crop&w=800&q=80",
        timeline: [
          { stage: "Submitted", date: "Nov 19, 10:05 AM", note: "Awaiting municipal desk verification." }
        ]
      }
    ];

    localStorage.setItem("civicfix_complaints", JSON.stringify(initialComplaints));
  }
}

function initNavbar() {
  const navbar = document.getElementById("navbar");
  const mobileToggle = document.getElementById("mobileToggle");
  const navLinks = document.getElementById("navLinks");

  if (navbar) {
    window.addEventListener("scroll", () => {
      navbar.classList.toggle("scrolled", window.scrollY > 30);
    });
  }

  if (mobileToggle && navLinks) {
    mobileToggle.addEventListener("click", () => {
      navLinks.classList.toggle("open");
      const icon = mobileToggle.querySelector("i");
      icon.classList.toggle("fa-bars");
      icon.classList.toggle("fa-xmark");
    });

    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        navLinks.classList.remove("open");
        const icon = mobileToggle.querySelector("i");
        icon.classList.add("fa-bars");
        icon.classList.remove("fa-xmark");
      });
    });
  }
}

function initScrollReveal() {
  const revealElements = document.querySelectorAll(".reveal");
  if (!revealElements.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.14 }
  );

  revealElements.forEach((el) => observer.observe(el));
}

function initCounters() {
  const counters = document.querySelectorAll(".counter");
  if (!counters.length) return;

  const animateCounter = (counter) => {
    const target = Number(counter.getAttribute("data-target"));
    const suffix = counter.getAttribute("data-suffix") || "+";
    const duration = 1800;
    const startTime = performance.now();

    const update = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const currentVal = Math.floor(easeOut * target);

      counter.textContent = currentVal.toLocaleString() + suffix;

      if (progress < 1) {
        requestAnimationFrame(update);
      } else {
        counter.textContent = target.toLocaleString() + suffix;
      }
    };

    requestAnimationFrame(update);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.4 }
  );

  counters.forEach((counter) => observer.observe(counter));
}
