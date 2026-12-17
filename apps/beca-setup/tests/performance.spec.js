import { expect, test } from "@playwright/test";
import axeCore from "axe-core";

async function openPerformance(page, { beforePerformance, waitForReady = true, offline = false, transport = "serial", initialFailures = 0, livePreset = true, detectedPort = "COM_TEST", discoveryDelay = 0, outputModes = ["BLE MIDI", "Serial MIDI", "Aux audio", "Serial MIDI + Aux"] } = {}) {
  await page.addInitScript(({ offline, transport, initialFailures, livePreset, detectedPort, discoveryDelay, outputModes }) => {
    localStorage.setItem("beca-read-before-first-launch-v1", "1");
    const target = { id: "beca-test", name: "BECA test", control_ready: true, serial_port: "COM_TEST" };
    const runtime = {
      mode: 0, outputmode: 1, preset: 0, scale: 0, root: 0, bpm: 120, ts: "4/4",
      note_length_idx: 2, swing: 0, rest: 0.2, sens: 0.25, lo: 1, hi: 8, nr: 0,
      io_muted: 0, daw_sync: 1, clock: 0, bright: 128, vs: 80, vi: 100, fx: 0, pal: 0,
      drumsel: 255, aux_ready: 1, master: 0.25, cutoff: 1000, resonance: 0.7
    };
    const synth = {
      preset: 0, master: 0.25, wave_a: 0, wave_b: 3, osc_mix: 0.5, detune: 2, mono: 0,
      voices: 8, gain_trim: 0.8, attack: 0.2, decay: 0.5, sustain: 0.5, release: 1,
      filter: 0, cutoff: 1000, resonance: 0.7, reverb: 0.2, delay_ms: 300,
      delay_mix: 0.2, delay_feedback: 0.3, drive: 0.1, drumkit: 0, note_length_idx: 2
    };
    const params = {
      modes: ["Notes", "Arpeggiator", "Chords", "Drums"], scales: ["Major", "Minor"],
      time_signatures: ["3-4", "4-4"], note_lengths: ["1/32", "1/16t", "1/16", "1/8"],
      synth_presets: ["Fatty Neon Lead", "Prism Poly Lead", "Verdant Pad", "Forest Choir Pad", "Thick Mono Bass", "Rubber Bass", "Dewdrop Glass", "Moon Garden", "Moss Bells", "Firefly Pluck", "Bubble Reed", "Pollen Drift", "Raw Sensor Sine"],
      output_modes: outputModes, led_effects: ["Flow", "Wave"], led_palettes: ["Real palette"],
      ranges: { bpm: [20, 240], voices: [1, 8] }, live_preset: livePreset
    };
    window.__performanceMock = { params, runtime, synth, writes: [], snapshots: 0, snapshotBusy: false, readDelay: 0, overlapped: false, inFlight: 0, maxInFlight: 0, delay: 0, failKey: "", stale: false };
    const mock = window.__performanceMock;
    window.__controllerMock = { inputs: ["Knobs"], messages: [], overflow: false, connected: null, connections: [] };
    mock.bridge = { running: false, connected: false, routes: [], serial_port: "COM_TEST" }; mock.routeWrites = []; mock.panics = 0;
    window.__TAURI_INTERNALS__ = {
      transformCallback: () => 1,
      invoke: async (command, args) => {
        if (command.startsWith("plugin:event|")) return 1;
        const controller = window.__controllerMock;
        if (command === "controller_inputs") return [...controller.inputs];
        if (command === "controller_connect") { controller.connected = args.name; controller.connections.push(args.name); controller.messages = []; return; }
        if (command === "controller_drain") { const batch = { messages: controller.messages.splice(0), overflow: controller.overflow }; controller.overflow = false; return batch; }
        if (command === "check_app_update") return null;
        if (command === "bridge_status") return structuredClone(mock.bridge);
        if (command === "list_midi_outputs") return [{ name: "BECA Bass" }, { name: "BECA Pads" }];
        if (command === "start_bridge") { mock.bridge = { ...mock.bridge, running: true, connected: true, routes: structuredClone(args.routes), serial_port: args.serialPort, midi_layers: args.midiLayers }; mock.starts = (mock.starts || 0) + 1; runtime.outputmode = runtime.outputmode >= 2 ? 3 : 1; return; }
        if (command === "set_bridge_midi_layers") {
          if (mock.layerError) throw new Error("Install BECA firmware with 4-channel MIDI support.");
          mock.bridge.midi_layers = args.enabled;
          return { enabled: args.enabled };
        }
        if (command === "stop_bridge") { mock.bridge.running = false; return; }
        if (command === "panic_bridge") { mock.panics++; return; }
        if (command === "update_bridge_routes") {
          if (mock.routeError) throw new Error("Output is unavailable");
          mock.routeWrites.push(structuredClone(args.routes)); mock.bridge.routes = structuredClone(args.routes); return { ok: true };
        }
        if (command === "detect_beca_device") return { port_name: detectedPort, fixes: [] };
        if (command === "get_wifi_setup_info") { mock.setupPort = args.serialPort; return { mode: "AP", ssid: "", name: "BECA test" }; }
        if (command === "discover_beca_targets") { await new Promise(resolve => setTimeout(resolve, discoveryDelay)); return { targets: offline ? [] : [target], selected_id: offline ? null : target.id }; }
        if (command === "current_control_target") return { target: offline ? null : target, selected_id: offline ? null : target.id, transport };
        if (command === "list_firmware_versions") return [{ version: "bundled", label: "Included 1.1.0 · works offline", default: true }];
        if (command === "backup_restore_available") return false;
        if (command === "control_snapshot") {
          mock.snapshots++;
          mock.snapshotBusy = true;
          const state = { ...runtime };
          await new Promise((resolve) => setTimeout(resolve, mock.readDelay));
          mock.snapshotBusy = false;
          return { state, plant: { raw: 1536, value: mock.samples?.shift() ?? 0.4, sine_hz: 1536 }, notes: { notes: [60, 64, 67] }, stale: mock.stale, transport };
        }
        if (command === "control_request") {
          let payload;
          if (args.path === "/api/params") {
            if (initialFailures-- > 0) throw new Error("Temporary connection loss");
            payload = params;
          }
          else if (args.path === "/api/info") payload = {sta_mac:"AA:BB:CC:11:22:33"};
          else if (args.path === "/api/synth") payload = synth;
          else if (args.path === "/api/state") payload = runtime;
          else if (args.path === "/api/set") {
            const { key: wireKey, value } = args.form;
            const key = wireKey === "preset_live" ? "preset" : wireKey;
            mock.writes.push({ key, wireKey, value, at: performance.now() });
            if (mock.snapshotBusy) mock.overlapped = true;
            mock.inFlight++;
            mock.maxInFlight = Math.max(mock.maxInFlight, mock.inFlight);
            try {
              await new Promise((resolve) => setTimeout(resolve, mock.delay));
              if (key === mock.failKey) return { status: 409, body: JSON.stringify({ err: "aux not ready" }) };
              const stateKey = ({ note_length: "note_length_idx", mute: "io_muted", norep: "nr" })[key] || key;
              const parsed = key === "ts" ? value.replace("-", "/") : Number(value);
              if (key === "preset") { if (wireKey !== "preset_live") synth.master = 0.4; synth.cutoff = 3000; synth.attack = 0.8; }
              if (key in synth) synth[key] = parsed;
              if (stateKey in runtime) runtime[stateKey] = parsed;
              payload = runtime;
            } finally { mock.inFlight--; }
          } else throw new Error(`Unsupported serial route ${args.path}`);
          return { status: 200, body: JSON.stringify(payload), content_type: "application/json", transport };
        }
        throw new Error(`Unexpected command ${command}`);
      }
    };
  }, { offline, transport, initialFailures, livePreset, detectedPort, discoveryDelay, outputModes });
  await page.goto("/");
  await expect(page.locator("#connect-status")).toContainText(detectedPort ? `USB connected · ${detectedPort}` : "not detected");
  // Wait for discovery to finish before opening live controls.
  await expect(page.locator("#device-select option")).toHaveCount(1, { timeout: discoveryDelay + 5000 });
  await beforePerformance?.();
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Performance" }).click();
  await expect(page.getByRole("heading", { name: "Performance", exact: true })).toBeVisible();
  if (!offline && waitForReady) await expect(page.locator("#performance-bpm")).toBeEnabled();
}

async function dragValues(page, entries) {
  // Synthetic range events must wait for the same readiness as a user gesture.
  for (const key of new Set(entries.map(([key]) => key))) {
    await expect(page.locator(`#performance-${key}`)).toBeEnabled();
  }
  await page.evaluate((entries) => {
    entries.forEach(([key, value]) => {
      const field = document.querySelector(`#performance-${key}`);
      field.value = String(value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }, entries);
}

test("Wi-Fi MIDI keeps firmware output ID 4 when combined output is unavailable", async ({ page }) => {
  await openPerformance(page, { outputModes: ["BLE MIDI", "Serial MIDI", "Aux audio", "", "Wi-Fi MIDI"] });
  await expect(page.locator("#performance-outputmode option")).toHaveCount(4);
  await expect(page.locator('#performance-outputmode option[value="3"]')).toHaveCount(0);
  await page.locator("#performance-outputmode").selectOption({ label: "Wi-Fi MIDI" });
  await expect.poll(() => page.evaluate(() => window.__performanceMock.runtime.outputmode)).toBe(4);
  await expect(page.locator("#performance-outputmode")).toHaveValue("4");
});

test("Wi-Fi MIDI is hidden when legacy firmware omits output capabilities", async ({ page }) => {
  await openPerformance(page, { outputModes: null });
  await expect(page.locator('#performance-outputmode option[value="4"]')).toHaveCount(0);
  await expect(page.locator("#performance-outputmode option")).toHaveCount(4);
});

test("Performance exposes full musical controls with responsive accessible layout", async ({ page }, testInfo) => {
  await openPerformance(page);
  await expect(page.locator(".performance-card")).toHaveCount(6);
  for (const key of ["sens", "preset", "bpm", "cutoff", "delay_ms", "release", "fx", "voices"]) {
    await expect(page.locator(`#performance-${key}`)).toBeVisible();
  }
  await expect(page.locator("#performance-preset option")).toHaveCount(13);
  await expect(page.locator("#performance-voices")).toHaveAttribute("max", "8");
  await expect(page.locator("#performance-ts")).toHaveValue("4-4");
  await expect(page.locator("[data-performance-raw]")).toContainText("1536");
  const overflow = await page.locator(".performance-frame").evaluate((root) => root.scrollWidth > root.clientWidth + 1);
  expect(overflow).toBe(false);
  await page.addScriptTag({ content: axeCore.source });
  const violations = await page.evaluate(async () => (await window.axe.run(document.querySelector(".performance-screen"), {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] }
  })).violations.filter((item) => ["critical", "serious"].includes(item.impact)).map((item) => ({ id: item.id, targets: item.nodes.map((node) => node.target) })));
  expect(violations).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath("performance.png"), fullPage: true });
});

test("stale data pauses editing and recovers without replaying commands", async ({ page }) => {
  await openPerformance(page);
  await page.evaluate(() => { window.__performanceMock.stale = true; });
  await expect(page.locator("#performance-bpm")).toBeDisabled();
  await expect(page.locator("[data-performance-health]")).toContainText("Retrying");
  const before = await page.evaluate(() => window.__performanceMock.snapshots);
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => window.__performanceMock.snapshots)).toBe(before);
  await page.evaluate(() => { window.__performanceMock.stale = false; });
  await expect(page.locator("#performance-bpm")).toBeEnabled();
  expect(await page.evaluate(() => window.__performanceMock.writes.length)).toBe(0);
});

test("initial connection failure retries the selected device without user intervention", async ({ page }) => {
  await openPerformance(page, { initialFailures: 1 });
  await expect(page.locator("#performance-bpm")).toBeEnabled();
  expect(await page.evaluate(() => window.__performanceMock.writes.length)).toBe(0);
});

test("multiple drags send during input, coalesce by key and never overlap serial writes", async ({ page }) => {
  await openPerformance(page);
  await page.evaluate(() => { window.__performanceMock.delay = 180; });
  await dragValues(page, [["bpm", 121]]);
  await expect.poll(() => page.evaluate(() => window.__performanceMock.writes.length)).toBe(1);
  await dragValues(page, Array.from({ length: 30 }, (_, i) => [["cutoff", 2000 + i * 100], ["master", 0.3 + i * 0.01], ["bpm", 130 + i]]).flat());
  await expect(page.locator("#performance-bpm")).toHaveValue("159");
  await expect(page.locator("#performance-cutoff")).toHaveValue("4900");
  await expect.poll(() => page.evaluate(() => window.__performanceMock.runtime.bpm)).toBe(159);
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.cutoff)).toBe(4900);
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.master)).toBeCloseTo(0.59);
  const mock = await page.evaluate(() => ({ writes: window.__performanceMock.writes, maxInFlight: window.__performanceMock.maxInFlight }));
  expect(mock.maxInFlight).toBe(1);
  expect(mock.writes.length).toBeLessThanOrEqual(4);
  for (let index = 1; index < mock.writes.length; index++) expect(mock.writes[index].at - mock.writes[index - 1].at).toBeGreaterThanOrEqual(45);
  await expect(page.locator("#performance-bpm")).toHaveValue("159");
});

test("latest edit survives stale state and finishes when leaving Performance", async ({ page }) => {
  await openPerformance(page);
  await page.evaluate(() => { window.__performanceMock.delay = 300; });
  await dragValues(page, [["bpm", 140]]);
  await expect.poll(() => page.evaluate(() => window.__performanceMock.writes.length)).toBe(1);
  await dragValues(page, [["bpm", 190], ["cutoff", 7000]]);
  await expect(page.locator("#performance-bpm")).toHaveValue("190");
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Setup", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__performanceMock.runtime.bpm)).toBe(190);
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.cutoff)).toBe(7000);
  const snapshots = await page.evaluate(() => window.__performanceMock.snapshots);
  await page.waitForTimeout(650);
  expect(await page.evaluate(() => window.__performanceMock.snapshots)).toBe(snapshots);
});

test("raw sine hint, rejected writes and offline readiness are truthful", async ({ page }) => {
  await openPerformance(page);
  await page.locator("#performance-preset").selectOption("12");
  await expect(page.locator("[data-performance-sine]")).toBeVisible();
  await page.evaluate(() => { window.__performanceMock.failKey = "outputmode"; });
  await page.locator("#performance-outputmode").selectOption("2");
  await expect(page.locator("[data-performance-status]")).toContainText("aux not ready");
  await expect.poll(() => page.evaluate(() => window.__performanceMock.runtime.outputmode)).toBe(1);
  await expect(page.locator("#performance-outputmode")).toHaveValue("1");
});

test("Performance stays disabled without a connected control target", async ({ page }) => {
  await openPerformance(page, { offline: true });
  await expect(page.locator("#performance-bpm")).toBeDisabled();
  await expect(page.locator("[data-performance-status]")).toContainText("Open Setup");
  expect(await page.evaluate(() => window.__performanceMock.writes.length)).toBe(0);
});

test("preset changes preserve subsequent live edits and wait for the current snapshot", async ({ page }) => {
  await openPerformance(page, { transport: "network" });
  await page.evaluate(() => { window.__performanceMock.readDelay = 300; window.__performanceMock.delay = 120; });
  await expect.poll(() => page.evaluate(() => window.__performanceMock.snapshotBusy)).toBe(true);
  await page.locator("#performance-preset").selectOption("7");
  await dragValues(page, [["master", 0.7], ["cutoff", 7500], ["attack", 0.15]]);
  await expect(page.locator("#performance-cutoff")).toHaveValue("7500");
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.attack)).toBe(0.15);
  await expect(page.locator("#performance-master")).toHaveValue("0.7");
  await expect(page.locator("#performance-cutoff")).toHaveValue("7500");
  expect(await page.evaluate(() => window.__performanceMock.overlapped)).toBe(false);
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.preset)).toBe(7);
});

test("XY gestures write two real parameters with coalescing and a recoverable undo", async ({ page }) => {
  await openPerformance(page);
  await page.evaluate(() => { window.__performanceMock.delay = 100; });
  const pad = page.getByRole("group", { name: "XY expression pad", exact: true });
  await pad.scrollIntoViewIfNeeded();
  const box = await pad.boundingBox();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.25, { steps: 30 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.resonance)).toBeCloseTo(4.6, 0);
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.cutoff)).toBeGreaterThan(4000);
  expect(await page.evaluate(() => window.__performanceMock.maxInFlight)).toBe(1);
  expect(await page.evaluate(() => window.__performanceMock.writes.length)).toBeLessThan(30);
  await page.getByRole("button", { name: "Undo gesture" }).click();
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.cutoff)).toBe(1000);
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.resonance)).toBe(0.7);
});

test("mutation and variation recall preserve the groove and survive reload", async ({ page }) => {
  await openPerformance(page);
  await page.getByRole("button", { name: "Save variation A", exact: true }).click();
  await expect(page.locator("[data-instrument-feedback]")).toContainText("saved on this computer");
  await page.getByRole("button", { name: "Mutate sound" }).click();
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.cutoff)).not.toBe(1000);
  await expect(page.locator("[data-performance-status]")).toContainText("Live changes applied");
  await expect(page.getByRole("button", { name: "Save variation B" })).toBeEnabled();
  const protectedKeys = ["master", "bpm", "sens", "root", "scale", "outputmode", "mute", "preset", "daw_sync"];
  expect(await page.evaluate((keys) => window.__performanceMock.writes.filter(({ key }) => keys.includes(key)), protectedKeys)).toEqual([]);
  await page.getByRole("button", { name: "Recall variation A" }).click();
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.cutoff)).toBe(1000);
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.attack)).toBe(0.2);
  await page.reload();
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Performance" }).click();
  await expect(page.getByRole("button", { name: "Recall variation A" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Recall variation A" })).toContainText("Fatty Neon Lead");
});

test("precise entry, fine keys and slider reset use the loaded sound", async ({ page }) => {
  await openPerformance(page);
  await page.getByRole("button", { name: "Focus controls" }).click();
  const precise = page.getByRole("spinbutton", { name: "Filter cutoff value", exact: true });
  await precise.fill("2345");
  await precise.press("Enter");
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.cutoff)).toBe(2345);
  const cutoff = page.locator("#performance-cutoff");
  await cutoff.focus();
  await cutoff.press("Shift+ArrowRight");
  await expect(cutoff).toHaveValue("2346");
  await cutoff.press("ArrowRight");
  await expect(cutoff).toHaveValue("2526");
  await precise.fill("99999");
  await precise.press("Enter");
  await expect(cutoff).toHaveValue("18000");
  // Wait through synth reconciliation; reset must still use the loaded patch.
  await page.waitForTimeout(2200);
  await cutoff.dblclick();
  await expect(cutoff).toHaveValue("1000");
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.cutoff)).toBe(1000);
});

test("soundscape browsing retains master volume and disables bypassed raw-sine gestures", async ({ page }) => {
  await openPerformance(page);
  await page.getByRole("button", { name: "07 Dewdrop Glass", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.preset)).toBe(6);
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.master)).toBe(0.25);
  expect(await page.evaluate(() => window.__performanceMock.writes.map(({ wireKey }) => wireKey))).toEqual(["preset_live"]);
  await page.getByRole("button", { name: "13 Raw Sensor Sine", exact: true }).click();
  await expect(page.getByRole("button", { name: "Mutate sound" })).toBeDisabled();
  await expect(page.getByRole("group", { name: "XY expression pad", exact: true })).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("button", { name: "Save variation B" })).toBeDisabled();
  await page.getByRole("button", { name: "Previous soundscape" }).click();
  await expect(page.getByRole("button", { name: "Mutate sound" })).toBeEnabled();
});

test("mute jumps ahead of queued timbre edits and stale data disables the whole deck", async ({ page }) => {
  await openPerformance(page);
  await page.evaluate(() => { window.__performanceMock.delay = 220; });
  await page.getByRole("button", { name: "Mutate sound" }).click();
  await expect.poll(() => page.evaluate(() => window.__performanceMock.writes.length)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Silence outputs" }).click();
  await expect.poll(() => page.evaluate(() => window.__performanceMock.runtime.io_muted)).toBe(1);
  const keys = await page.evaluate(() => window.__performanceMock.writes.map(({ key }) => key));
  expect(keys.indexOf("mute")).toBeLessThan(3);
  await page.evaluate(() => { window.__performanceMock.stale = true; });
  await expect(page.getByRole("button", { name: "Mutate sound" })).toBeDisabled({ timeout: 10000 });
  await expect(page.getByRole("spinbutton", { name: "Master volume value" })).toBeDisabled();
  await expect(page.getByRole("group", { name: "XY expression pad", exact: true })).toHaveAttribute("aria-disabled", "true");
});

test("pad keyboard fine movement, focus layout and reduced motion stay accessible", async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPerformance(page);
  await page.getByRole("combobox", { name: "XY mapping" }).selectOption("strange");
  const pad = page.getByRole("group", { name: "XY expression pad", exact: true });
  await pad.focus();
  await pad.press("ArrowRight");
  await expect(page.locator("#performance-detune")).toHaveValue("2.3");
  await pad.press("Shift+ArrowUp");
  await expect(page.locator("#performance-drive")).toHaveValue("0.11");
  await page.getByRole("button", { name: "Focus controls" }).click();
  await expect(page.locator(".instrument-expression")).toBeHidden();
  await expect(page.locator(".instrument-scope")).toBeVisible();
  await expect(page.locator("#performance-master")).toBeVisible();
  await expect(page.locator("#performance-outputmode")).toBeVisible();
  const overflow = await page.locator(".performance-frame").evaluate((root) => root.scrollWidth > root.clientWidth + 1);
  expect(overflow).toBe(false);
  await page.screenshot({ path: testInfo.outputPath("performance-controls.png"), fullPage: true });
  await page.addScriptTag({ content: axeCore.source });
  const violations = await page.evaluate(async () => (await window.axe.run(document.querySelector(".performance-screen"), {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] }
  })).violations.filter((v) => ["critical", "serious"].includes(v.impact)).map((v) => v.id));
  expect(violations).toEqual([]);
});

test("older firmware uses its supported preset command and explains volume behavior", async ({ page }) => {
  await openPerformance(page, { livePreset: false });
  await page.getByRole("button", { name: "07 Dewdrop Glass", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.preset)).toBe(6);
  expect(await page.evaluate(() => window.__performanceMock.writes.map(({ wireKey }) => wireKey))).toEqual(["preset"]);
  await expect(page.locator("[data-instrument-feedback]")).toContainText("preset’s own volume");
});


test("combined output keeps drums separate and uses the device's LED names", async ({ page }) => {
  await openPerformance(page);
  await expect(page.locator("#performance-outputmode option")).toHaveCount(4);
  await expect(page.locator("#performance-drumkit")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "MIDI drums", exact: true })).toBeHidden();
  await page.locator("#performance-mode").selectOption("3");
  await expect(page.getByRole("region", { name: "MIDI drums", exact: true })).toBeVisible();
  await page.locator("#performance-outputmode").selectOption("2");
  await expect(page.getByRole("region", { name: "MIDI drums", exact: true })).toBeHidden();
  await page.locator("#performance-outputmode").selectOption("3");
  await expect(page.getByRole("region", { name: "MIDI drums", exact: true })).toBeVisible();
  await expect(page.locator("[data-route-hint]")).toContainText("BECA synth");
  await expect(page.locator("#performance-fx option")).toHaveText(["Flow", "Wave"]);
  await page.locator("#performance-fx").selectOption("1");
  await expect.poll(() => page.evaluate(() => window.__performanceMock.runtime.fx)).toBe(1);
  await page.getByRole("button", { name: "Kick", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__performanceMock.runtime.drumsel)).toBe(254);
});

test("live MIDI splits can be added, edited and removed while controls continue", async ({ page }, testInfo) => {
  await openPerformance(page);
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Setup", exact: true }).click();
  await expect(page.getByLabel("Destination, split 1", { exact: true })).toHaveValue("BECA Bass");
  await page.evaluate(() => { window.__performanceMock.runtime.outputmode = 2; });
  await page.getByRole("button", { name: "Add split", exact: true }).click();
  await page.getByLabel("Destination, split 2", { exact: true }).selectOption("BECA Pads");
  await page.getByLabel("Low note, split 2", { exact: true }).fill("60");
  await page.getByLabel("Output ch, split 2", { exact: true }).selectOption("4");
  await page.getByRole("button", { name: "Start MIDI bridge", exact: true }).click();
  await expect(page.locator("[data-midi-summary]")).toContainText("Live · 2 splits");
  await expect.poll(() => page.evaluate(() => window.__performanceMock.runtime.outputmode)).toBe(3);
  await page.getByLabel("Transpose, split 1", { exact: true }).fill("-12");
  await page.getByRole("button", { name: "Apply splits", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__performanceMock.bridge.routes[0].transpose)).toBe(-12);
  await page.evaluate(() => { window.__performanceMock.readDelay = 300; });
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Performance", exact: true }).click();
  await dragValues(page, [["bpm", 155], ["cutoff", 5700]]);
  await expect.poll(() => page.evaluate(() => window.__performanceMock.synth.cutoff)).toBe(5700);
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Setup", exact: true }).click();
  await page.getByRole("button", { name: "Release MIDI notes", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__performanceMock.panics)).toBe(1);
  await page.evaluate(() => { window.__performanceMock.bridge.connected = false; });
  await expect(page.locator("[data-midi-summary]")).toContainText("Reconnecting");
  await expect(page.getByRole("button", { name: "Stop MIDI bridge", exact: true })).toBeEnabled();
  await page.screenshot({ path: testInfo.outputPath("midi-routing.png"), fullPage: true });
  await page.getByRole("button", { name: "Stop MIDI bridge", exact: true }).click();
  await expect(page.locator("[data-midi-summary]")).toContainText("stopped");
  await page.getByRole("button", { name: "Remove split 2", exact: true }).click();
  await page.getByRole("button", { name: "Apply splits", exact: true }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("beca-midi-splits-v1")).length)).toBe(1);
  expect(await page.locator(".midi-routing").evaluate((node) => node.scrollWidth > node.clientWidth + 1)).toBe(false);
});

test("4-channel MIDI switches live, preserves splits, and rolls back a firmware rejection", async ({ page }, testInfo) => {
  await openPerformance(page);
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Setup", exact: true }).click();
  const toggle = page.getByRole("switch", { name: "USB multichannel MIDI" });
  const channel = page.getByLabel("Output ch, split 1", { exact: true });
  await expect(toggle).not.toBeChecked();
  await channel.selectOption("9");
  await page.getByRole("button", { name: "Start MIDI bridge", exact: true }).click();
  await page.evaluate(() => { window.__performanceMock.layerError = true; });
  await toggle.press("Space");
  await expect(page.locator("[data-midi-status]")).toContainText("Install BECA firmware");
  await expect(toggle).not.toBeChecked();
  await expect(channel).toHaveValue("9");

  await page.evaluate(() => { window.__performanceMock.layerError = false; });
  await toggle.press("Space");
  await expect(page.locator("[data-midi-summary]")).toContainText("Live · Multichannel");
  await expect(toggle).toBeChecked();
  await expect(channel).toBeHidden();
  await expect(page.getByLabel("Destination, split 1", { exact: true })).toBeVisible();
  const row = await page.locator(".midi-route").boundingBox();
  const remove = await page.getByRole("button", { name: "Remove split 1", exact: true }).boundingBox();
  expect(remove.x).toBeGreaterThan(row.x);
  expect(remove.x + remove.width).toBeLessThan(row.x + row.width);
  await page.locator(".midi-routing").screenshot({ path: testInfo.outputPath("four-channel-midi.png") });
  await expect.poll(() => page.locator(".midi-routing").evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: "Stop MIDI bridge", exact: true }).click();
  await page.getByRole("button", { name: "Start MIDI bridge", exact: true }).click();
  await expect(page.locator("[data-midi-summary]")).toContainText("Live · Multichannel");
  await toggle.press("Space");
  await expect(page.locator("[data-midi-summary]")).toContainText("Live · 1 splits");
  await expect(channel).toHaveValue("9");
});

test("invalid or unavailable splits preserve the live routing and editable draft", async ({ page }) => {
  await openPerformance(page);
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Setup", exact: true }).click();
  await page.getByRole("button", { name: "Start MIDI bridge", exact: true }).click();
  await page.getByLabel("Low note, split 1", { exact: true }).fill("100");
  await page.getByLabel("High note, split 1", { exact: true }).fill("40");
  await page.getByRole("button", { name: "Apply splits", exact: true }).click();
  await expect(page.locator("[data-midi-status]")).toContainText("range");
  expect(await page.evaluate(() => window.__performanceMock.routeWrites.length)).toBe(0);
  await page.getByLabel("High note, split 1", { exact: true }).fill("120");
  await page.evaluate(() => { window.__performanceMock.routeError = true; });
  await page.getByRole("button", { name: "Apply splits", exact: true }).click();
  await expect(page.locator("[data-midi-status]")).toContainText("unavailable");
  await page.waitForTimeout(2200);
  await expect(page.getByLabel("Low note, split 1", { exact: true })).toHaveValue("100");
  expect(await page.evaluate(() => window.__performanceMock.bridge.routes[0].note_min)).toBe(0);
});


test("routing exists only in Setup and uses its USB selection", async ({ page }) => {
  await openPerformance(page, { detectedPort: "COM_SETUP" });
  await expect(page.locator('[data-screen-view="performance"] .midi-routing')).toHaveCount(0);
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Setup", exact: true }).click();
  await expect(page.getByRole("button", { name: "Start MIDI bridge", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Start MIDI bridge", exact: true }).click();
  await expect(page.locator("[data-midi-summary]")).toContainText("COM_SETUP");
});

test("saved routing reconnects after app restart and Stop stays stopped", async ({ page }) => {
  await openPerformance(page);
  const nav = page.getByRole("navigation", { name: "App views" });
  await nav.getByRole("button", { name: "Setup", exact: true }).click();
  await page.getByRole("button", { name: "Start MIDI bridge", exact: true }).click();
  await expect(page.locator("[data-midi-summary]")).toContainText("Live");
  await nav.getByRole("button", { name: "Performance", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Performance", exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__performanceMock.starts)).toBe(1);
  await nav.getByRole("button", { name: "Setup", exact: true }).click();
  await page.getByRole("button", { name: "Stop MIDI bridge", exact: true }).click();
  await page.waitForTimeout(11000);
  expect(await page.evaluate(() => window.__performanceMock.starts)).toBe(1);
  await expect(page.getByRole("button", { name: "Start MIDI bridge", exact: true })).toBeEnabled();
});

test("automatic routing can be disabled for the next session", async ({ page }) => {
  await openPerformance(page);
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Setup", exact: true }).click();
  await page.getByLabel("Automatically connect my saved splits").uncheck();
  await page.getByRole("button", { name: "Start MIDI bridge", exact: true }).click();
  await page.reload();
  await page.waitForTimeout(2300);
  expect(await page.evaluate(() => window.__performanceMock.starts || 0)).toBe(0);
  await expect(page.getByLabel("Automatically connect my saved splits")).not.toBeChecked();
});

test("firmware and MIDI outputs load before slow device discovery completes", async ({ page }) => {
  const opened = openPerformance(page, { discoveryDelay: 4500 });
  await expect(page.locator("#firmware-select")).toHaveValue("bundled");
  await expect(page.getByLabel("Destination, split 1", { exact: true })).toHaveValue("BECA Bass");
  await expect(page.getByRole("button", { name: "install firmware", exact: true })).toBeEnabled();
  await opened;
});

test("the bundled manual opens and closes without leaving the instrument", async ({ page }) => {
  await openPerformance(page);
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Setup", exact: true }).click();
  await page.getByRole("link", { name: /Open the BECA manual/ }).click();
  await expect(page.getByRole("dialog", { name: "BECA manual" })).toBeVisible();
  await expect(page.frameLocator('.manual-dialog iframe').getByRole('heading', {name:'First BECA: installing a unit shipped without code'})).toBeVisible();
  await page.getByRole("button", { name: "Close manual", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("station MAC stays visible in Setup and Performance", async ({ page }) => {
  await openPerformance(page);
  await expect(page.locator("[data-performance-mac]")).toHaveText("AA:BB:CC:11:22:33");
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Setup", exact: true }).click();
  await expect(page.locator("#wifi-mac")).toHaveText("AA:BB:CC:11:22:33");
});


test("playing modes expose only relevant controls without losing MIDI feedback", async ({ page }, testInfo) => {
  await openPerformance(page);
  const drums = page.getByRole("region", { name: "MIDI drums", exact: true });
  for (const mode of ["0", "1", "2", "3", "0"]) {
    await page.locator("#performance-mode").selectOption(mode);
    await expect.poll(() => page.evaluate(() => window.__performanceMock.runtime.mode)).toBe(Number(mode));
    if (mode === "3") {
      await expect(drums).toBeVisible();
      for (const key of ["scale", "root", "lo", "hi"]) await expect(page.locator(`#performance-${key}`)).toBeHidden();
    } else {
      await expect(drums).toBeHidden();
      for (const key of ["scale", "root", "lo", "hi"]) await expect(page.locator(`#performance-${key}`)).toBeVisible();
    }
    for (const key of ["rest", "norep"]) {
      if (mode === "0") await expect(page.locator(`#performance-${key}`)).toBeVisible();
      else await expect(page.locator(`#performance-${key}`)).toBeHidden();
    }
    await expect(page.locator(".instrument-scope")).toBeVisible();
    await expect(page.locator("[data-note-chips]")).toBeVisible();
    expect(await page.locator(".performance-frame").evaluate(node => node.scrollWidth > node.clientWidth + 1)).toBe(false);
  }
  await page.locator("#performance-mode").selectOption("3");
  await page.screenshot({ path: testInfo.outputPath("drum-instrument.png"), fullPage: true });
  for (const width of [360, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.locator(".performance-frame").evaluate(node => node.scrollWidth > node.clientWidth + 1)).toBe(false);
    await expect(page.locator("#performance-mode")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`instrument-${width}.png`), fullPage: true });
  }
});


test("Appearance covers Setup, Performance and embedded Control without changing the instrument", async ({ page }, testInfo) => {
  await openPerformance(page);
  const appearance = page.getByRole("combobox", { name: "Appearance", exact: true });
  await expect(appearance).toHaveValue("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const nav = page.getByRole("navigation", { name: "App views" });
  await page.addScriptTag({ content: axeCore.source });
  for (const theme of ["light", "dark"]) {
    const writes = await page.evaluate(() => window.__performanceMock.writes.length);
    await appearance.selectOption(theme);
    expect(await page.evaluate(() => window.__performanceMock.writes.length)).toBe(writes);
    await expect(page.locator("#performance-cutoff")).toHaveValue("1000");
    await expect(page.locator("#performance-mode")).toHaveValue("0");
    await expect(page.locator("#performance-bpm")).toBeEnabled();
    const expected = theme === "light"
      ? { bg: "rgb(255, 255, 255)", panel: "rgb(245, 247, 247)", accent: "rgb(0, 105, 67)" }
      : { bg: "rgb(16, 23, 25)", panel: "rgb(24, 33, 36)", accent: "rgb(103, 227, 188)" };
    expect(await page.locator(".performance-frame").evaluate(node => getComputedStyle(node).backgroundColor)).toBe(expected.bg);
    expect(await page.locator(".instrument-energy strong").evaluate(node => getComputedStyle(node).color)).toBe(expected.accent);
    for (const view of ["Setup", "Performance", "Control"]) {
      await nav.getByRole("button", { name: view, exact: true }).click();
      const screen = page.locator(`[data-screen-view="${view.toLowerCase()}"]`);
      await expect(screen).toBeVisible();
      await expect(screen).toHaveCSS("opacity", "1");
      await expect(page.locator(".surface-screen:not(.active)").first()).toHaveCSS("visibility", "hidden");
      if (view === "Control") {
        const iframe = page.locator(".control-surface-frame");
        await expect(iframe).toBeVisible();
        const frame = await (await iframe.elementHandle()).contentFrame();
        await expect(frame.locator("html")).toHaveAttribute("data-theme", theme);
        expect(await frame.locator(".control-frame").evaluate(node => getComputedStyle(node).backgroundColor)).toBe(expected.panel);
        expect(await frame.locator(".meter-dot").last().evaluate(node => getComputedStyle(node).backgroundColor)).toBe(expected.accent);
        await expect.poll(() => frame.evaluate(() => getComputedStyle(document.querySelector(".led.is-on")).color)).toBe(expected.accent);
        await expect.poll(() => frame.evaluate(() => getComputedStyle(document.querySelector("#plant-chart polyline")).stroke)).toBe(expected.accent);
        await frame.addScriptTag({ content: axeCore.source });
        const violations = await frame.evaluate(async () => (await window.axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] }
        })).violations.filter(v => ["critical", "serious"].includes(v.impact)).map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })));
        expect(violations).toEqual([]);
      } else {
        if (view === "Setup") expect(await page.locator(".setup-frame").evaluate(node => getComputedStyle(node).backgroundColor)).toBe(expected.panel);
        const violations = await page.evaluate(async () => (await window.axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] }
        })).violations.filter(v => ["critical", "serious"].includes(v.impact)).map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })));
        expect(violations).toEqual([]);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);
      await page.screenshot({ path: testInfo.outputPath(`${view.toLowerCase()}-${theme}.png`), fullPage: true });
    }
    // Switch an already mounted Control frame without remounting its transport.
    const previousFrame = await page.locator(".control-surface-frame").elementHandle();
    await appearance.selectOption(theme === "dark" ? "light" : "dark");
    await expect(page.frameLocator(".control-surface-frame").locator("html")).toHaveAttribute("data-theme", theme === "dark" ? "light" : "dark");
    expect(await previousFrame.evaluate(node => node.isConnected)).toBe(true);
    await appearance.selectOption(theme);
    await nav.getByRole("button", { name: "Performance", exact: true }).click();
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(appearance).toBeVisible();
      expect(await page.locator(".performance-frame").evaluate(node => node.scrollWidth > node.clientWidth + 1)).toBe(false);
      expect(await page.locator(".app-view-navigation").evaluate(node => node.scrollWidth > node.clientWidth + 1)).toBe(false);
      await page.screenshot({ path: testInfo.outputPath(`performance-${theme}-${width}.png`), fullPage: true });
    }
  }
  await appearance.selectOption("light");
  await page.reload();
  await expect(appearance).toHaveValue("light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("Appearance remains usable when its browser storage is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    const read = Storage.prototype.getItem;
    const write = Storage.prototype.setItem;
    Storage.prototype.getItem = function(key) { if (key === "beca-appearance") throw new Error("Storage unavailable"); return read.call(this, key); };
    Storage.prototype.setItem = function(key, value) { if (key === "beca-appearance") throw new Error("Storage unavailable"); return write.call(this, key, value); };
  });
  await openPerformance(page);
  const appearance = page.getByRole("combobox", { name: "Appearance", exact: true });
  await expect(appearance).toHaveValue("dark");
  await appearance.selectOption("light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("#performance-bpm")).toBeEnabled();
  expect(await page.evaluate(() => window.__performanceMock.writes.length)).toBe(0);
});


test("a pending Control mount cannot start a stream behind Performance", async ({ page }) => {
  let releaseControl;
  const released = new Promise(resolve => { releaseControl = resolve; });
  let requested = false;
  await page.route("**/control.html", async route => {
    requested = true;
    await released;
    await route.continue();
  });
  const opened = openPerformance(page);
  await expect.poll(() => requested).toBe(true);
  await opened;
  const response = page.waitForResponse(response => new URL(response.url()).pathname === "/control.html");
  releaseControl();
  await (await response).finished();
  // Let the fetch continuation and frame creation run before checking ownership.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(page.locator(".control-surface-frame")).toHaveCount(0);
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Setup", exact: true }).click();
  await expect(page.locator('[data-screen-view="setup"]')).toHaveCSS("opacity", "1");
  const snapshots = await page.evaluate(() => window.__performanceMock.snapshots);
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => window.__performanceMock.snapshots)).toBe(snapshots);
});

test("a quick Control roundtrip ignores the earlier pending mount", async ({ page }) => {
  let stage = 0;
  let releaseOld;
  let releaseCurrent;
  const oldGate = new Promise(resolve => { releaseOld = resolve; });
  const currentGate = new Promise(resolve => { releaseCurrent = resolve; });
  const requests = [0, 0];
  await page.route("**/control.html", async route => {
    const attempt = stage;
    requests[attempt]++;
    await (attempt ? currentGate : oldGate);
    await route.continue();
  });
  const opened = openPerformance(page);
  await expect.poll(() => requests[0]).toBeGreaterThan(0);
  await opened;
  const nav = page.getByRole("navigation", { name: "App views" });
  stage = 1;
  await nav.getByRole("button", { name: "Control", exact: true }).click();
  await expect.poll(() => requests[1]).toBeGreaterThan(0);
  const oldResponse = page.waitForResponse(response => new URL(response.url()).pathname === "/control.html");
  releaseOld();
  await (await oldResponse).finished();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(page.locator(".control-surface-frame")).toHaveCount(0);
  const currentResponse = page.waitForResponse(response => new URL(response.url()).pathname === "/control.html");
  releaseCurrent();
  await (await currentResponse).finished();
  await expect(page.locator(".control-surface-frame")).toHaveCount(1);
  await expect(page.frameLocator(".control-surface-frame").getByRole("button", { name: "On-screen encoder" })).toBeVisible();
  const frame = await page.locator(".control-surface-frame").elementHandle();
  await nav.getByRole("button", { name: "Performance", exact: true }).click();
  await expect(page.locator("#performance-bpm")).toBeEnabled();
  expect(await frame.evaluate(node => node.isConnected)).toBe(false);
  await nav.getByRole("button", { name: "Control", exact: true }).click();
  await expect(page.locator(".control-surface-frame")).toHaveCount(1);
  await expect(page.frameLocator(".control-surface-frame").getByRole("button", { name: "On-screen encoder" })).toBeVisible();
});

test("navigation during Control bootstrap removes the inactive frame", async ({ page }) => {
  await page.route("**/control.html", async route => {
    const response = await route.fetch();
    const html = (await response.text())
      .replace(/<link\b[^>]*rel=["\']stylesheet["\'][^>]*>/g, "")
      .replace("</body>", `<script>
        if (!parent.__controlBootstrapSwitchDone) {
          parent.__controlBootstrapSwitchDone = true;
          parent.document.querySelector('.app-view-navigation [data-screen="performance"]').click();
        }
      </script></body>`);
    await route.fulfill({ response, body: html });
  });
  await openPerformance(page, {
    beforePerformance: () => expect.poll(() => page.evaluate(() => window.__controlBootstrapSwitchDone)).toBe(true)
  });
  await expect.poll(() => page.evaluate(() => window.__controlBootstrapSwitchDone)).toBe(true);
  await expect(page.locator(".control-surface-frame")).toHaveCount(0);
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Control", exact: true }).click();
  await expect(page.locator(".control-surface-frame")).toHaveCount(1);
  await expect(page.frameLocator(".control-surface-frame").getByRole("button", { name: "On-screen encoder" })).toBeVisible();
});

async function openController(page) {
  await page.getByText("MIDI controller", { exact: true }).click();
  await expect(page.locator("#controller-input option")).toHaveCount(2);
  await page.locator("#controller-input").selectOption("Knobs");
  await expect(page.locator("[data-controller-status]")).toHaveText("Knobs connected.");
}
async function controllerMessage(page, messages) {
  await page.evaluate(messages => window.__controllerMock.messages.push(...messages), messages);
}

test("MIDI Learn is silent and knobs use bounded coalesced writes with pickup", async ({ page }) => {
  await openPerformance(page); await openController(page);
  await page.locator("#controller-target").selectOption("cutoff");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await controllerMessage(page, [[0xb0, 74, 0]]);
  await expect(page.locator(".midi-mapping")).toHaveCount(1);
  expect(await page.evaluate(() => window.__performanceMock.writes)).toHaveLength(0);
  await controllerMessage(page, [[0xb0, 74, 0]]);
  await expect(page.locator("[data-controller-status]")).toContainText("match Filter cutoff");
  await controllerMessage(page, Array.from({ length: 128 }, (_, i) => [0xb0, 74, i]));
  await expect(page.locator("#performance-cutoff")).toHaveValue("18000");
  await expect.poll(() => page.evaluate(() => window.__performanceMock.writes.at(-1)?.value)).toBe("18000");
  const writes = await page.evaluate(() => window.__performanceMock.writes);
  expect(writes.length).toBeLessThan(10);
  expect(await page.evaluate(() => window.__performanceMock.maxInFlight)).toBe(1);
  await page.screenshot({ path: test.info().outputPath("midi-learn.png"), fullPage: true });
});

test("MIDI mappings survive restart, isolate channels, and ignore hidden controls", async ({ page }) => {
  await openPerformance(page); await openController(page);
  await page.locator("#controller-target").selectOption("root");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await controllerMessage(page, [[0xb0, 20, 0]]);
  await expect(page.locator(".midi-mapping")).toHaveCount(1);
  await page.reload();
  await expect(page.locator("#performance-bpm")).toBeEnabled();
  await page.getByText("MIDI controller", { exact: true }).click();
  await expect(page.locator("[data-controller-status]")).toHaveText("Knobs connected.");
  await controllerMessage(page, [[0xb1, 20, 127]]);
  await page.waitForTimeout(100); await expect(page.locator("#performance-root")).toHaveValue("0");
  await page.locator("#performance-mode").selectOption("3");
  await controllerMessage(page, [[0xb0, 20, 127]]);
  await page.waitForTimeout(120);
  expect(await page.evaluate(() => window.__performanceMock.writes.filter(write => write.key === "root"))).toHaveLength(0);
  await page.locator("#performance-mode").selectOption("0");
  await controllerMessage(page, [[0xb0, 20, 127]]);
  await expect(page.locator("#performance-root")).toHaveValue("11");
  await page.getByRole("button", { name: "Remove Root note mapping" }).click();
  await expect(page.locator(".midi-mapping")).toHaveCount(0);
});

test("MIDI disconnect, overflow and leaving Performance clear learn and input ownership", async ({ page }) => {
  await openPerformance(page); await openController(page);
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await page.evaluate(() => { window.__controllerMock.overflow = true; });
  await expect(page.locator("[data-controller-status]")).toContainText("overloaded");
  await expect(page.getByRole("button", { name: "Learn", exact: true })).toHaveAttribute("aria-pressed", "false");
  await page.evaluate(() => { window.__controllerMock.inputs = []; });
  await page.getByRole("button", { name: "Refresh MIDI inputs" }).click();
  await expect(page.locator("[data-controller-status]")).toContainText("disconnected");
  await page.evaluate(() => { window.__controllerMock.inputs = ["Knobs"]; });
  await page.getByRole("button", { name: "Refresh MIDI inputs" }).click();
  await expect(page.locator("[data-controller-status]")).toHaveText("Knobs connected.");
  await page.locator("#controller-input").selectOption("");
  await expect(page.locator("[data-controller-status]")).toContainText("Select a MIDI input");
  await expect.poll(() => page.evaluate(() => window.__controllerMock.connected)).toBe(null);
  await page.getByRole("navigation", { name: "App views" }).getByRole("button", { name: "Setup", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__controllerMock.connected)).toBe(null);
});

test("controller controls and icons stay usable on phone and tablet orientations", async ({ page }) => {
  await openPerformance(page); await openController(page);
  await page.locator("#controller-target").selectOption("master");
  await page.getByRole("button", { name: "Learn", exact: true }).click(); await controllerMessage(page, [[0xb0, 7, 32]]);
  await expect(page.locator(".midi-mapping")).toHaveCount(1);
  for (const [width, height] of [[360, 800], [800, 360], [768, 1024], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    expect(await page.locator(".performance-frame").evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    await page.locator(".midi-controller").scrollIntoViewIfNeeded();
    await page.screenshot({ path: test.info().outputPath(`controller-${width}x${height}.png`) });
  }
  await page.addScriptTag({ content: axeCore.source });
  const results = await page.evaluate(() => window.axe.run(document, { rules: { "color-contrast": { enabled: true } } }));
  expect(results.violations.filter(item => ["serious", "critical"].includes(item.impact))).toEqual([]);
});

test("update notice opens the offered release and can be dismissed without changing sound", async ({ page }) => {
  await openPerformance(page);
  await page.evaluate(async () => {
    const { installUpdateNotice } = await import("/src/updates.js");
    window.__updateCalls = [];
    installUpdateNotice({ host: document.querySelector(".app-root"), invoke: async (command, args) => {
      window.__updateCalls.push({ command, args });
      return command === "check_app_update" ? { version: "0.3.2" } : null;
    } });
  });
  const notice = page.locator(".app-update-notice:not([hidden])");
  await expect(notice).toContainText("BECA 0.3.2 is available.");
  await notice.getByRole("button", { name: "Download update" }).click();
  expect(await page.evaluate(() => window.__updateCalls.at(-1))).toEqual({ command: "open_app_update", args: { version: "0.3.2" } });
  await notice.getByRole("button", { name: "Dismiss update" }).click();
  await expect(notice).toHaveCount(0);
  expect(await page.evaluate(() => window.__performanceMock.writes)).toHaveLength(0);
});

test("signed update waits for a click and falls back safely on verification failure", async ({ page }) => {
  await openPerformance(page);
  await page.evaluate(async () => {
    const { installUpdateNotice } = await import("/src/updates.js");
    window.__updateCalls = [];
    installUpdateNotice({ host: document.querySelector(".app-root"), invoke: async (command, args) => {
      window.__updateCalls.push({ command, args });
      if (command === "check_app_update") return { version: "0.5.0", signed: true };
      if (command === "install_app_update") throw "Could not download or verify the update.";
    } });
  });
  const notice = page.locator(".app-update-notice:not([hidden])");
  await expect(notice).toContainText("Updating restarts BECA");
  expect(await page.evaluate(() => window.__updateCalls.length)).toBe(1);
  await notice.getByRole("button", { name: "Update", exact: true }).click();
  await expect(notice).toContainText("verify the update");
  expect(await page.evaluate(() => window.__updateCalls.at(-1))).toEqual({ command: "install_app_update", args: { version: "0.5.0" } });
  await notice.getByRole("button", { name: "Downloads" }).click();
  expect(await page.evaluate(() => window.__updateCalls.at(-1).command)).toBe("open_app_update");
});

test("leaving Performance during its initial snapshot cannot re-enable hidden controls", async ({ page }) => {
  await openPerformance(page, { waitForReady: false, beforePerformance: () => page.evaluate(() => { window.__performanceMock.readDelay = 800; }) });
  const nav = page.getByRole("navigation", { name: "App views" });
  await nav.getByRole("button", { name: "Setup", exact: true }).click();
  await page.waitForTimeout(1000);
  await expect(page.locator("#performance-bpm")).toBeDisabled();
  expect(await page.evaluate(() => window.__controllerMock.connected)).toBe(null);
  await nav.getByRole("button", { name: "Performance", exact: true }).click();
  await expect(page.locator("#performance-bpm")).toBeEnabled();
});

test("MIDI rack switches modes and edits the selected instrument",async({page},info)=>{
  await openPerformance(page,{beforePerformance:()=>page.evaluate(()=>{
    const mock=window.__performanceMock;
    mock.params.modes.push("Sampler","CC");
    Object.assign(mock.runtime,{
      pads:8,padbase:36,multi:0,layercc:0,usb_layers:0,
      lanes:Array.from({length:5},(_,i)=>[Number(i<4),0,0,100]),
      ccs:[8,9,11,12].map((c,i)=>[1,c,[1,11,74,71][i],i,[50,77,32,89][i]])
    });
  })});
  const rack=page.locator("[data-rack]");
  const fixed=await rack.evaluate(el=>[el.offsetHeight,el.nextElementSibling.offsetTop]);
  const octave=page.locator('[data-slide="lo"]');
  await octave.press("Home");
  await octave.press("ArrowRight");
  await expect(page.locator('[data-rk="lo"]')).toHaveValue("2");
  await page.locator('[data-play-mode="4"]').click();
  await page.locator('[data-rk="pads"]').selectOption("16");
  await expect(page.locator('[data-pad]:visible')).toHaveCount(16);
  expect(await rack.evaluate(el=>[el.offsetHeight,el.nextElementSibling.offsetTop])).toEqual(fixed);
  await page.locator('[data-pad="15"]').click();
  await expect.poll(()=>page.evaluate(()=>window.__performanceMock.writes.map(w=>w.key))).toContain("pad");
  await page.screenshot({path:info.outputPath("sampler.png")});
  await page.locator('[data-rk="multi"]').click();
  await expect(page.locator("[data-part]")).toHaveCount(5);
  await expect(page.locator('[data-part="4"]')).toHaveAttribute("aria-pressed","true");
  await page.locator('[data-rk="pads"]').selectOption("12");
  await expect(page.locator('[data-range]')).toHaveText("36–47");
  await page.locator("[data-rack]").screenshot({path:info.outputPath("sampler-rack.png")});
  await page.locator('[data-part="2"]').click();
  await expect(page.locator('[data-slide="hi"]')).toBeVisible();
  await page.locator('[data-slide="level"]').press("End");
  await expect(page.locator('[data-rk="level"]')).toHaveValue("150");
  const gate=page.locator('[data-rk="gate"]');
  await gate.fill("193");
  await gate.press("Tab");
  await expect.poll(()=>page.evaluate(()=>window.__performanceMock.writes.map(w=>w.key))).toContain("gate3");
  await page.locator('[data-play-mode="5"]').click();
  await expect(page.locator(".rk-cc")).toBeVisible();
  await page.locator('[data-rk="layercc"]').click();
  await page.locator('[data-rk="ccsrc4"]').selectOption("1");
  await expect.poll(()=>page.evaluate(()=>window.__performanceMock.writes.map(w=>w.key))).toContain("ccsrc4");
  await page.locator("[data-rack]").screenshot({path:info.outputPath("channels.png")});
  expect(await page.locator("[data-rack]").evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThan(2);
});


test("Control exposes the same pad count, CC assignments and gates",async({page},info)=>{
  await openPerformance(page);
  await page.evaluate(()=>Object.assign(window.__performanceMock.runtime,{
    mode:4,pads:8,padbase:36,multi:0,layercc:0,usb_layers:0,
    lanes:Array.from({length:5},(_,i)=>[Number(i<4),0,0,100]),
    ccs:[8,9,11,12].map((c,i)=>[1,c,[1,11,74,71][i],i,255])
  }));
  await page.getByRole("navigation",{name:"App views"}).getByRole("button",{name:"Control",exact:true}).click();
  const frame=page.frameLocator(".control-surface-frame");
  await frame.locator('[data-rk="pads"]').selectOption("12");
  await expect(frame.locator("[data-pad]:visible")).toHaveCount(12);
  await frame.locator('[data-play-mode="5"]').click();
  await frame.locator('[data-rk="ccnum1"]').fill("35");
  await frame.locator('[data-rk="ccnum1"]').press("Tab");
  await expect.poll(()=>page.evaluate(()=>window.__performanceMock.writes.map(w=>w.key))).toContain("ccnum1");
  await frame.locator('[data-rk="multi"]').click();
  await expect(frame.locator('[data-rk="gate"]')).toBeVisible();
  await page.screenshot({path:info.outputPath("control-cc.png")});
});

test("Graph zoom, help and module visibility leave the instrument unchanged", async ({page},info)=>{
  await openPerformance(page);
  const changes = () => page.evaluate(()=>window.__performanceMock.writes.length);
  const before = await changes();
  const graph = page.locator(".instrument-scope");
  await expect(graph).toBeVisible();
  await expect(page.locator("[data-energy]")).toHaveText("40%");
  for (const n of [6,12,24]) {
    const zoom = page.getByRole("button",{name:n+" seconds",exact:true});
    await zoom.click();
    await expect(zoom).toHaveAttribute("aria-pressed","true");
    await expect(page.locator(".scope-time span").first()).toHaveText("−"+n+"s");
  }
  await page.getByRole("button",{name:"Performance help"}).click();
  await expect(page.locator("#play-help")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#play-help")).toBeHidden();
  await page.getByRole("button",{name:"Focus controls"}).click();
  const osc = page.getByRole("button",{name:"Oscillators module"});
  await osc.click();
  await expect(page.locator("#performance-wave_a")).toBeHidden();
  await expect(graph).toBeVisible();
  await page.locator(".module-picker").scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath("modules.png")});
  await page.locator(".module-picker").getByRole("button",{name:"All",exact:true}).click();
  await expect(page.locator("#performance-wave_a")).toBeVisible();
  expect(await changes()).toBe(before);
  await page.getByRole("button",{name:"Map MIDI controls"}).click();
  await expect(page.locator("#controller-input")).toBeVisible();
  const nav=page.getByRole("navigation",{name:"App views"});
  await nav.getByRole("button",{name:"Setup",exact:true}).click();
  await expect(page.locator("#wifi-status")).not.toContainText("Connect");
  await expect(page.locator("[data-midi-status]")).not.toContainText("Connect");
  await page.getByRole("button",{name:"USB connection help"}).click();
  await expect(page.locator("#tip-usb")).toBeVisible();
  await page.locator("#tip-usb button").click();
  await expect(page.locator("#tip-usb")).toBeHidden();
});

test("Graph history uses measured time and zooms without sending MIDI", async ({page},info)=>{
  await openPerformance(page,{beforePerformance:()=>page.evaluate(()=>{
    const mock=window.__performanceMock;
    mock.params.modes.push("Sampler","CC");
    Object.assign(mock.runtime,{
      pads:8,padbase:36,multi:0,layercc:0,usb_layers:0,
      lanes:Array.from({length:5},(_,i)=>[Number(i<4),0,0,100]),
      ccs:[8,9,11,12].map((c,i)=>[1,c,[1,11,74,71][i],i,255])
    });
  })});
  const scope=page.locator(".plant-monitor");
  const bounds=await scope.boundingBox();
  await page.evaluate(()=>{ window.__performanceMock.samples=[.99,.1,.18,.27,.25,.32,.49,.35,.3,.28,.21,.23,.22,.38,.43,.72,.69,.38,.29,.26,.3,.34,.33,.41,.53,.45,.62,.65,.38,.24,.31,.39,.45]; });
  await expect.poll(()=>page.evaluate(()=>window.__performanceMock.samples.length),{timeout:22000}).toBeLessThan(5);
  await expect(scope.locator("[data-high]")).toHaveText("99%");
  await expect(scope.locator("[data-low]")).toHaveText("10%");
  await scope.getByRole("button",{name:"12 seconds"}).click();
  await expect(scope.locator("[data-high]")).toHaveText("72%");
  await expect(scope.locator("[data-scope]")).toHaveAttribute("d",/^M.+L/);
  expect(await scope.boundingBox()).toEqual(bounds);
  await page.screenshot({path:info.outputPath("graph.png")});
  await scope.getByRole("button",{name:"24 seconds"}).click();
  await expect(scope.locator("[data-high]")).toHaveText("99%");
  expect(await page.evaluate(()=>window.__performanceMock.writes)).toEqual([]);
});

test("Diagnostics separates firmware repair from the CH345T MIDI check",async({page},info)=>{
  await openPerformance(page);
  await page.evaluate(()=>{
    const api=window.__TAURI_INTERNALS__,original=api.invoke;
    const calls=window.diagCalls=[];
    window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener(){}};
    let event;
    api.transformCallback=cb=>{event=cb;return 5;};
    api.invoke=async(command,args)=>{
      if(command!=="run_diagnostics")return original(command,args);
      calls.push(args);
      const send=(key,note)=>event({payload:{key,status:"ok",note}});
      send("app","BECA 0.4.0 · Windows");
      send("inputs","1 available");
      send("outputs","2 available");
      if(args.profile==="standard"){
        send("usb","COM_TEST");
        send("identity","Standard BECA");
        send("settings","Saved music settings match");
        send("restore","Firmware written and verified");
      } else send("midi","BECA replied through MOUT and MIN");
      await new Promise(resolve=>setTimeout(resolve,200));
    };
  });
  const nav=page.getByRole("navigation",{name:"App views"});
  await nav.getByRole("button",{name:"Diagnostics"}).click();
  const view=page.locator(".diag-screen");
  await view.locator("[data-run]").click();
  await expect(nav.getByRole("button",{name:"Control",exact:true})).toBeDisabled();
  await expect(view.getByText("Checks complete")).toBeVisible();
  await expect(view.getByText("Saved music settings match")).toBeVisible();
  await page.screenshot({path:info.outputPath("diagnostics.png")});
  await view.locator("[data-guide]").click();
  await expect(view.locator("#diagnostic-help")).toBeVisible();
  await view.locator("[data-close]").click();
  await view.locator("[data-fix]").click();
  await expect(view.getByText("Firmware restored")).toBeVisible();
  await view.locator("[data-profile]").selectOption("ch345t");
  await expect(view.getByText("Restore firmware",{exact:true})).toHaveCount(0);
  await view.locator("[data-in]").selectOption("Knobs");
  await view.locator("[data-out]").selectOption("BECA Pads");
  await view.locator("[data-run]").click();
  await expect(view.getByText("BECA replied through MOUT and MIN")).toBeVisible();
  await expect(view.locator("[data-run]")).toBeEnabled();
  expect(await page.evaluate(()=>window.diagCalls.map(c=>[c.profile,c.fix]))).toEqual([["standard",false],["standard",true],["ch345t",false]]);
  expect(await view.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThan(2);
});
