import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { verifyAudioBuild } from "./audio-sources.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = resolve(root, "dist");
const files = ["index.html", "app.css", "app.js", "midi-rack.js", "protocol.js", "webusb-serial.js", "tablet-link.js", "wifi-provider.js", "phone-audio.js", "plant-arp.js", "compatibility.js", "apple-native.js", "audio-engine.js", "audio-worklet.js", "recordings.js", "recordings-ui.js", "recording-formats.js", "beca-synth.wasm", "manifest.webmanifest", "service-worker.js"];

await verifyAudioBuild();
await rm(output, { recursive: true, force: true });
await mkdir(resolve(output, "icons"), { recursive: true });
for (const file of files) await cp(resolve(root, file), resolve(output, file));
for (const icon of ["icon.svg", "wordmark.svg", "icon-192.png", "icon-512.png"]) {
  await cp(resolve(root, "icons", icon), resolve(output, "icons", icon));
}

const marker = "<!doctype html>";
const html = await readFile(resolve(output, "index.html"), "utf8");
if (!html.toLowerCase().startsWith(marker)) throw new Error("Built index is invalid");
await writeFile(resolve(output, ".nojekyll"), "");
console.log(`Built ${files.length + 5} static assets in ${output}`);
