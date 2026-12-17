export const channelNames = ["Notes","Chords","Arp","Drums","Sampler","","","CC A","CC B","Percussion","CC C","CC D"];
const modes = ["Notes","Arp","Chords","Drums","Sampler","CC"];
const paths = [
  "M4 16h4m2-6h5m2-5h4", "M3 18h3m3-5h3m3-5h3m1-5h2",
  "M5 6h14M5 12h14M5 18h14", "M3 8h2m5 0h2m6 0h2M6 16h2m6 0h2",
  "M5 6h4v3H5zM15 6h4v3h-4zM5 15h4v3H5zM15 15h4v3h-4z",
  "M5 4v16m7-16v16m7-16v16M3 8h4m3 8h4m3-6h4"
];
const each = (count, render) => Array.from({length:count}, (_,i)=>render(i)).join("");
const pressed = (node,on) => {
  if (node.getAttribute("aria-pressed") !== String(on)) node.setAttribute("aria-pressed", String(on));
};
const put = (node, value) => { if (node.textContent !== String(value)) node.textContent = value; };
const icon = i => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[i]}" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" fill="none"/></svg>`;
const numeric = (key, label, max, min=0) => `<label>${label}<input type="number" inputmode="numeric" min="${min}" max="${max}" step="1" data-rk="${key}"></label>`;
const slider = (key,label,max,min=0)=>`<div class="rk-fader">
  <label><span>${label}</span><input type="number" aria-label="${label} value" inputmode="numeric" min="${min}" max="${max}" step="1" data-rk="${key}"></label>
  <input type="range" aria-label="${label}" min="${min}" max="${max}" step="1" data-slide="${key}">
</div>`;
const toggle = (key, label) => `<button type="button" data-rk="${key}" aria-pressed="false">${label}</button>`;
const css = `
.rack,.rk-modes {--ink:var(--text,#edf7f1);--mint:var(--accent,#67e3bc);--edge:var(--line,var(--border,#3b4c50));--base:var(--panel-ghost,#121c1d);color:var(--ink);font:600 13px/1.35 "Segoe UI",sans-serif;font-variant-numeric:tabular-nums;min-width:0;container-type:inline-size}
.rack [hidden],.rk-modes [hidden]{display:none!important}
.rack {padding:12px;border:1px solid var(--edge);background:var(--panel,#182124);border-radius:10px;margin:10px 0}
.rack *, .rk-modes * {box-sizing:border-box;min-width:0}
.rack button,.rack input,.rack select,.rk-modes button{min-height:44px;padding:6px 10px;color:inherit;font:inherit;letter-spacing:normal;line-height:1.2;border:1px solid var(--edge);background:var(--base);border-radius:7px;touch-action:manipulation;transition:background .15s,transform .12s,border-color .15s;cursor:pointer}
.rack :is(button,input,select):hover,.rk-modes button:hover{border-color:var(--mint)}
.rack :focus-visible,.rk-modes :focus-visible{outline:2px solid var(--mint);outline-offset:2px}
.rack button:disabled,.rk-modes button:disabled{opacity:.55;cursor:default}
.rack button:active,.rk-modes button:active{transform:translateY(2px)}.rack .rk-pads button:active,.rack .rk-send:active{background:var(--mint);color:var(--on-accent,#10271f)}.rack :is(button,input,select){scroll-margin-top:90px}
.rack button[aria-pressed=true],.rk-modes button[aria-pressed=true],.rack .rk-pads button.hit{color:var(--on-accent,#10271f);background:var(--mint);border-color:var(--mint);box-shadow:none}
.rk-modes{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px}
.rk-modes button{display:flex;align-items:center;justify-content:center;gap:6px;padding:6px 2px}
.rk-modes svg{width:24px;height:24px}
.rk-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.rk-row strong{font:600 12px/1.4 ui-monospace,monospace;letter-spacing:.03em;color:var(--mint);margin-right:auto}
.rack label{display:grid;gap:4px;font-size:12px;margin:0;color:inherit}
.rack input,.rack select{font-size:16px;width:100%;padding:6px}
.rk-bank,.rk-cc,.rk-parts{border-top:1px solid var(--edge);padding-top:12px;margin-top:12px}
.rk-map{display:grid;grid-template-columns:104px 104px 1fr;align-items:end;gap:12px}
.rk-map output{justify-self:end;text-align:right;font:600 14px/1.3 ui-monospace,monospace;align-self:center}
.rk-map output span{display:block;font:600 11px/1.8 "Segoe UI",sans-serif}
.rk-map select{font-weight:700;color:var(--mint);border-color:var(--mint)}
.rk-pads{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;margin-top:12px}
.rk-pads[data-count="12"]{grid-template-columns:repeat(6,1fr)}
.rk-pads button{display:flex;position:relative;align-items:start;justify-content:space-between;flex-direction:column;min-height:72px;font:700 19px/1.25 ui-monospace,monospace;background:linear-gradient(142deg,color-mix(in srgb,var(--mint) 12%,transparent),transparent),var(--base);box-shadow:inset 0 -3px #0002}
.rk-pads button:after{content:"";position:absolute;right:9px;top:10px;width:6px;height:6px;background:currentColor;border-radius:6px 0 6px 0;opacity:.65}
.rk-pads small{font-size:11px;font-weight:500;align-self:end}
.rk-cc{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.rk-route,.rk-edit{display:grid;gap:8px;grid-template-columns:1fr 1fr;align-items:end}
.rk-route>label:last-of-type,.rk-route>.rk-row,.rk-route>.rk-send{grid-column:1/-1}
.rk-route output{min-width:3ch;text-align:right;font:600 14px monospace}
.rk-meter{flex:1;height:16px;background:repeating-linear-gradient(90deg,transparent 0 5px,var(--panel,#182124) 5px 7px),linear-gradient(to right,var(--mint) var(--value,0%),var(--edge) 0)}
.rk-channels{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-bottom:12px}
.rk-channels button{display:grid;grid-template-columns:1fr auto;align-items:center;text-align:left;gap:6px;padding:9px;position:relative}
.rk-channels b{font:600 13px ui-monospace,monospace}
.rk-channels svg{width:21px;height:21px}
.rk-channels span{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:3px}
.rk-channels span:after{content:"";flex:none;width:7px;height:7px;border-radius:50%;border:1.5px solid currentColor}
.rk-channels [data-on="1"] span:after{background:var(--mint);border-color:var(--mint)}
.rk-channels [aria-pressed=true][data-on="1"] span:after{background:currentColor;border-color:currentColor}
.rk-channels button[aria-pressed=true] {box-shadow:inset 0 -3px #0002}
.rk-parts summary{display:flex;align-items:center;gap:6px;cursor:pointer;min-height:44px;width:fit-content}
.rk-parts summary:before{content:"+";font:600 17px monospace}
.rk-parts details[open] summary:before{content:"−"}
.rk-edit{grid-template-columns:1.3fr repeat(3,1fr)}
.rk-rhythm{width:100%;display:block;height:28px;margin-top:10px;color:var(--mint);background:repeating-linear-gradient(to right,var(--edge) 0 1px,transparent 1px 6.25%)}
.rk-foot{display:block;font:500 12px/1.5 "Segoe UI",sans-serif;margin-top:8px}
@container(max-width:700px){.rk-cc{grid-template-columns:1fr 1fr}.rk-pads,.rk-pads[data-count]{grid-template-columns:repeat(4,1fr)}.rk-edit{grid-template-columns:1fr 1fr}.rk-channels button{padding:6px}.rk-pads button{min-height:60px;padding:7px}.rk-row strong{flex-basis:100%}.rk-row button{padding:5px 8px}}
@container(max-width:530px){
.rk-channels{grid-template-columns:repeat(6,minmax(0,1fr))}
.rk-channels button{grid-column:span 2;font-size:12px;gap:3px}
.rk-channels button:nth-last-child(-n+2){grid-column:span 3}
.rk-map{grid-template-columns:1fr 1fr 1fr;gap:6px}
.rk-map output{font-size:12px}
}
@media(max-width:640px){.rk-modes{grid-template-columns:repeat(3,1fr)}.rk-modes button{font-size:12px}.rk-modes svg{width:19px}}
#rack-modes{grid-template-columns:repeat(3,1fr)}
.rack{display:flex;flex-direction:column;height:338px;overflow:hidden;padding:0}
.rack[hidden]{display:none!important}
.rack>.rk-row>[data-jump]{min-width:52px;margin-right:auto;color:var(--mint)}
.rack>.rk-row{padding:7px 12px;border-bottom:1px solid var(--edge);flex:none}
.rk-space{position:relative;flex:1;overflow:auto;overflow-anchor:none;scrollbar-width:thin;scrollbar-color:var(--edge) transparent;scrollbar-gutter:stable;padding:0 12px 10px;min-height:0}
.rk-space>div{border:0;margin:0;padding:10px 0 0}
.rk-space .rk-parts {min-height:100%}
.rk-space .rk-edit,.rk-pitch,.rk-time{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 18px;align-items:center}
.rk-pitch .rk-octaves{grid-column:1/-1;display:grid;grid-template-columns:repeat(8,1fr);gap:4px;margin:6px 0}
.rk-octaves span{display:grid;place-items:end center;height:54px;padding-bottom:7px;background:var(--base);border:1px solid var(--edge);border-radius:4px;font:600 12px monospace}
.rk-octaves [data-active="true"]{border-color:var(--mint);color:var(--mint);box-shadow:inset 0 5px var(--mint);background:var(--panel-muted,var(--base))}
.rk-fader label{display:flex;align-items:center;justify-content:space-between;gap:3px}
.rk-fader label span{line-height:1.2}
.rack .rk-fader input[type=number]{width:5.2em;min-height:32px;flex:none;padding:3px 4px;font-size:14px;color:var(--mint);text-align:right;font-variant-numeric:tabular-nums}
.rack .rk-fader input[type=range]{appearance:none;display:block;width:100%;height:44px;margin:0;padding:0 2px;background:transparent;accent-color:var(--mint);border:0;touch-action:pan-y;cursor:ew-resize}
.rack .rk-fader input::-webkit-slider-runnable-track{height:5px;border-radius:4px;background:linear-gradient(to right,var(--mint) var(--fill,0%),var(--edge) 0)}
.rack .rk-fader input::-webkit-slider-thumb{appearance:none;width:15px;height:24px;border-radius:5px;margin-top:-10px;background:var(--mint);border:2px solid var(--base);box-shadow:0 0 0 1px var(--mint)}
.rack .rk-fader input:active::-webkit-slider-thumb{border-color:var(--ink)}
.rk-drum{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.rk-drum button{min-height:68px}
.rk-space .rk-map{grid-template-columns:92px 1fr auto;align-items:center;gap:16px}
.rk-space .rk-pads{margin-top:4px}
.rk-space .rk-cc{gap:10px}
.rk-route input[type=number]{min-height:36px;font-size:14px;padding:4px}
.rk-space .rk-route{gap:5px}
.rk-space .rk-route select{min-height:40px;font-size:14px}
.rk-space .rk-route .rk-row{flex-wrap:nowrap}.rack [data-jump]{width:68px}.rack>.rk-row>button{flex-shrink:0}.rack .rk-space input[type=number]::-webkit-inner-spin-button{opacity:1}
.rk-space .rk-foot{margin:0}
.rk-space .rk-rhythm{margin-top:4px}
.rk-space [data-hint]{padding:4px 0}
@container(min-width:701px){.rk-space .rk-edit{grid-template-columns:.85fr repeat(3,1fr);gap:12px}.rk-space .rk-edit:has(.rk-fader[hidden]){grid-template-columns:repeat(3,1fr)}}
@container(max-width:700px){.rack>.rk-row strong{flex-basis:auto}.rk-fader label{min-height:36px}.rk-space .rk-map{grid-template-columns:74px 1fr auto;gap:8px}.rk-map .rk-fader label{flex-wrap:wrap}.rk-space .rk-cc{grid-template-columns:repeat(2,1fr)}}
@container(max-width:480px){.rk-space{padding:0 8px 8px;scrollbar-gutter:auto}.rack>.rk-row{gap:3px;padding:6px;flex-wrap:nowrap}.rack>.rk-row>[data-jump]{width:48px;min-width:42px;padding:2px}.rack>.rk-row>[data-panic]{padding:4px 2px}.rack>.rk-row button{font-size:11px;padding:4px 5px}.rack>.rk-row strong{font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rk-space .rk-parts {min-height:100%}
.rk-space .rk-edit,.rk-pitch,.rk-time{gap:6px}.rk-fader label span{font-size:11px}.rk-space .rk-fader input[type=number]{width:4.3em;font-size:16px}.rk-drum button{font-size:11px;padding:4px}.rk-map output span{max-width:70px}.rk-space .rk-map{grid-template-columns:62px 1fr auto}.rk-space .rk-pads button{min-height:50px}.rk-octaves span{font-size:11px}.rk-space .rk-parts .rk-channels button{font-size:11px}}
@media(max-width:700px){.rack{height:400px}}
@media(prefers-reduced-motion:reduce){.rack button,.rk-modes button{transition:none;transform:none}}
`;

// One editor across the USB bridge, phone, WebView and embedded player.
export function createRack(host, send, strip = null) {
  const doc = host.ownerDocument;
  if (!doc.querySelector("#rack-style")) {
    const style = doc.createElement("style");
    style.id = "rack-style";
    style.textContent = css;
    doc.head.append(style);
  }
  host.classList.add("rack");
  host.hidden = true;
  host.innerHTML = `
    <div class="rk-row"><strong data-route></strong><button type="button" data-jump hidden>Parts</button>${toggle("multi","Multichannel")}${toggle("layercc","CC layers")}<button type="button" data-panic>Panic</button></div>
    <div class="rk-space" tabindex="0" role="region" aria-label="Instrument settings">
    <div class="rk-parts">
      <div class="rk-channels" role="group" aria-label="Edit MIDI channel">${each(5,i=>`<button type="button" data-part="${i}"><b>0${i+1}</b>${icon([0,2,1,3,4][i])}<span>${channelNames[i]}</span></button>`)}</div>
      <div class="rk-edit">${toggle("lane","On")}${slider("gate","Length · ms",2000)}${slider("delay","Swing · %",60)}${slider("level","Velocity · %",150,1)}</div>
      <svg class="rk-rhythm" viewBox="0 0 800 24" preserveAspectRatio="none" aria-hidden="true">${each(8,()=>'<rect y="5" height="14" rx="3" fill="currentColor"/>')}</svg>
      <details class="rk-foot"><summary>Timing help</summary>Length 0 follows the instrument. Swing delays alternate clock steps.</details>
    </div>
    <div class="rk-pitch" role="group" aria-label="Octave range">
      <div class="rk-octaves" aria-hidden="true">${each(8,i=>`<span>C${i+1}</span>`)}</div>
      ${slider("lo","Low octave",8,1)}${slider("hi","High octave",8,1)}
    </div>
    <div class="rk-drum" role="group" aria-label="Drum parts">${["Kick","Snare","Closed hat","Open hat","Tom 1","Tom 2","Ride","Crash"].map((name,i)=>`<button type="button" data-kit="${i}">${name}</button>`).join("")}</div>
    <div class="rk-time">${slider("bpm","Tempo · bpm",240,20)}${slider("swing","Swing · %",60)}</div>
    <div class="rk-bank">
      <div class="rk-map" role="group" aria-label="Sampler channel 5">
        <label>Pads<select data-rk="pads"><option>8</option><option>12</option><option>16</option></select></label>
        ${slider("padbase","First note",112)}
        <output><span>Notes</span><b data-range></b></output>
      </div>
      <div class="rk-pads">${each(16,i=>`<button type="button" data-pad="${i}">${String(i+1).padStart(2,"0")}<small></small></button>`)}</div>
    </div>
    <div class="rk-cc">${each(4,i=>`<div class="rk-route">
      <div class="rk-row">${toggle("ccon"+(i+1),"CC "+ "ABCD"[i])}<span class="rk-meter"></span><output>—</output></div>
      ${numeric("ccch"+(i+1),"Channel",16,1)}${numeric("ccnum"+(i+1),"CC number",119)}
      <label>Source<select data-rk="ccsrc${i+1}"><option value="0">Energy</option><option value="1">Inverted</option><option value="2">Smoothed</option><option value="3">Movement</option></select></label>
      <button type="button" class="rk-send" data-send="${i}" aria-label="Send CC ${"ABCD"[i]}">Send ${"ABCD"[i]}</button>
    </div>`)}</div>
    <small class="rk-foot" data-hint hidden></small></div>`;
  const $ = sel=>host.querySelector(sel);
  const all = sel=>[...host.querySelectorAll(sel)];
  const controls = Object.fromEntries(all("[data-rk]").map(el=>[el.dataset.rk,el]));
  let part = 0, state = {}, ready = false, previousMode, wasMulti = false;
  const local = new Map();
  const space=$(".rk-space");
  const faders=Object.fromEntries(all("[data-slide]").map(el=>[el.dataset.slide,el]));
  let dragging=null;
  const jump=$("[data-jump]");
  function updateJump() { put(jump,space.scrollTop>40?"↑ Parts":"↓ "+(jump.dataset.target||"Edit")); }
  space.addEventListener("scroll",updateJump,{passive:true});
  function paintFader(key,v) {
    const input=faders[key];
    if (!input || input===dragging) return;
    if (input.value!==String(v)) input.value=v;
    const fill=(input.value-input.min)/(input.max-input.min)*100+"%";
    if (input.style.getPropertyValue("--fill")!==fill) input.style.setProperty("--fill",fill);
  }
  function paintOctaves(lo,hi) {
    all(".rk-octaves span").forEach((el,i)=>{
      const active=String(i+1>=lo && i+1<=hi);
      if (el.dataset.active!==active) el.dataset.active=active;
    });
  }
  if (strip) {
    strip.classList.add("rk-modes");
    if (!strip.children.length) {
      strip.innerHTML = each(6,i=>`<button type="button" data-play-mode="${i}">${modes[i]}</button>`);
      strip.addEventListener("click",e=>{
        const target=e.target.closest("[data-play-mode]");
        if (target) write("mode",Number(target.dataset.playMode));
      });
    }
    [...strip.children].forEach((el,i)=>el.insertAdjacentHTML("afterbegin",icon(i)));
  }
  function write(key,value) {
    if (!ready && key !== "mode") return;
    if (!["pad","panic","sendcc"].includes(key)) {
      const until=performance.now()+700;
      local.set(key,{value,until});
      if (key==="lo" && value>Number(controls.hi.value)) local.set("hi",{value,until});
      if (key==="hi" && value<Number(controls.lo.value)) local.set("lo",{value,until});
      render(state,ready);
    }
    send(key,value);
  }
  function change(el) {
    const field = el.dataset.rk;
    const key = el.closest(".rk-edit") ? field+(part+1) : field;
    if (el.tagName === "BUTTON") write(key,Number(el.getAttribute("aria-pressed") !== "true"));
    else if (el.value !== "" && el.checkValidity()) write(key,Number(el.value));
    else { el.value = el.defaultValue; el.blur(); render(state,ready); }
  }
  host.addEventListener("keydown",event=>{
    if (event.key==="Enter" && event.target.tagName==="INPUT") {
      event.preventDefault();
      event.target.blur();
    }
  });
  // Preview locally at pointer speed. Commit one device write on release or key step.
  host.addEventListener("input",e=>{
    const el=e.target, key=el.dataset.slide;
    if (!key) return;
    dragging=el;
    controls[key].value=el.value;
    el.style.setProperty("--fill",(el.value-el.min)/(el.max-el.min)*100+"%");
    if (key==="lo" || key==="hi") paintOctaves(Number(controls.lo.value),Number(controls.hi.value));
    if (key==="padbase") put($("[data-range]"),el.value+"–"+(+el.value+Number(controls.pads.value)-1));
  });
  host.addEventListener("change",e=>{
    const key=e.target.dataset.slide;
    if (key) {
      if (dragging && dragging!==e.target) return;
      dragging=null;
      controls[key].value=e.target.value;
      change(controls[key]);
    } else if (e.target.dataset.rk) change(e.target);
  });
  host.addEventListener("pointercancel",()=>{dragging=null;render(state,ready);});
  host.addEventListener("click",e=>{
    const button = e.target.closest("button");
    if (!button || button.disabled) return;
    const d = button.dataset;
    if (d.jump!=null) {
      if (space.scrollTop>40) space.scrollTop=0;
      else {
        const panel=$(".rk-pitch:not([hidden]), .rk-drum:not([hidden]), .rk-bank:not([hidden]), .rk-cc:not([hidden])");
        if (panel) space.scrollTop=panel.offsetTop;
      }
    }
    else if (d.part != null) { part = Number(d.part); render(state,ready); }
    else if (d.kit != null) {
      const mask=all("[data-kit]").reduce((m,b,i)=>m | (Number(b.getAttribute("aria-pressed")==="true")<<i),0);
      write("drumsel",mask^(1<<Number(d.kit)));
    }
    else if (d.pad != null) write("pad",Number(d.pad));
    else if (d.send != null) write("sendcc",Number(d.send));
    else if (d.panic != null) write("panic",1);
    else if (d.rk) change(button);
  });
  const pads = all("[data-pad]");
  function notes(active=[]) {
    if (host.hidden || $(".rk-bank").hidden || $(".rk-pads").hidden) return;
    pads.forEach((pad,i)=>pad.classList.toggle("hit",active.includes(Number(controls.padbase.value)+i)));
  }
  function render(next,connected=true) {
    state = next;
    const supported = next.lanes?.length === 5 && next.ccs?.length === 4;
    const aux = Number(next.outputmode) === 2 || next.outputmode === "aux out";
    ready = Boolean(supported && connected && !aux);
    if (!ready) { dragging=null; local.clear(); pads.forEach(el=>el.classList.remove("hit")); }
    const get = (key,value)=>{
      const pending = local.get(key);
      if (pending && performance.now()<pending.until && Number(value)!==pending.value) return pending.value;
      local.delete(key);
      return Number(value);
    };
    const mode = get("mode",next.mode);
    if (strip) [...strip.children].forEach((el,i)=>{
      pressed(el,i===mode);
      if (i>=4 || !strip.classList.contains("mode-buttons")) el.disabled = !connected || (i>=4 && !supported) || (aux && i>=3);
    });
    const legacy = connected && !aux && next.lanes?.length === 7;
    host.hidden = (!supported && !legacy) || aux || !connected;
    if (legacy) {
      host.firstElementChild.hidden=true;
      for (const el of space.children) el.hidden = !el.hasAttribute("data-hint");
      put($("[data-hint]"),"Update BECA firmware to use the MIDI rack.");
      return;
    }
    host.firstElementChild.hidden=false;
    $("[data-panic]").hidden = Boolean(doc.querySelector("#panicButton"));
    if (host.hidden) return;
    const multi = Boolean(get("multi",next.multi) || next.usb_layers);
    if (previousMode!==mode || wasMulti!==multi) { space.scrollTop=0; dragging=null; }
    if (multi && mode<5 && (!wasMulti || previousMode!==mode)) part = [0,2,1,3,4][mode];
    previousMode = mode;
    wasMulti = multi;
    const count = get("pads",next.pads);
    const base = get("padbase",next.padbase);
    const channel = [1,1,1,10,5][mode];
    const set = (key,v)=>{
      const el = controls[key];
      if (dragging && faders[key]===dragging) return;
      paintFader(key,v);
      if (el.tagName==="BUTTON") pressed(el,Boolean(v));
      else if ((doc.activeElement!==el || el.tagName==="SELECT") && el.value!==String(v)) el.value=String(v);
    };
    set("multi",multi);
    controls.multi.disabled = Boolean(next.usb_layers);
    put(controls.multi,next.usb_layers ? "USB layers" : "Multichannel");
    const layerCC = get("layercc",next.layercc);
    controls.layercc.hidden = !multi;
    set("layercc",layerCC);
    const label = mode===5 ? "MIDI · Control change" : "Ch "+channel+" · "+(mode<3 ? modes[mode] : channelNames[channel-1]);
    put($("[data-route]"),multi ? "MIDI · Channels" : label);
    const editingSampler = multi && part===4;
    const pitch=multi ? part<3 : mode<3;
    const drums=multi ? part===3 : mode===3;
    $(".rk-pitch").hidden=!pitch;
    $(".rk-time").hidden=multi || mode>=4 || Number(next.clock)===1;
    $(".rk-drum").hidden=!drums;
    if (pitch) {
      set("lo",get("lo",next.lo??1));
      set("hi",get("hi",next.hi??8));
      paintOctaves(Number(controls.lo.value),Number(controls.hi.value));
    }
    if (drums) {
      const mask=get("drumsel",next.drumsel??255);
      all("[data-kit]").forEach((el,i)=>pressed(el,Boolean(mask&(1<<i))));
    }
    set("bpm",get("bpm",next.bpm??120));
    set("swing",get("swing",next.swing??0));
    $(".rk-bank").hidden = mode!==4 && !editingSampler;
    $(".rk-pads").hidden = mode!==4;
    $(".rk-cc").hidden = mode!==5 && !(multi && layerCC);
    $(".rk-parts").hidden = !multi;
    jump.hidden=!multi;
    $("[data-route]").hidden=multi;
    const target=pitch?"Pitch":drums?"Drums":mode===4?"Pads":"Range";
    if (jump.dataset.target!==target) jump.dataset.target=target;
    if (jump.title!==target+" controls") jump.title=target+" controls";
    updateJump();
    const hint = $("[data-hint]");
    const hintText = multi && mode===5 && !layerCC ? "Turn on CC layers to send control changes." :
      mode===4 && multi && !get("lane5",next.lanes[4][0]) ? "Turn on Sampler in channel 5 for plant triggers." :
      mode===5 ? "Enable MIDI Learn in your DAW, then press Send." : "";
    hint.hidden = !hintText;
    put(hint,hintText);
    const grid = $(".rk-pads");
    if (mode!==4 || grid.dataset.count!==String(count) || grid.dataset.base!==String(base)) {
      pads.forEach(el=>el.classList.remove("hit"));
    }
    if (mode===4 || editingSampler) {
      set("padbase",base);
      set("pads",count);
      if (dragging!==faders.padbase) put($("[data-range]"),base+"–"+(base+count-1));
    }
    if (mode===4) {
      if (grid.dataset.count!==String(count)) grid.dataset.count=count;
      if (grid.dataset.base!==String(base)) grid.dataset.base=base;
      pads.forEach((pad,i)=>{
        pad.hidden = i>=count;
        pad.disabled = Boolean(next.io_muted || next.plant_auto_mute);
        put(pad.querySelector("small"),"N "+(base+i));
        pad.setAttribute("aria-label","Pad "+(i+1)+", MIDI note "+(base+i));
      });
    }
    if (!$(".rk-cc").hidden) all(".rk-route").forEach((el,i)=>{
      const data = next.ccs[i];
      ["ccon","ccch","ccnum","ccsrc"].forEach((name,j)=>{
        const key = name+(i+1);
        set(key,get(key,data[j]));
        controls[key].setAttribute("aria-label","CC "+"ABCD"[i]+" "+["enabled","channel","number","source"][j]);
      });
      el.querySelector(".rk-send").disabled = Boolean(next.io_muted || next.plant_auto_mute || (multi && !layerCC) || controls["ccon"+(i+1)].getAttribute("aria-pressed") !== "true");
      const value = data[4];
      put(el.querySelector("output"),value>127?"—":value);
      el.querySelector(".rk-meter").style.setProperty("--value",(value>127?0:value/127*100)+"%");
    });
    if (!multi) return;
    all("[data-part]").forEach((el,i)=>{
      pressed(el,i===part);
      const enabled=get("lane"+(i+1),next.lanes[i][0]);
      if (el.dataset.on!==String(enabled)) {
        el.dataset.on=enabled;
        el.setAttribute("aria-label","Channel "+(i+1)+" "+channelNames[i]+(enabled?", on":", off"));
      }
    });
    const [on,gate,swing,level] = ["lane","gate","delay","level"].map((key,j)=>{
      const value = get(key+(part+1),next.lanes[part][j]);
      set(key,value);
      return value;
    });
    put(controls.lane,channelNames[part]+(on?" · On":" · Off"));
    controls.delay.closest(".rk-fader").hidden=Number(next.clock)===1;
    const step = Number(next.step_ms) || 30000/(Number(next.bpm)||120);
    $(".rk-rhythm").hidden=Number(next.clock)===1;
    all(".rk-rhythm rect").forEach((rect,i)=>{
      rect.setAttribute("x",100*i+(i%2?swing:0));
      rect.setAttribute("width",Math.min(96-(i%2?swing:0),gate?Math.max(4,gate*100/step):70));
      rect.setAttribute("opacity",on ? .28+level/210 : .12);
    });
  }
  function midi(status,key,value) {
    if (host.hidden || $(".rk-bank").hidden || $(".rk-pads").hidden) return;
    if ((status & 15) !== 4) return;
    if ((status & 240) === 0xb0 && [120,123].includes(key)) return notes([]);
    const pad = pads[key-Number(controls.padbase.value)];
    if (pad && !pad.hidden && [128,144].includes(status & 240)) pad.classList.toggle("hit",(status & 240)===144 && value>0);
  }
  return {render,notes,midi};
}
