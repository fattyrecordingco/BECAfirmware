"""Sign the final public installer bytes, after any platform signing."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import subprocess
import tarfile

ROOT = Path(__file__).resolve().parents[2]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tag")
    args = parser.parse_args()
    output = ROOT / "dist/publish"
    version = json.loads((output / "release-versions.json").read_text())["desktop"]
    if args.tag != f"apps-v{version}":
        raise SystemExit("Tag does not match app version")
    prefix = f"BECA_{version}_"
    files = {
        "windows-x86_64-nsis": prefix + "x64-setup.exe",
        "windows-x86_64-msi": prefix + "x64_en-US.msi",
        "linux-x86_64-appimage": prefix + "amd64.AppImage",
        "linux-x86_64-deb": prefix + "amd64.deb",
        "darwin-x86_64": prefix + "x64.app.tar.gz",
        "darwin-aarch64": prefix + "aarch64.app.tar.gz",
    }
    cli = ROOT / "apps/beca-setup/node_modules/@tauri-apps/cli/tauri.js"
    config = json.loads((ROOT / "apps/beca-setup/src-tauri/tauri.conf.json").read_text())
    public_key = base64.b64decode(config["plugins"]["updater"]["pubkey"]).splitlines()[1]
    manifest = {"version": version, "platforms": {}}
    for platform, name in files.items():
        path = output / name
        if name.endswith(".tar.gz"):
            source, = (ROOT / "dist/installers").rglob(name)
            with tarfile.open(source) as bundle:
                if not any(item.isfile() and ".app/Contents/MacOS/" in item.name and item.mode & 0o111 for item in bundle):
                    raise ValueError(f"No desktop app in {name}")
            path.write_bytes(source.read_bytes())
        subprocess.run(["node", str(cli), "signer", "sign", "--app-version", version, str(path)], check=True,
                       stdout=subprocess.DEVNULL)
        signature = Path(str(path) + ".sig").read_text().strip()
        record = base64.b64decode(signature).splitlines()[1]
        if base64.b64decode(record)[2:10] != base64.b64decode(public_key)[2:10]:
            raise ValueError("Update key differs from the app's public key")
        manifest["platforms"][platform] = {
            "signature": signature,
            "url": f"https://github.com/fattyrecordingco/BECAfirmware/releases/download/{args.tag}/{name}",
        }
    manifest["platforms"]["windows-x86_64"] = manifest["platforms"]["windows-x86_64-nsis"]
    (output / "latest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    sums = [f"{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.name}"
            for path in sorted(output.iterdir()) if path.name != "SHA256SUMS"]
    (output / "SHA256SUMS").write_text("\n".join(sums) + "\n")


if __name__ == "__main__":
    main()
