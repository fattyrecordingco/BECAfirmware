import "./plant-scope.css";

const pitch = ["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"];
const percent = v => Math.round(v*100)+"%";
const put = (node,value) => { if (node.textContent !== value) node.textContent=value; };

// Draw only measurements. Break the line across a gap in the device stream.
export function createPlantScope(host) {
  host.innerHTML = `
    <div class="scope-heading">
      <div class="instrument-energy">Plant <strong data-energy>—</strong></div>
      <span class="instrument-connection" data-signal-state>Waiting</span>
      <div class="scope-window" role="group" aria-label="Graph history">
        ${[6,12,24].map(n=>`<button type="button" aria-label="${n} seconds" data-window="${n}" aria-pressed="${n===24}">${n}s</button>`).join("")}
      </div>
    </div>
    <div class="scope-plot">
      <span class="scope-axis"><span>100</span><span>50</span><span>0%</span></span>
      <svg class="instrument-scope" viewBox="0 0 600 120" preserveAspectRatio="none" role="img" aria-label="Measured plant energy">
        <path class="scope-grid" d="M0 5H600M0 32.5H600M0 60H600M0 87.5H600M0 115H600 ${Array.from({length:13},(_,i)=>"M"+i*50+" 5v110").join(" ")}"/>
        <path data-area/><path data-scope class="scope-trace"/>
      </svg>
      <span class="scope-dot" hidden></span>
      <span class="scope-time"><span>−24s</span><span>−18s</span><span>−12s</span><span>−6s</span><span>Now</span></span>
    </div>
    <div class="scope-midi"><span>MIDI</span><div class="instrument-notes" data-note-chips aria-label="Observed MIDI notes">—</div>
    <span class="scope-range">Low <b data-low>—</b> High <b data-high>—</b></span></div>`;
  const $ = sel=>host.querySelector(sel);
  const windows = [...host.querySelectorAll("[data-window]")];
  const times = [...host.querySelectorAll(".scope-time span")];
  let samples = [], span = 24000, lastNotes = "";
  const dot = $(".scope-dot");
  function plot(now) {
    const visible = samples.filter(s=>now-s.t<=span);
    const line = [], fill = [];
    let previous, low=1, high=0;
    for (const sample of visible) {
      const x = (600*(1-(now-sample.t)/span)).toFixed(2);
      const y = (115-110*sample.value).toFixed(2);
      const gap = !previous || sample.t-previous.t>1600;
      line.push((gap?"M":"L")+x+" "+y);
      if (gap) {
        if (previous) fill.push("V115Z");
        fill.push("M"+x+" 115");
      }
      fill.push("L"+x+" "+y);
      low=Math.min(low,sample.value);
      high=Math.max(high,sample.value);
      previous=sample;
    }
    if (previous) fill.push("V115Z");
    $("[data-scope]").setAttribute("d",line.join(" "));
    $("[data-area]").setAttribute("d",fill.join(" "));
    dot.hidden=!previous;
    if (previous) dot.style.top=(115-110*previous.value)/1.2+"%";
    put($("[data-low]"),previous?percent(low):"—");
    put($("[data-high]"),previous?percent(high):"—");
  }
  for (const button of windows) button.addEventListener("click",()=>{
    span=Number(button.dataset.window)*1000;
    for (const other of windows) other.setAttribute("aria-pressed",String(other===button));
    times.slice(0,4).forEach((tick,i)=>put(tick,"−"+(4-i)*span/4000+"s"));
    plot(samples.at(-1)?.t ?? performance.now());
  });
  function signal(snapshot) {
    if (snapshot.stale) return;
    const value=Number(snapshot.plant?.value);
    const t=performance.now();
    if (Number.isFinite(value) && snapshot.plant?.value != null) {
      const bounded=Math.min(1,Math.max(0,value));
      samples.push({value:bounded,t});
      samples=samples.filter(s=>t-s.t<=24000).slice(-60);
      put($("[data-energy]"),percent(bounded));
      plot(t);
    }
    const notes=(snapshot.notes?.notes || []).filter(n=>Number.isInteger(n)&&n>=0&&n<=127).slice(0,8);
    const key=notes.join(",");
    if (key===lastNotes) return;
    lastNotes=key;
    const chips=$("[data-note-chips]");
    chips.replaceChildren(...notes.map(n=>{
      const chip=document.createElement("span");
      chip.className="note-chip";
      chip.textContent=pitch[n%12]+(Math.floor(n/12)-1);
      chip.title="MIDI "+n;
      return chip;
    }));
    if (!notes.length) put(chips,"—");
  }
  function reset() {
    samples=[];
    lastNotes="";
    plot(0);
    put($("[data-energy]"),"—");
    put($("[data-note-chips]"),"—");
  }
  function setReady(ready) {
    put($("[data-signal-state]"),ready?"Connected":"Waiting");
    host.classList.toggle("instrument-offline",!ready);
    if (!ready && lastNotes) { lastNotes=""; put($("[data-note-chips]"),"—"); }
  }
  return {signal,reset,setReady};
}
