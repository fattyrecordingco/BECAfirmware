//! Standard boards use USB serial. The separate CH345T check is MIDI only.
use super::*;
use serde_json::json;
use std::sync::atomic::{AtomicBool, Ordering};

static BUSY: AtomicBool = AtomicBool::new(false);
pub fn busy() -> bool {
    BUSY.load(Ordering::Acquire)
}
pub(super) struct Guard;
pub(super) fn reserve() -> Result<Guard, String> {
    if BUSY.swap(true, Ordering::AcqRel) {
        return Err("Wait for diagnostics or installation to finish.".into());
    }
    Ok(Guard)
}
impl Drop for Guard {
    fn drop(&mut self) {
        BUSY.store(false, Ordering::Release);
    }
}
type Report<'a> = dyn Fn(&str, &str, &str) + Send + Sync + 'a;

async fn query(port: &str, tag: &'static str) -> Result<Value, String> {
    let name = port.to_string();
    tauri::async_runtime::spawn_blocking(move || {
        let wait=if tag=="HEALTH" { 13500 } else { 5000 };
        run_serial_command_json(&name,&format!("@C {tag}"),tag,wait,1)
          .map_err(|_|format!("No {tag} reply. Check USB, close other serial apps and use the matching BECA firmware."))
    }).await.map_err(err_to_string)?
}
fn valid_mac(mac: &str) -> bool {
    mac.len() == 17
        && mac.split(':').count() == 6
        && mac
            .split(':')
            .all(|s| s.len() == 2 && s.bytes().all(|b| b.is_ascii_hexdigit()))
}
fn identify(v: &Value) -> Result<String, String> {
    let mac = v["mac"].as_str().unwrap_or("");
    if v["product"] != "BECA"
        || v["board"] != "standard"
        || !matches!(v["role"].as_str(), Some("instrument" | "bench"))
        || !valid_mac(mac)
        || v["offset"] != 65536
        || v["capacity"] != 3145728
        || v["flash"] != 4194304
    {
        return Err("Board or flash layout differs from standard BECA. No upload started.".into());
    }
    Ok(mac.to_ascii_lowercase())
}
fn compatible(version: &str, bundled: &str) -> bool {
    let parse = |s: &str| {
        s.split('.')
            .map(str::parse::<u32>)
            .collect::<Result<Vec<_>, _>>()
    };
    matches!((parse(version),parse(bundled)),(Ok(a),Ok(b)) if a.len()==3 && b.len()==3 && a<=b)
}
struct Kit {
    tool: PathBuf,
    folder: PathBuf,
    work: PathBuf,
    version: String,
    digest: String,
}
impl Kit {
    async fn prepare(&self, report: &Report<'_>) -> Result<(), String> {
        use beca_flasher::flash::verify_sha256;
        if !self.tool.is_file() {
            return Err("Reinstall BECA with the included USB programming tool.".into());
        }
        let merged = self.folder.join("beca-merged.bin");
        let bench = self.folder.join("bench.bin");
        let sha = fs::read_to_string(self.folder.join("bench.sha256"))
            .map_err(|_| "Reinstall BECA with its diagnostic image.")?;
        verify_sha256(&bench, sha.trim())
            .await
            .map_err(|_| "Diagnostic image is missing or damaged. Reinstall BECA.")?;
        report("image", "ok", "Diagnostic image verified");
        report("bundle", "running", "Checking the recovery firmware");
        verify_sha256(&merged, &self.digest)
            .await
            .map_err(|_| "Firmware is missing or damaged. Reinstall BECA.")?;
        let data = fs::read(merged).map_err(err_to_string)?;
        let app = data.get(0x10000..).ok_or("Firmware is incomplete.")?;
        if app.first() != Some(&0xe9)
            || app.len() > 3145728
            || fs::metadata(&bench).map_err(err_to_string)?.len() > 3145728
        {
            return Err("Firmware does not fit the standard app partition.".into());
        }
        // Never install a merged image over the bootloader, preferences or partition table.
        fs::create_dir_all(&self.work).map_err(err_to_string)?;
        fs::write(self.work.join("restore.bin"), app)
            .map_err(|_| "Free disk space for the recovery image.")?;
        if fs::read(self.work.join("restore.bin")).map_err(err_to_string)? != app {
            return Err("Recovery file failed verification.".into());
        }
        report(
            "bundle",
            "ok",
            &format!("BECA {} · firmware verified", self.version),
        );
        Ok(())
    }
    async fn tool(&self, port: &str, args: &[&str], file: Option<&Path>) -> Result<String, String> {
        let mut cmd = Command::new(&self.tool);
        apply_background_process_flags(&mut cmd);
        cmd.kill_on_drop(true)
            .args(["--chip", "esp32", "--port", port])
            .args(args);
        if let Some(path) = file {
            cmd.arg(path);
        }
        let out = tokio::time::timeout(Duration::from_secs(125), cmd.output())
            .await
            .map_err(|_| "USB timed out. Reconnect BECA and choose Fix.")?
            .map_err(|_| "The programming tool could not start. Reinstall BECA.")?;
        if !out.status.success() {
            return Err("USB transfer failed. Reconnect the same board and choose Fix.".into());
        }
        Ok(String::from_utf8_lossy(&out.stdout).to_ascii_lowercase())
    }
    async fn upload(&self, port: &str, mac: &str, path: &Path) -> Result<(), String> {
        let id = self.tool(port, &["read-mac"], None).await?;
        if !id.contains("esp32-pico-v3")
            || !id.lines().any(|s| {
                s.trim()
                    .strip_prefix("mac:")
                    .is_some_and(|m| m.trim() == mac)
            })
        {
            return Err("USB identity changed. Reconnect the original BECA.".into());
        }
        self.tool(
            port,
            &["--baud", "460800", "write-flash", "0x10000"],
            Some(path),
        )
        .await?;
        Ok(())
    }
    async fn run(&self, port: &str, fix: bool, report: &Report<'_>) -> Result<(), String> {
        report("image", "running", "Checking the test program");
        self.prepare(report).await?;
        let marker = self.work.join("pending.json");
        let saved = fs::read(&marker)
            .ok()
            .and_then(|b| serde_json::from_slice::<Value>(&b).ok());
        let recovering = saved.is_some();
        let mut before = None;
        let mac = if let Some(token) = saved {
            if !fix {
                return Err(
                    "A restore is pending. Reconnect the original board and choose Fix.".into(),
                );
            }
            let mac = token["mac"]
                .as_str()
                .filter(|s| valid_mac(s))
                .ok_or("Recovery identity unavailable. Use Setup.")?;
            if token["digest"] != self.digest {
                return Err("The recovery version changed. Check the board in Setup.".into());
            }
            report(
                "identity",
                "info",
                "Checking the original board before recovery",
            );
            mac.to_string()
        } else {
            report("identity", "running", "Reading the board identity");
            let health = query(port, "HEALTH").await?;
            let mac = identify(&health)?;
            if health["role"] == "instrument" {
                let v = health["firmware"].as_str().unwrap_or("");
                if !compatible(v, &self.version) {
                    return Err(
                        "This board needs a newer BECA app. Firmware left unchanged.".into(),
                    );
                }
                report("identity", "ok", &format!("Standard BECA · firmware {v}"));
                let settings = query(port, "STATE").await?;
                if !settings["lanes"].is_array() || !settings["mode"].is_number() {
                    return Err("Settings unreadable. Check the board in Setup.".into());
                }
                before = Some(settings);
                report("settings", "ok", "Settings read · separate storage");
            } else if !fix {
                return Err("Diagnostic firmware found. Choose Fix to restore BECA.".into());
            }
            let token = json!({"mac":mac,"digest":self.digest});
            fs::write(&marker, token.to_string())
                .map_err(|_| "Cannot save recovery details on this computer.")?;
            mac
        };
        let bench = if fix {
            None
        } else {
            report("upload", "running", "Installing the test program");
            let result = self.bench(port, &mac, report).await;
            if let Err(ref reason) = result {
                report("upload", "fail", reason)
            }
            Some(result)
        };
        // Restoration is mandatory even if a measurement or diagnostic transfer failed.
        report("restore", "running", "Restoring BECA · keep USB connected");
        let restore = self.work.join("restore.bin");
        self.upload(port, &mac, &restore).await?;
        report("restore", "ok", "Firmware written and verified");
        report("restart", "running", "Waiting for the instrument");
        let final_state = query(port, "HEALTH").await?;
        if identify(&final_state)? != mac
            || final_state["role"] != "instrument"
            || final_state["firmware"] != self.version
        {
            return Err(
                "Firmware did not restart as expected. Reconnect BECA and choose Fix.".into(),
            );
        }
        report("restart", "ok", "BECA restarted on the same board");
        report(
            "rack",
            if final_state["rack"] == 1 {
                "ok"
            } else {
                "fail"
            },
            "MIDI settings validation",
        );
        for (k, name) in [("wifi", "Wi-Fi"), ("ble", "Bluetooth MIDI")] {
            let connected = final_state[k] == 1;
            report(
                k,
                if connected { "ok" } else { "info" },
                &format!(
                    "{name} · {}",
                    if connected {
                        "connected"
                    } else {
                        "no active connection"
                    }
                ),
            );
        }
        let boot = [
            ("prefs", "Settings storage opened", "Check settings storage"),
            (
                "session",
                "Previous session loaded",
                "No saved session found",
            ),
            ("plant", "Plant jack detected", "No plant jack detected"),
            (
                "bleStart",
                "Bluetooth MIDI started",
                "Bluetooth MIDI unavailable",
            ),
            ("output", "Output mode valid", "Check the output selection"),
            (
                "networkSaved",
                "Wi-Fi credentials present",
                "No saved Wi-Fi network",
            ),
            (
                "network",
                "Network ready",
                "Check Wi-Fi or setup access point",
            ),
            (
                "services",
                "Device services ready",
                "Check the device web interface",
            ),
        ];
        for (i, (key, yes, no)) in boot.iter().enumerate() {
            match final_state["boot"][i].as_u64() {
                Some(1) => report(key, "ok", yes),
                Some(2) => report(key, "info", no),
                Some(3) => report(key, "fail", no),
                _ => report(key, "skip", "No startup result"),
            }
        }
        let after = query(port, "STATE").await?;
        fs::remove_file(marker).map_err(|_| "Could not clear the recovery record.")?;
        if let Some(old) = before {
            let keys = [
                "lo",
                "hi",
                "mode",
                "root",
                "scale",
                "bpm",
                "pads",
                "padbase",
                "swing",
                "lanes",
                "layercc",
                "preset",
                "drumsel",
                "clock",
                "note_length_idx",
            ];
            let same = keys.iter().all(|&k| old[k] == after[k])
                && (0..4).all(|c| (0..4).all(|i| old["ccs"][c][i] == after["ccs"][c][i]));
            report(
                "settings",
                if same { "ok" } else { "fail" },
                if same {
                    "Saved music settings match"
                } else {
                    "Settings differ. Review the preset and channel assignments."
                },
            );
        } else if recovering {
            report(
                "settings",
                "info",
                "Recovery completed. Check your saved preset.",
            )
        }
        if let Some(res) = bench {
            res?
        }
        Ok(())
    }
    async fn bench(&self, port: &str, mac: &str, report: &Report<'_>) -> Result<(), String> {
        self.upload(port, mac, &self.folder.join("bench.bin"))
            .await?;
        let h = query(port, "HEALTH").await?;
        if identify(&h)? != mac || h["role"] != "bench" {
            return Err("The test program did not respond.".into());
        }
        report("upload", "ok", "Test program running");
        for (key, pass, note) in [
            ("cpu", h["cores"] == 2, format!("{} CPU cores", h["cores"])),
            (
                "flash",
                h["flash"] == 4194304,
                "4 MB flash · app partition verified".into(),
            ),
            (
                "heap",
                h["heap"].as_u64().unwrap_or(0) > 16384,
                format!("{} bytes available", h["heap"]),
            ),
            (
                "nvs",
                h["nvs"] == 1 && h["free"].as_u64().unwrap_or(0) > 0,
                format!("{} free settings entries", h["free"]),
            ),
        ] {
            report(key, if pass { "ok" } else { "fail" }, &note)
        }
        for id in ["plant1", "plant2"] {
            let a = h[id][0].as_u64();
            let b = h[id][1].as_u64();
            let valid = matches!((a,b),(Some(x),Some(y)) if x<=y && y<=4095);
            report(
                id,
                if valid && a != b {
                    "ok"
                } else if valid {
                    "info"
                } else {
                    "fail"
                },
                &format!(
                    "ADC {}–{} · {}",
                    h[id][0],
                    h[id][1],
                    if a == b { "steady input" } else { "32 samples" }
                ),
            );
        }
        report(
            "encoder",
            "info",
            &format!("A, B, switch {} · turn and press to test", h["encoder"]),
        );
        report(
            "jacks",
            "info",
            &format!("Plant, Aux pin levels {}", h["jacks"]),
        );
        Ok(())
    }
}

#[tauri::command]
pub async fn run_diagnostics(
    app: AppHandle,
    state: State<'_, RuntimeState>,
    serial_port: String,
    profile: String,
    fix: bool,
    input: String,
    output: String,
) -> Result<(), String> {
    let _guard = reserve()?;
    let report = |key: &str, status: &str, note: &str| {
        let _ = app.emit(
            "diagnostic-row",
            json!({"key":key,"status":status,"note":note}),
        );
    };
    report(
        "app",
        "ok",
        &format!(
            "BECA {} · {}",
            app.package_info().version,
            std::env::consts::OS
        ),
    );
    let outputs = bridge_list_midi_outputs();
    let inputs = beca_bridge::controller::list_controller_inputs();
    for (key, count) in [
        ("inputs", inputs.map(|v| v.len())),
        ("outputs", outputs.map(|v| v.len())),
    ] {
        match count {
            Ok(0) => report(key, "info", "No MIDI ports found"),
            Ok(n) => report(key, "ok", &format!("{n} available")),
            Err(_) => report(
                key,
                "fail",
                "Cannot read MIDI ports. Check system MIDI settings.",
            ),
        }
    }
    if profile == "ch345t" {
        if input.is_empty() || output.is_empty() {
            return Err("Connect the new board and select both of its MIDI ports.".into());
        }
        report("midi", "running", "Waiting for the CH345T reply");
        tauri::async_runtime::spawn_blocking(move || {
            beca_bridge::ports::check_ch345(&input, &output).map_err(err_to_string)
        })
        .await
        .map_err(err_to_string)??;
        report("midi", "ok", "BECA replied through MOUT and MIN");
        return Ok(());
    }
    if profile != "standard" {
        return Err("Choose a supported board.".into());
    }
    let _lock = state
        .serial_op_lock
        .try_lock()
        .map_err(|_| "USB is busy. Wait for the current operation to finish.")?;
    if !detect_beca_ports()
        .iter()
        .any(|p| p.likely_beca && p.port_name == serial_port)
    {
        return Err("Select the connected BECA USB port in Setup.".into());
    }
    report("usb", "ok", &serial_port);
    if state.bridge_running().await {
        if !fix {
            return Err(
                "Stop the MIDI bridge, or choose Fix to stop it and restore firmware.".into(),
            );
        }
        stop_bridge_child(state.inner()).await?;
        emit_bridge_event(&app, "status", "stopped", "Stopped for diagnostics");
    }
    report("bridge", "ok", "USB port available");
    let (manifest, path) = bundled_firmware(&app)?;
    let release = manifest
        .latest_stable_for_hardware(HARDWARE_ID)
        .ok_or("No matching firmware. Reinstall BECA.")?;
    let kit = Kit {
        tool: app
            .path()
            .resource_dir()
            .map_err(err_to_string)?
            .join("binaries")
            .join(executable_name("esptool")),
        work: app_data_dir(&app)?.join("diagnostic"),
        folder: path.parent().ok_or("Firmware folder missing.")?.to_owned(),
        version: release.version.clone(),
        digest: release.merged_bin_sha256.clone(),
    };
    let result = kit.run(&serial_port, fix, &report).await;
    *state.cached_control_snapshot.lock().await = None;
    *state.last_control_error.lock().await = None;
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_other_boards_and_layouts() {
        let mut h = json!({"product":"BECA","board":"standard","role":"instrument","offset":65536,"capacity":3145728,"flash":4194304,"mac":"01:23:45:67:89:AB"});
        assert!(identify(&h).is_ok());
        h["board"] = json!("ch345t");
        assert!(identify(&h).is_err());
        h["board"] = json!("standard");
        h["offset"] = json!(0);
        assert!(identify(&h).is_err());
        assert!(!compatible("1.4.0", "1.3.0"));
        assert!(!compatible("unknown", "1.3.0"));
        assert!(compatible("1.3.0", "1.3.0"));
    }
    #[test]
    #[ignore = "Flashes an explicitly selected physical standard BECA"]
    fn bench_round_trip() {
        let port = std::env::var("BECA_BENCH_PORT").expect("Set BECA_BENCH_PORT");
        let root = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        let folder = root.join("resources/firmware");
        let manifest =
            parse_manifest(&fs::read_to_string(folder.join("firmware-manifest.json")).unwrap())
                .unwrap();
        let release = manifest.latest_stable_for_hardware(HARDWARE_ID).unwrap();
        let kit = Kit {
            tool: root.join("binaries").join(executable_name("esptool")),
            folder,
            work: root.join("../../../.beca-cache/bench-test"),
            version: release.version.clone(),
            digest: release.merged_bin_sha256.clone(),
        };
        let failures = std::sync::atomic::AtomicBool::new(false);
        tauri::async_runtime::block_on(kit.run(
            &port,
            std::env::var_os("BECA_BENCH_FIX").is_some(),
            &|k, status, n| {
                println!("{k} {status} {n}");
                if status == "fail" {
                    failures.store(true, Ordering::Release)
                }
            },
        ))
        .unwrap();
        assert!(!failures.load(Ordering::Acquire));
    }
}
