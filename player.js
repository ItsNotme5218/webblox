const params = new URLSearchParams(location.search);
const placeId = params.get("placeId");
const engineBase = new URL("/vendor/webblox/engine/", location.origin).href;

if (!placeId || !/^\d+$/.test(placeId)) {
  location.replace("/");
} else {
  document.title = `Webblox · ${placeId}`;
  window.__wasmLoaderContext = {
    engineBase,
    channel: null,
    server: "prod"
  };

  const status = document.getElementById("status");
  const script = document.createElement("script");
  script.src = `${engineBase}WasmPlayer.js`;
  script.async = true;
  script.onload = () => {
    status.textContent = "WebClient loader downloaded. Waiting for engine initialization…";
  };
  script.onerror = () => {
    status.textContent = "Could not load WasmPlayer.js. Run npm run fetch:vendor.";
  };
  document.head.appendChild(script);
}