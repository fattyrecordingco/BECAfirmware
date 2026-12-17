"""Launch the actual native shell on iPhone/iPad simulators and save UI evidence."""
import argparse
import json
from pathlib import Path
import subprocess
import time
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("app", type=Path)
parser.add_argument("output", type=Path)
args = parser.parse_args()
args.output.mkdir(parents=True, exist_ok=True)


def simctl(*arguments):
    return subprocess.check_output(["xcrun", "simctl", *arguments], text=True)


scratch = tempfile.TemporaryDirectory()
reader = Path(scratch.name) / "read-screen"
subprocess.run(["swiftc", str(Path(__file__).parent / "tests/visible-instrument.swift"),
                "-o", str(reader)], check=True)
devices = json.loads(simctl("list", "devices", "available", "--json"))["devices"]
choices = [device for runtime, entries in devices.items() if ".iOS-" in runtime
           for device in entries if device.get("isAvailable")]
results = []
for family in ("iPhone", "iPad"):
    device = next((item for item in choices if item["name"].startswith(family)), None)
    if device is None:
        raise RuntimeError(f"No {family} simulator available on this runner")
    udid = device["udid"]
    was_running = device["state"] == "Booted"
    try:
        if not was_running:
            simctl("boot", udid)
        simctl("bootstatus", udid, "-b")
        simctl("install", udid, str(args.app))
        launch = simctl("launch", udid, "com.fattyrecording.beca.apple")
        pid = int(launch.strip().rsplit(" ", 1)[-1])
        started = time.monotonic()
        screen = args.output / f"{family}-portrait.png"
        time.sleep(12)
        while True:
            services = simctl("spawn", udid, "launchctl", "list")
            if not any(line.split()[:1] == [str(pid)] for line in services.splitlines()):
                raise RuntimeError(f"BECA stopped after launch on {device['name']}")
            simctl("io", udid, "screenshot", str(screen))
            text = subprocess.check_output([str(reader), str(screen)], text=True, timeout=90)
            modes = [s for s in ("notes", "arp", "chords", "drums", "sampler") if s in text]
            controls = [s for s in ("panic", "master", "preset", "listen", "synth", "settings") if s in text]
            if len(modes) >= 2 and len(controls) >= 2:
                break
            if time.monotonic() - started > 180:
                raise RuntimeError(f"Instrument did not appear on {device['name']}. See {screen.name}")
            time.sleep(5)
        results.append({"device": device["name"], "launch": "pass",
                        "visible": modes + controls, "checked_after_seconds": round(time.monotonic() - started),
                        "scope": "native simulator display, no physical Bluetooth or audio test"})
    finally:
        if not was_running:
            subprocess.run(["xcrun", "simctl", "shutdown", udid], check=False)
(args.output / "results.json").write_text(json.dumps(results, indent=2) + "\n")
print(json.dumps(results))
