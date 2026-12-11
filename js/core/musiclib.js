// Dastur ichidagi bepul fon musiqalari (CC0, OpenGameArt) — assets/music/library.json.
// Har bir shablonning "Musiqa" bo'limida: eshitib ko'rish va bir bosishda qo'yish. O'z musiqasini qo'shish ham qoladi.
import { esc, icon, paintIcons } from "../ui.js";

const BASE = "./assets/music/";
let LIB = null, loading = null, prev = null, prevId = "";
export const loadMusicLib = () => LIB ? Promise.resolve(LIB) : (loading ||= fetch(BASE + "library.json").then(r => r.json()).then(j => (LIB = j)).catch(() => (LIB = [])));
const CATS = { monster: [["monster", "Qo'rqinchli / qorong'i"], ["quiz", "Quvnoq"]], quiz: [["quiz", "Quvnoq"], ["monster", "Qo'rqinchli / qorong'i"]] };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
export const stopMusicPreview = () => { try { prev?.pause(); } catch {} prev = null; prevId = ""; };

// cat: "monster" | "quiz" | "any". Panel avval bo'sh chiziladi, ro'yxat yuklangach to'ldiriladi.
export function musicLibHTML(cat, currentUrl) {
  const order = CATS[cat] || [["quiz", "Quvnoq"], ["monster", "Qo'rqinchli / qorong'i"]];
  const body = list => order.map(([c, label]) => { const items = list.filter(x => x.cat === c); if (!items.length) return "";
    return `<div class="ml-group"><h4>${label}</h4>${items.map(x => { const url = BASE + x.file, on = currentUrl === url;
      return `<div class="ml-row${on ? " on" : ""}"><button class="icon-btn sm" data-mlp="${esc(x.id)}" title="Eshitib ko'rish">${icon(prevId === x.id ? "pause" : "play")}</button>
        <button class="ml-pick" data-mlib="${esc(x.id)}"><b>${esc(x.title)}</b><small>${mmss(x.dur)} · ${esc(x.author)}</small></button>${on ? `<span class="ml-on">${icon("check")}</span>` : ""}</div>`; }).join("")}</div>`; }).join("");
  if (LIB) return `<div class="p-sec ml-lib"><h4>Musiqa kutubxonasi <span class="faint">— bepul, mualliflik huquqi muammosiz (CC0)</span></h4>${body(LIB)}</div>`;
  loadMusicLib().then(() => { const el = document.querySelector(".ml-lib[data-wait]"); if (el) { el.outerHTML = musicLibHTML(cat, currentUrl); paintIcons(document.querySelector(".ml-lib")); } });
  return `<div class="p-sec ml-lib" data-wait><h4>Musiqa kutubxonasi</h4><p class="faint">Yuklanmoqda…</p></div>`;
}
// true qaytarsa — hodisa shu yerda ishlangan. L.musicUrl / L.musicName o'rnatiladi.
export function musicLibEvent(e, L, onChange, vol = .7) {
  const pl = e.target.closest("[data-mlp]"), pk = e.target.closest("[data-mlib]");
  if (!pl && !pk) return false;
  const x = (LIB || []).find(m => m.id === (pl || pk).dataset[pl ? "mlp" : "mlib"]); if (!x) return true;
  if (pl) {
    if (prevId === x.id) stopMusicPreview();
    else { stopMusicPreview(); prev = new Audio(BASE + x.file); prev.volume = vol; prev.play().catch(er => { prevId = ""; onChange(false); window.dispatchEvent(new CustomEvent("turon-error", { detail: "Musiqani eshittirib bo'lmadi: " + (er?.message || er) })); }); prevId = x.id; prev.onended = () => { prevId = ""; onChange(false); }; }
    onChange(false); return true;
  }
  stopMusicPreview(); L.musicUrl = BASE + x.file; L.musicName = x.title; if ("music" in L && L.music === "none") L.music = "own";
  onChange(true); return true;
}
