/* Civic map, heatmap and analytics */
const STATUS_COLORS = { Pending: "#F59E0B", Assigned: "#8B5CF6", "In Progress": "#22D3EE", Resolved: "#10B981", Rejected: "#EF4444" };

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const areaOf = (c) => (c.location.match(/Ward\s*\d+/i) || [c.location.split(",")[0]])[0].trim();

// Timeline stamps look like "Nov 12, 08:15 AM" or "2026-12-21, 10:05 AM"
function parseStamp(text, year) {
  const t = String(text).match(/(\d{1,2}):(\d{2})\s*([ap])?/i);
  const iso = String(text).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const short = String(text).match(/^([A-Z][a-z]{2}) (\d{1,2})/);
  if (!t || (!iso && !short)) return null;
  let hour = Number(t[1]);
  if (t[3]) hour = (hour % 12) + (t[3].toLowerCase() === "p" ? 12 : 0);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3], hour, +t[2]);
  const month = "JanFebMarAprMayJunJulAugSepOctNovDec".indexOf(short[1]) / 3;
  return new Date(year, month, +short[2], hour, +t[2]);
}

function resolutionHours(c) {
  if (c.status !== "Resolved" || !c.timeline?.length) return null;
  const done = [...c.timeline].reverse().find((s) => s.stage === "Resolved");
  if (!done) return null;
  const year = Number(c.date.slice(0, 4));
  const start = parseStamp(c.timeline[0].date, year);
  const end = parseStamp(done.date, year);
  if (!start || !end) return null;
  if (end < start) end.setFullYear(end.getFullYear() + 1);
  return (end - start) / 36e5;
}

const average = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const formatHours = (h) => (h === null ? "No data" : h < 48 ? `${h.toFixed(1)} hrs` : `${(h / 24).toFixed(1)} days`);

function countBy(list, key) {
  return list.reduce((acc, item) => ((acc[key(item)] = (acc[key(item)] || 0) + 1), acc), {});
}

document.addEventListener("DOMContentLoaded", () => {
  const all = JSON.parse(localStorage.getItem("civicfix_complaints")) || [];
  const categorySelect = document.getElementById("mapCategory");
  const statusSelect = document.getElementById("mapStatus");
  [...new Set(all.map((c) => c.category))].forEach((v) => categorySelect.add(new Option(v, v)));
  Object.keys(STATUS_COLORS).forEach((v) => statusSelect.add(new Option(v, v)));

  let map, markers, heat;
  if (typeof L !== "undefined") {
    map = createBaseMap("civicMap");
    markers = L.layerGroup().addTo(map);
    const overlays = { "Complaint pins": markers };
    if (L.heatLayer) {
      heat = L.heatLayer([], { radius: 35, blur: 25, minOpacity: 0.4 }).addTo(map);
      overlays.Heatmap = heat;
    }
    L.control.layers(null, overlays, { collapsed: false }).addTo(map);
  }

  const charts = {};
  function drawChart(id, counts, horizontal) {
    if (typeof Chart === "undefined") return;
    charts[id]?.destroy();
    charts[id] = new Chart(document.getElementById(id), {
      type: "bar",
      data: { labels: Object.keys(counts), datasets: [{ data: Object.values(counts), backgroundColor: "#22D3EE" }] },
      options: {
        indexAxis: horizontal ? "y" : "x",
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, ticks: { color: "#94A3B8", precision: 0 } },
          y: { beginAtZero: true, ticks: { color: "#94A3B8", precision: 0 } }
        }
      }
    });
  }

  function render() {
    const list = all.filter(
      (c) =>
        (categorySelect.value === "All" || c.category === categorySelect.value) &&
        (statusSelect.value === "All" || c.status === statusSelect.value)
    );
    const located = list.filter(getCoords);

    if (map) {
      markers.clearLayers();
      located.forEach((c) => {
        const [lat, lng] = getCoords(c);
        L.circleMarker([lat, lng], { radius: 10, color: "#0B1020", weight: 2, fillColor: STATUS_COLORS[c.status], fillOpacity: 0.95, bubblingMouseEvents: false })
          .bindPopup(
            `<strong>${esc(c.title)}</strong><br>${esc(c.category)}<br>${esc(c.status)}<br>${esc(c.location)}<br>` +
              `<a href="https://www.google.com/maps/search/?api=1&query=${lat},${lng}" target="_blank" rel="noopener">Open in Google Maps</a> | ` +
              `<a href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}" target="_blank" rel="noopener">Directions</a>`
          )
          .addTo(markers);
      });
      heat?.setLatLngs(located.map((c) => [...getCoords(c), 1]));
      if (located.length) map.fitBounds(L.latLngBounds(located.map(getCoords)), { padding: [40, 40], maxZoom: 15 });
    }

    document.getElementById("mapNote").textContent =
      `${located.length} of ${list.length} complaints shown on the map. Complaints without a GPS pin are still counted below.`;

    const times = list.map(resolutionHours).filter((h) => h !== null);
    document.getElementById("avgTime").textContent = formatHours(average(times));
    drawChart("wardChart", countBy(list, areaOf));
    drawChart("catChart", countBy(list, (c) => c.category), true);

    const byCategory = [...new Set(list.map((c) => c.category))].map((cat) => {
      const t = list.filter((c) => c.category === cat).map(resolutionHours).filter((h) => h !== null);
      return `<tr><td>${esc(cat)}</td><td>${formatHours(average(t))}</td><td>${t.length}</td></tr>`;
    });
    document.getElementById("timeBody").innerHTML = byCategory.join("");

    // Recurring = same category reported 2+ times in the same ward/area
    const repeats = Object.entries(countBy(list, (c) => `${areaOf(c)}: ${c.category}`))
      .filter(([, n]) => n > 1)
      .sort((a, b) => b[1] - a[1]);
    document.getElementById("recurring").innerHTML = repeats.length
      ? repeats.map(([name, n]) => `<li>${esc(name)} (${n} complaints)</li>`).join("")
      : "<li>No repeat problems yet. An area appears here after 2 complaints of the same category.</li>";
  }

  categorySelect.addEventListener("change", render);
  statusSelect.addEventListener("change", render);
  document.getElementById("sidebarToggle").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
  render();
});
