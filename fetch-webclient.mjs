import { mkdir, writeFile, stat, access, rename } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public", "vendor", "webblox", "engine");
const CORE = ["WasmPlayer.js", "WebClient.js", "WebClient.wasm", "WebClient.metadata.json", "audio-processor-fast.js"];
const coreOnly = process.argv.includes("--core-only");
const concurrency = Math.max(1, Math.min(8, Number(process.env.DOWNLOAD_CONCURRENCY || 4)));

async function getJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": "Webblox-vendor-fetcher/0.1" } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${url}`);
  return res.json();
}
async function download(url, destination) {
  await mkdir(path.dirname(destination), { recursive: true });
  try {
    const s = await stat(destination);
    if (s.size > 0) return "exists";
  } catch {}
  const res = await fetch(url, { headers: { "User-Agent": "Webblox-vendor-fetcher/0.1" } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${url}`);
  const tmp = `${destination}.part`;
  const bytes = Buffer.from(await res.arrayBuffer());
  await writeFile(tmp, bytes);
  await rename(tmp, destination);
  return bytes.length;
}

console.log("Resolving current Roblox WebClientApp version…");
const versionInfo = await getJson("https://clientsettings.roblox.com/v2/client-version/WebClientApp");
const version = versionInfo.clientVersionUpload;
if (!version || !/^version-[\w-]+$/.test(version)) {
  throw new Error("Roblox did not return a valid clientVersionUpload.");
}
const base = `https://setup.rbxcdn.com/webclient/${version}-RobloxWebClient/`;
console.log(`Pinned engine: ${version}`);

const [metadata, flags] = await Promise.all([
  getJson(`${base}WebClient.metadata.json`),
  getJson("https://clientsettingscdn.roblox.com/v2/settings/application/WebClientApp")
]);

await mkdir(OUT, { recursive: true });
await writeFile(path.join(OUT, "version.json"), JSON.stringify({
  binaryType: "WebClientApp",
  clientVersionUpload: version,
  baseUrl: base,
  retrievedAt: new Date().toISOString()
}, null, 2));
await writeFile(path.join(OUT, "WebClient.metadata.json"), JSON.stringify(metadata));
await writeFile(path.join(OUT, "PinnedFlags.json"), JSON.stringify(flags, null, 2));

const entries = Array.isArray(metadata) ? metadata :
  Array.isArray(metadata.files) ? metadata.files :
  Array.isArray(metadata.contents) ? metadata.contents : null;
if (!entries) throw new Error("Unexpected metadata format: no file list found.");

const wanted = coreOnly ? new Set(CORE) : null;
const queue = entries.filter(item => {
  const p = item.path || item.name;
  if (!p || p.startsWith("/") || p.split("/").includes("..")) return false;
  return !wanted || wanted.has(p);
});
if (coreOnly) {
  for (const name of CORE) {
    if (!queue.some(item => (item.path || item.name) === name)) {
      console.warn(`Core file not listed in metadata: ${name}; attempting direct download.`);
      queue.push({ path: name });
    }
  }
}
console.log(`Downloading ${queue.length} ${coreOnly ? "core" : "vendor"} files (${concurrency} concurrent)…`);

let cursor = 0, completed = 0, failures = [];
async function worker() {
  while (cursor < queue.length) {
    const item = queue[cursor++];
    const relative = item.path || item.name;
    const destination = path.join(OUT, relative);
    try {
      const result = await download(new URL(relative.split("/").map(encodeURIComponent).join("/"), base).href, destination);
      completed++;
      if (completed % 20 === 0 || completed === queue.length) {
        console.log(`[${completed}/${queue.length}] ${relative} (${result})`);
      }
    } catch (error) {
      failures.push({ path: relative, error: error.message });
      console.error(`FAILED ${relative}: ${error.message}`);
    }
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));

await writeFile(path.join(OUT, "download-report.json"), JSON.stringify({
  version, requested: queue.length, completed, failures
}, null, 2));
if (failures.length) {
  console.error(`${failures.length} file(s) failed. Re-run the command to retry missing files.`);
  process.exitCode = 1;
} else {
  console.log(`Vendor download complete: ${completed} files.`);
}