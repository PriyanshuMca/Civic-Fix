/* CivicFix AI - shared location helpers */
const DEFAULT_CENTER = [28.9845, 77.7064]; // Meerut

// Approximate demo points for the 4 sample complaints (not surveyed locations)
const DEMO_COORDS = {
  "CF-2026-101": [28.9931, 77.7085],
  "CF-2026-102": [28.9790, 77.6950],
  "CF-2026-103": [28.9702, 77.7218],
  "CF-2026-104": [28.9985, 77.6890]
};

function getCoords(c) {
  if (Number.isFinite(c.lat) && Number.isFinite(c.lng)) return [c.lat, c.lng];
  // fall back only for the untouched sample records
  return DEMO_COORDS[c.id] && c.date.startsWith("2026-11") ? DEMO_COORDS[c.id] : null;
}

function createBaseMap(elementId, zoom = 13) {
  const map = L.map(elementId).setView(DEFAULT_CENTER, zoom);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  map.placeTools = addPlaceTools(map);
  return map;
}

/* Place search, current location and place names (OpenStreetMap Nominatim).
   Nominatim's free service allows light use only (max 1 request/sec, no autocomplete),
   so we search only on Enter / button press. */
const NOMINATIM = "https://nominatim.openstreetmap.org";
let lastRequest = 0;

async function nominatim(path) {
  const wait = Math.max(0, lastRequest + 1100 - Date.now());
  lastRequest = Date.now() + wait;
  await new Promise((r) => setTimeout(r, wait));
  const res = await fetch(`${NOMINATIM}${path}&format=jsonv2&accept-language=en`);
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

function addPlaceTools(map) {
  const control = L.control({ position: "topright" });
  let box, input, results, pin;
  let latest = 0; // ignore replies from older actions

  function say(text) {
    results.textContent = text;
  }

  function showPlace(lat, lng, name) {
    if (!pin) pin = L.marker([lat, lng]).addTo(map);
    pin.setLatLng([lat, lng]);
    const label = document.createElement("div");
    label.textContent = name;
    const link = document.createElement("a");
    link.href = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Open in Google Maps";
    label.append(document.createElement("br"), link);
    pin.unbindPopup().bindPopup(label).openPopup();
  }

  async function pick(lat, lng, name) {
    const id = ++latest;
    say("");
    if (!name) {
      showPlace(lat, lng, "Finding place name...");
      try {
        name = (await nominatim(`/reverse?lat=${lat}&lon=${lng}`)).display_name;
      } catch {
        name = null;
      }
      if (id !== latest) return;
    }
    showPlace(lat, lng, name || "Place name not available");
    map.fire("placepicked", { lat, lng, name: name || "" });
  }

  async function search() {
    const query = input.value.trim();
    if (!query) return;
    const id = ++latest;
    say("Searching...");
    try {
      const places = await nominatim(`/search?q=${encodeURIComponent(query)}&limit=5`);
      if (id !== latest) return;
      say(places.length ? "" : "No place found. Try adding the city name.");
      places.forEach((p) => {
        const item = document.createElement("button");
        item.type = "button";
        item.textContent = p.display_name;
        item.style.cssText = "display:block;width:100%;text-align:left;padding:6px;border:0;border-top:1px solid #ddd;background:#fff;color:#111;cursor:pointer;";
        item.onclick = () => {
          map.setView([+p.lat, +p.lon], 16);
          pick(+p.lat, +p.lon, p.display_name);
        };
        results.append(item);
      });
    } catch {
      say("Search failed. Check your internet and try again.");
    }
  }

  function locate() {
    if (!navigator.geolocation) return say("GPS is not supported in this browser.");
    say("Finding your location...");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        map.setView([coords.latitude, coords.longitude], 17);
        pick(coords.latitude, coords.longitude);
      },
      () => say("Could not get location. Allow location access in the browser."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  control.onAdd = () => {
    box = L.DomUtil.create("div", "leaflet-bar");
    box.style.cssText = "background:#fff;color:#111;padding:6px;width:min(260px,70vw);";
    box.innerHTML =
      '<input type="search" placeholder="Search any place" aria-label="Search any place" style="width:100%;padding:6px;">' +
      '<button type="button" data-a="search">Search</button> <button type="button" data-a="locate">My location</button>' +
      '<div aria-live="polite" style="max-height:150px;overflow:auto;"></div>';
    input = box.querySelector("input");
    results = box.querySelector("div");
    box.querySelector('[data-a="search"]').onclick = search;
    box.querySelector('[data-a="locate"]').onclick = locate;
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault(); // do not submit the complaint form
        search();
      }
    });
    L.DomEvent.disableClickPropagation(box);
    L.DomEvent.disableScrollPropagation(box);
    return box;
  };
  control.addTo(map);
  map.on("click", (e) => pick(e.latlng.lat, e.latlng.lng));
  return { pick };
}
