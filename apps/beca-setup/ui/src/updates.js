import { icon } from "./icons.js";

export function installUpdateNotice({ invoke, host }) {
  let lastCheck = -Infinity, checking = false, offered = "";
  const notice = document.createElement("aside");
  notice.className = "app-update-notice"; notice.hidden = true;
  notice.setAttribute("aria-label", "App update");
  notice.innerHTML = `<span role="status"></span><button type="button" class="performance-button">${icon("download")}<span>Download update</span></button><button type="button" class="performance-button icon-button" aria-label="Dismiss update" title="Dismiss update">×</button>`;
  host.appendChild(notice);
  const [action, dismiss] = notice.querySelectorAll("button");
  const label = action.querySelector("span");
  const status = notice.querySelector("[role=status]");
  let install = false;
  action.addEventListener("click", async () => {
    if (action.disabled) return;
    if (!install) {
      try { await invoke("open_app_update", { version: offered }); }
      catch { status.textContent = "Open github.com/fattyrecordingco/BECAfirmware/releases to download the update."; }
      return;
    }
    action.disabled = dismiss.disabled = true;
    label.textContent = "Updating…";
    status.textContent = "Downloading and verifying BECA " + offered;
    try {
      await invoke("install_app_update", { version: offered });
      status.textContent = "Restarting BECA…";
    } catch (error) {
      status.textContent = typeof error === "string" ? error : "Could not install this update.";
      install = false;
      label.textContent = "Downloads";
      action.disabled = dismiss.disabled = false;
    }
  });
  notice.querySelector("[aria-label='Dismiss update']").addEventListener("click", () => { notice.hidden = true; });
  async function check() {
    if (document.hidden || action.disabled || checking || Date.now() - lastCheck < 21600000) return;
    checking = true; lastCheck = Date.now();
    try {
      const update = await invoke("check_app_update");
      if (update?.version && update.version !== offered) {
        offered = update.version;
        install = Boolean(update.signed);
        label.textContent = install ? "Update" : "Download update";
        status.textContent = `BECA ${offered} is available.` + (install ? " Updating restarts BECA." : "");
        notice.hidden = false;
      }
    } catch { lastCheck = Date.now() - 21600000 + 60000; }
    finally { checking = false; }
  }
  document.addEventListener("visibilitychange", check);
  window.addEventListener("online", check);
  check();
}
