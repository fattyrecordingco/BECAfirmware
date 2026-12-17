use serde::Serialize;
use serde_json::Value;
use std::time::Duration;

#[derive(Serialize)]
pub struct AppUpdate {
    version: String,
    signed: bool,
}

fn version_tuple(value: &str) -> Option<[u32; 3]> {
    let parts: Vec<_> = value.split('.').collect();
    if parts.len() != 3
        || parts
            .iter()
            .any(|s| s.is_empty() || !s.bytes().all(|b| b.is_ascii_digit()))
    {
        return None;
    }
    Some([
        parts[0].parse().ok()?,
        parts[1].parse().ok()?,
        parts[2].parse().ok()?,
    ])
}

fn newer_release(releases: &Value, current: &str) -> Option<AppUpdate> {
    let current = version_tuple(current)?;
    releases
        .as_array()?
        .iter()
        .filter_map(|release| {
            if release["draft"].as_bool() != Some(false)
                || release["prerelease"].as_bool() != Some(false)
            {
                return None;
            }
            let version = release["tag_name"].as_str()?.strip_prefix("apps-v")?;
            let parsed = version_tuple(version)?;
            let has_installers = release["assets"].as_array()?.iter().any(|asset| {
                asset["name"].as_str().is_some_and(|name| {
                    name.starts_with(&format!("BECA_{version}_"))
                        && (name.ends_with(".msi")
                            || name.ends_with(".dmg")
                            || name.ends_with(".deb"))
                })
            });
            let signed = release["assets"]
                .as_array()?
                .iter()
                .any(|a| a["name"] == "latest.json");
            (has_installers && parsed > current).then_some((parsed, version, signed))
        })
        .max_by_key(|(parsed, _, _)| *parsed)
        .map(|(_, version, signed)| AppUpdate {
            signed,
            version: version.to_string(),
        })
}

#[tauri::command]
pub async fn check_app_update(app: tauri::AppHandle) -> Result<Option<AppUpdate>, String> {
    let response = reqwest::Client::builder()
        .timeout(Duration::from_secs(8))
        .build()
        .map_err(|e| e.to_string())?
        .get("https://api.github.com/repos/fattyrecordingco/BECAfirmware/releases?per_page=20")
        .header("User-Agent", "BECA-update-check")
        .send()
        .await
        .map_err(|e| e.to_string())?
        .error_for_status()
        .map_err(|e| e.to_string())?;
    let body = response.text().await.map_err(|e| e.to_string())?;
    let releases: Value = serde_json::from_str(&body).map_err(|e| e.to_string())?;
    Ok(newer_release(
        &releases,
        &app.package_info().version.to_string(),
    ))
}

fn release_root(version: &str) -> String {
    format!("https://github.com/fattyrecordingco/BECAfirmware/releases/download/apps-v{version}/")
}

fn allowed_asset(version: &str, url: &str) -> bool {
    let Some(suffix) = url.strip_prefix(&format!("{}BECA_{version}_", release_root(version)))
    else {
        return false;
    };
    matches!(
        (std::env::consts::OS, std::env::consts::ARCH, suffix),
        ("windows", "x86_64", "x64-setup.exe" | "x64_en-US.msi")
            | ("macos", "x86_64", "x64.app.tar.gz")
            | ("macos", "aarch64", "aarch64.app.tar.gz")
            | ("linux", "x86_64", "amd64.AppImage" | "amd64.deb")
    )
}

#[tauri::command]
pub async fn install_app_update(
    app: tauri::AppHandle,
    state: tauri::State<'_, super::RuntimeState>,
    version: String,
) -> Result<(), String> {
    use tauri_plugin_updater::UpdaterExt;
    let available = check_app_update(app.clone())
        .await
        .map_err(|_| "Check your internet connection.")?
        .filter(|item| item.version == version && item.signed)
        .ok_or("Check for updates again.")?;
    let endpoint = format!("{}latest.json", release_root(&available.version));
    let updater = app
        .updater_builder()
        .endpoints(vec![endpoint
            .parse()
            .map_err(|_| "Invalid update address.")?])
        .and_then(|builder| builder.timeout(Duration::from_secs(30)).build())
        .map_err(|_| "Update setup failed.")?;
    let update = updater
        .check()
        .await
        .map_err(|_| "No update for this installer.")?
        .filter(|update| {
            update.version == version && allowed_asset(&version, update.download_url.as_str())
        })
        .ok_or("No matching update.")?;
    if super::diagnostics::busy() {
        return Err("Wait for diagnostics to finish.".into());
    }
    // Tauri verifies the signature before returning the bytes.
    let bytes = update
        .download(|_, _| {}, || {})
        .await
        .map_err(|_| "Could not download or verify the update.")?;
    let guard = super::diagnostics::reserve()?;
    let serial = state
        .serial_op_lock
        .try_lock()
        .map_err(|_| "USB is busy. Try again when the transfer finishes.")?;
    super::stop_bridge_child(state.inner()).await?;
    update
        .install(bytes)
        .map_err(|_| "Installation failed. Check permissions or use Downloads.")?;
    drop(serial);
    drop(guard);
    app.request_restart();
    Ok(())
}

#[tauri::command]
pub async fn open_app_update(version: String) -> Result<(), String> {
    if version_tuple(&version).is_none() {
        return Err("Invalid app version".into());
    }
    let url =
        format!("https://github.com/fattyrecordingco/BECAfirmware/releases/tag/apps-v{version}");
    tauri::async_runtime::spawn_blocking(move || {
        #[cfg(target_os = "windows")]
        let result = std::process::Command::new("explorer.exe").arg(&url).spawn();
        #[cfg(target_os = "macos")]
        let result = std::process::Command::new("open").arg(&url).spawn();
        #[cfg(not(any(target_os = "windows", target_os = "macos")))]
        let result = std::process::Command::new("xdg-open").arg(&url).spawn();
        result.map(|_| ()).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn only_new_stable_app_releases_with_installers_are_offered() {
        let releases = json!([
          {"tag_name":"instrument-v9.0.0","draft":false,"prerelease":false,"assets":[]},
          {"tag_name":"apps-v0.4.0","draft":false,"prerelease":true,"assets":[{"name":"BECA_0.4.0_x64.msi"}]},
          {"tag_name":"apps-v0.3.2","draft":false,"prerelease":false,"assets":[]},
          {"tag_name":"apps-v0.3.1","draft":false,"prerelease":false,"assets":[{"name":"BECA_0.3.1_x64.msi"}]}
        ]);
        assert_eq!(newer_release(&releases, "0.3.0").unwrap().version, "0.3.1");
        assert!(newer_release(&releases, "0.3.1").is_none());
        assert!(version_tuple("0.3.2/../../bad").is_none());
        assert!(version_tuple("+1.0.0").is_none());
        assert!(!allowed_asset(
            "0.4.0",
            "https://example.com/BECA_0.4.0_x64-setup.exe"
        ));
        assert!(!allowed_asset(
            "0.4.0",
            &format!("{}BECA_0.4.0_../other", release_root("0.4.0"))
        ));
        let next = json!([{"tag_name":"apps-v0.4.0","draft":false,"prerelease":false,
          "assets":[{"name":"BECA_0.4.0_x64_en-US.msi"},{"name":"latest.json"}]}]);
        assert!(newer_release(&next, "0.3.1").unwrap().signed);
        assert!(newer_release(&next, "0.4.0").is_none());
    }
}
