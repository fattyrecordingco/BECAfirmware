import { icon } from "./icons.js";

const key = "beca-workspace-modules-v1";
const symbols = ["clock", "performance", "wave", "envelope", "effects", "lights"];

// Visibility is a workspace preference. Never disable a device parameter here.
export function installModulePicker(screen) {
  const panel = screen.querySelector(".module-picker");
  const cards = [...screen.querySelectorAll(".performance-card")];
  const grid = screen.querySelector(".performance-grid");
  const ids = cards.map(card=>card.querySelector("input,select").id);
  let hidden = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) hidden = new Set(saved.filter(id=>ids.includes(id)));
  } catch { /* Optional local preferences. */ }
  function save() {
    try { localStorage.setItem(key,JSON.stringify([...hidden])); } catch {}
  }
  function add(name, symbol, click) {
    const button = document.createElement("button");
    button.type="button";
    button.className="performance-button";
    button.innerHTML=icon(symbol)+"<span></span>";
    button.lastElementChild.textContent=name;
    button.addEventListener("click",click);
    panel.append(button);
    return button;
  }
  const all=add("All","layout",showAll);
  all.title="Show all controls";
  const switches = cards.map((card,i)=>{
    const button=add("",symbols[i],()=>{
      if (!hidden.delete(ids[i])) hidden.add(ids[i]);
      sync();
      save();
    });
    card.id="module-"+i;
    button.setAttribute("aria-controls",card.id);
    return button;
  });
  const empty=document.createElement("p");
  empty.textContent="Select a module to show its controls.";
  empty.className="performance-status";
  grid.after(empty);
  function anyVisible() { return cards.some((card,i)=>!card.hidden && !hidden.has(ids[i])); }
  function sync() {
    cards.forEach((card,i)=>{
      const button=switches[i];
      const label=card.querySelector("legend").textContent;
      const visible=!hidden.has(ids[i]);
      card.classList.toggle("module-folded",!visible);
      if (button.hidden!==card.hidden) button.hidden=card.hidden;
      if (button.lastElementChild.textContent!==label) {
        button.lastElementChild.textContent=label;
        button.setAttribute("aria-label",label+" module");
      }
      const state=String(visible);
      if (button.getAttribute("aria-pressed")!==state) button.setAttribute("aria-pressed",state);
    });
    empty.hidden=anyVisible();
    all.disabled=!hidden.size;
  }
  function showAll() {hidden.clear();sync();save();}
  sync();
  return {sync,anyVisible,showAll};
}
