const $ = (id) => document.getElementById(id);

function parsePlaceId(value) {
  const input = value.trim();
  if (/^\d+$/.test(input)) return input;
  try {
    const url = new URL(input);
    const match = url.pathname.match(/\/games\/(\d+)/i);
    if (match) return match[1];
  } catch {}
  return null;
}

async function checkEngine() {
  try {
    const response = await fetch("/vendor/webblox/engine/WebClient.metadata.json", { method: "HEAD" });
    const ready = response.ok;
    $("launcher-status").textContent = ready
      ? "WebClient files detected. Enter a place ID to continue."
      : "Engine not installed yet. Run npm run fetch:vendor.";
    return ready;
  } catch {
    $("launcher-status").textContent = "Could not check engine files. Start the local server and try again.";
    return false;
  }
}

$("launch-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const placeId = parsePlaceId($("place-input").value);
  if (!placeId) {
    $("launcher-status").textContent = "That doesn't look like a Roblox game link or numeric place ID.";
    return;
  }
  const ready = await checkEngine();
  if (!ready) return;
  // A top-level navigation is required for cross-origin isolation. Never embed this player in an iframe.
  location.href = `/player.html?placeId=${encodeURIComponent(placeId)}`;
});

checkEngine();