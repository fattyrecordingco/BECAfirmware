import "./diagnostics.css";
import {icon} from "./icons.js";

const hostChecks = {
  app:"Desktop app", release:"App updates", storage:"Local storage", audio:"Browser audio",
  inputs:"MIDI inputs", outputs:"MIDI outputs"
};
const deviceChecks = {
  usb:"USB port",bridge:"MIDI bridge",image:"Test program",bundle:"Included firmware",identity:"Board identity",
  settings:"Saved settings",upload:"Test upload",cpu:"Processor",flash:"Flash memory",heap:"Free memory",
  nvs:"Settings storage",plant1:"Sensor 1",plant2:"Sensor 2",encoder:"Encoder",jacks:"Jack detection",
  restore:"Restore firmware",restart:"Restart",rack:"MIDI channels",wifi:"Wi-Fi",ble:"Bluetooth MIDI"
};
const bootChecks={prefs:"Saved preferences",session:"Music session",plant:"Plant connection",bleStart:"Bluetooth startup",output:"Sound output",networkSaved:"Saved network",network:"Network startup",services:"Device services"};
const states={wait:"Waiting",running:"Checking",ok:"Passed",fail:"Failed",info:"Review",skip:"Skipped"};
export function createDiagnostics({invoke,listen,state,lock,refresh,manual,log}) {
  const page=document.createElement("section");
  page.className="surface-screen diag-screen";
  page.dataset.screenView="diagnostics";
  page.setAttribute("aria-label","Diagnostics");
  page.innerHTML=`<div class="diag-frame">
    <header><h1>Diagnostics</h1><button data-guide>${icon("help")} Troubleshooting</button><button data-export>Copy report</button></header>
    <div class="diag-tools">
      <label>Board<select data-profile><option value="standard">Standard BECA · USB serial</option><option value="ch345t">CH345T · MIDI test</option></select></label>
      <span data-port></span>
      <label hidden>MIDI input<select data-in></select></label>
      <label hidden>MIDI output<select data-out></select></label>
      <button data-run>${icon("diagnostics")} Run diagnostics</button><button data-fix>Fix</button>
    </div>
    <p data-warning></p>
    <div class="diag-status"><strong role="status">Ready</strong><span data-count></span></div>
    <progress aria-label="Completed checks" max="1" value="0"></progress>
    <div class="diag-results"></div>
    <aside popover id="diagnostic-help" class="studio-popover">
      <h2>Troubleshooting</h2>
      <p><b>Older firmware</b> If BECA cannot report its version, back up your settings and install the included firmware in Setup first.</p>
      <p><b>USB</b> Use a data cable. Close Serial Monitor and other BECA windows. Select the correct port in Setup.</p>
      <p><b>Interrupted upload</b> Reconnect the original board. Choose Fix to retry the included firmware. For missing files, reinstall the complete desktop app.</p>
      <p><b>Sensor</b> Connect the electrodes and watch Plant activity. Turn and press the encoder. Check the LEDs and listen through Aux.</p>
      <p><b>CH345T</b> Select the new board’s MIDI input and output. Close other MIDI apps. Check MOUT to GPIO21 and MIN to GPIO22.</p>
      <button data-manual>Open manual</button><button data-close>Close</button>
    </aside>
    <p data-file role="status"></p>
  </div>`;
  const $=s=>page.querySelector(s);
  const profile=$("[data-profile]"), run=$("[data-run]"),fix=$("[data-fix]"),status=$(".diag-status strong");
  const rows=new Map();
  let active=false,port="",generation=0;
  const midi=()=>profile.value==="ch345t";
  function build(){
    rows.clear();
    const results=$(".diag-results");
    results.replaceChildren();
    const sections=[["Computer & app",hostChecks],[midi()?"USB MIDI":"Instrument",midi()?{midi:"CH345T round trip"}:deviceChecks]];
    if(!midi())sections.push(["After restart",bootChecks]);
    for(const [title,entries] of sections){
      const section=document.createElement("section");
      const heading=document.createElement("h2");heading.textContent=title;section.append(heading);
      for(const [key,label] of Object.entries(entries)){
        const row=document.createElement("div");
        row.className="diag-row";
        row.innerHTML=`<b>${label}</b><span></span><small></small>`;
        rows.set(key,row);
        section.append(row);
      }
      results.append(section);
    }
    for(const key of rows.keys()) set(key,"wait","");
    status.textContent="Ready";
    $("[data-file]").textContent="";
    $("[data-warning]").textContent=midi()?"MIDI request only. No firmware upload.":"Run installs a test program, then restores the included firmware. Keep USB connected. Fix stops the bridge and reinstalls firmware.";
    fix.textContent=midi()?"Rescan":"Fix";
    for (const select of [$("[data-in]"),$("[data-out]")]) select.parentElement.hidden=!midi();
    $("[data-port]").hidden=midi();
  }
  function set(key,result,note){
    const row=rows.get(key);if(!row || !states[result])return;
    row.dataset.state=result;
    row.querySelector("span").textContent=states[result];
    row.querySelector("small").textContent=note;
    const complete=[...rows.values()].filter(r=>!["wait","running"].includes(r.dataset.state)).length;
    $("progress").max=rows.size;$("progress").value=complete;
    $("[data-count]").textContent=complete+" / "+rows.size;
    if(result==="running")status.textContent=note;
  }
  async function ports(){
    const id=++generation;
    if(!midi()){
      port=state.selectedPort || "";
      $("[data-port]").textContent=port||"Select USB in Setup";
      return;
    }
    for (const [selector,cmd] of [["[data-in]","controller_inputs"],["[data-out]","list_midi_outputs"]]){
      const names=await invoke(cmd).catch(()=>[]);
      if(id!==generation)return;
      const select=$(selector);
      const old=select.value;
      select.replaceChildren(new Option("Choose a port",""),...names.map(item=>new Option(item.name||item,item.name||item)));
      if(old)select.value=old;
    }
  }
  function receive({key,status:result,note}){
    if(!active)return;
    set(key,result,note);
    log("Diagnostics · "+key+" · "+result+" · "+note);
  }
  async function start(repair){
    if(active || state.flashInProgress || state.wifiOpInFlight){status.textContent="USB is busy. Wait and retry.";return;}
    if(midi()&&repair){await ports();status.textContent="Select both MIDI ports and run again.";return;}
    if(!midi() && port!==(state.selectedPort||"")){await ports();status.textContent="USB port changed. Check the selection and run again.";return;}
    build();
    active=true;
    lock(true);
    for(const el of page.querySelectorAll(".diag-tools button,select,[data-export]"))el.disabled=true;
    let stop,issue="";
    try {
      stop=await listen("diagnostic-row",event=>receive(event.payload));
      try {
        localStorage.setItem("beca-diagnostic-probe","1");
        if(localStorage.getItem("beca-diagnostic-probe")!=="1")throw Error();
        localStorage.removeItem("beca-diagnostic-probe");
        set("storage","ok","Read and write available");
      } catch {set("storage","fail","Allow local storage and check free space.");}
      const audio=Boolean(window.AudioContext||window.webkitAudioContext);
      set("audio",audio?"ok":"info",audio?"Audio engine available":"Use a MIDI output");
      set("release","running","Checking for app updates");
      const update=await invoke("check_app_update").catch(()=>false);
      set("release",update===false||update?.version?"info":"ok",update===false?"Offline · using included files":update?.version?"Version "+update.version+" available":"No newer release found");
      await invoke("run_diagnostics",{serialPort:port,profile:profile.value,fix:repair,input:$("[data-in]").value,output:$("[data-out]").value});
    } catch (e) {
      issue=String(e);
      const current=[...rows].find(([,row])=>row.dataset.state==="running") || ([...rows].some(([,row])=>row.dataset.state==="fail") ? null : [...rows].find(([,row])=>row.dataset.state==="wait"));
      if(current)set(current[0],"fail",issue);
      log("Diagnostics · "+issue);
    } finally {
      if(stop)await Promise.resolve(stop()).catch(()=>{});
      active=false;
      for(const [key,row] of rows) if(["running","wait"].includes(row.dataset.state))set(key,"skip",repair?"Repair only":"Check unavailable");
      const failures=page.querySelectorAll('[data-state="fail"]').length;
      const attention=page.querySelectorAll('[data-state="info"]').length;
      $("[data-count]").textContent=page.querySelectorAll('[data-state="ok"]').length+" passed · "+attention+" to review · "+page.querySelectorAll('[data-state="skip"]').length+" skipped";
      status.textContent=issue || (failures?failures+" failed · see Troubleshooting":repair?"Firmware restored": "Checks complete");
      for(const el of page.querySelectorAll(".diag-tools button,select,[data-export]"))el.disabled=false;
      lock(false);
      if(!midi())await refresh();
    }
  }
  profile.onchange=()=>{build();ports();};
  run.onclick=()=>start(false);fix.onclick=()=>start(true);
  $("[data-guide]").onclick=()=>$("#diagnostic-help").showPopover();
  $("[data-close]").onclick=()=>$("#diagnostic-help").hidePopover();
  $("[data-manual]").onclick=()=>{$("#diagnostic-help").hidePopover();manual();};
  $("[data-export]").onclick=async()=>{
    const report=[...rows.values()].map(row=>[...row.children].map(c=>c.textContent).join(" · ")).join("\n");
    try {await navigator.clipboard.writeText(report);$("[data-file]").textContent="Report copied.";}
    catch {const box=document.createElement("textarea");box.value=report;box.readOnly=true;$("[data-file]").replaceChildren(box);box.select();}
  };
  build();
  return {page,ports};
}
