/* GPS + click-to-pin on the report page */
let pickedLocation = null;

document.addEventListener("DOMContentLoaded", () => {
  const status = document.getElementById("gpsStatus");
  const button = document.getElementById("gpsBtn");
  if (typeof L === "undefined") {
    status.textContent = "Map could not load. Check your internet connection.";
    return;
  }
  const map = createBaseMap("pickerMap");
  let marker = null;

  function setPin(lat, lng, message) {
    pickedLocation = { lat: +lat.toFixed(6), lng: +lng.toFixed(6) };
    if (!marker) {
      marker = L.marker([lat, lng], { draggable: true }).addTo(map);
      marker.on("dragend", () => {
        const p = marker.getLatLng();
        map.placeTools.pick(p.lat, p.lng);
      });
    } else marker.setLatLng([lat, lng]);
    status.textContent = `${message}: ${pickedLocation.lat}, ${pickedLocation.lng}`;
  }

  // search result, map click or "My location": move the pin and fill the name
  const locationInput = document.getElementById("issueLocation");
  map.on("placepicked", ({ lat, lng, name }) => {
    setPin(lat, lng, "Location filled");
    // keep a ward number the citizen already typed, for ward-wise analytics
    const ward = locationInput.value.match(/Ward\s*\d+/i);
    let text = `${name || "Pinned location"} (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
    if (ward && !/Ward\s*\d+/i.test(text)) text += `, ${ward[0]}`;
    locationInput.value = text;
  });

  button.addEventListener("click", () => {
    if (!navigator.geolocation) {
      status.textContent = "GPS is not supported. Click the map to place a pin.";
      return;
    }
    status.textContent = "Finding your location...";
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        map.setView([latitude, longitude], 17);
        setPin(latitude, longitude, `GPS (within ${Math.round(accuracy)} m)`);
        locationInput.value = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`; // shown until the name arrives
        map.placeTools.pick(latitude, longitude);
      },
      () => (status.textContent = "Could not get GPS. Allow location access or click the map."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
});
