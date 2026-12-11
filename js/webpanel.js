// Dastur ichidagi Google Flow / Pinterest paneli (2.0 dagi panel qaytarildi, 2026-12-01).
// Rasmni foydalanuvchi o'zi yaratadi/tanlaydi: Flow'da yuklab olish (Download) yoki rasm ustida o'ng tugma →
// «Turon Gold'ga qo'yish» bosilsa, rasm loyihaga tushadi va chap ro'yxatda tanlangan joyga qo'yiladi, keyin navbat keyingisiga o'tadi.
// Avtomatika yo'q: dastur Flow sahifasini boshqarmaydi, himoyani chetlab o'tmaydi — faqat tayyor rasmni joyiga qo'yadi.
// Yuklab olish main.js (setupWebPartitions → will-download → "flow:image") orqali keladi.
import { esc, icon, toast, copyText, paintIcons } from "./ui.js";

const SITES = {
  flow: { name: "Google Flow", url: "https://labs.google/fx/tools/flow", part: "persist:flow" },
  pinterest: { name: "Pinterest", url: q => "https://www.pinterest.com/search/pins/?q=" + encodeURIComponent(String(q || "").slice(0, 120)), part: "persist:web" }
};
let current = null;

// slots() → [{ label, prompt, done, query }] (har safar yangi holat); onPick(i, url) — rasmni i-joyga qo'yish.
// alive — CSS selektor: sahifada shu element qolmasa (boshqa qadamga o'tilsa) panel o'zi yopiladi.
export function openWebPanel({ projectId, title = "Rasmlar", slots, onPick, alive, site = "flow" }) {
  current?.close();
  let sel = Math.max(0, slots().findIndex(s => !s.done)), off = [], timer = 0;
  const el = document.createElement("div"); el.className = "webpanel"; el.id = "webPanel";
  const srcOf = k => { const s = SITES[k]; return typeof s.url === "function" ? s.url(slots()[sel]?.query || slots()[sel]?.label || "") : s.url; };
  el.innerHTML = `<div class="wp-head"><div class="seg sm" id="wpSite">${Object.entries(SITES).map(([k, s]) => `<button data-site="${k}" class="${k === site ? "on" : ""}">${s.name}</button>`).join("")}</div>
      <span class="wp-hint">Rasmni <b>yuklab oling</b> yoki rasm ustida <b>o'ng tugma → «Turon Gold'ga qo'yish»</b> — chapda belgilangan joyga tushadi.</span>
      <button class="btn sm ghost" id="wpBack" title="Orqaga">${icon("chevL")}</button><button class="icon-btn sm" id="wpX" title="Yopish">${icon("x")}</button></div>
    <div class="wp-body"><div class="wp-side"><b>${esc(title)}</b><p class="faint" style="margin:0;font-size:11.5px">Joyni bosing — prompti nusxalanadi, Flow'ga <b>Ctrl+V</b> qiling.</p>
      <div class="wp-prompts grow" id="wpList"></div><button class="btn sm ghost" id="wpAll">${icon("copy")} Hamma promptlar</button></div>
      <webview id="wpView" src="${esc(srcOf(site))}" partition="${SITES[site].part}" allowpopups></webview></div>`;
  document.body.append(el); paintIcons(el);
  const list = el.querySelector("#wpList"); let view = el.querySelector("#wpView");
  // webview seansi (partition) ochilgandan keyin o'zgarmaydi — sayt almashganda yangi webview qo'yiladi
  const swap = k => { const w = document.createElement("webview"); w.id = "wpView"; w.setAttribute("partition", SITES[k].part); w.setAttribute("allowpopups", ""); w.setAttribute("src", srcOf(k)); view.replaceWith(w); view = w; };
  const paint = () => {
    const S = slots(); sel = Math.min(sel, Math.max(0, S.length - 1));
    list.innerHTML = S.map((s, i) => `<div class="wp-q${i === sel ? " on" : ""}${s.done ? " done" : ""}" data-wq="${i}"><b>${s.done ? "✓" : i + 1}</b><span>${esc(s.label)}</span></div>`).join("") || `<p class="faint">Ro'yxat bo'sh</p>`;
    list.querySelector(".wp-q.on")?.scrollIntoView({ block: "nearest" });
  };
  const next = () => { const S = slots(); for (let k = 1; k <= S.length; k++) { const j = (sel + k) % S.length; if (!S[j].done) { sel = j; return; } } };
  const put = url => {
    const S = slots(); if (!S.length) return;
    const i = sel; try { onPick(i, url); } catch (er) { toast(String(er?.message || er), true); return; }
    toast(`${i + 1}-joyga qo'yildi`); next(); paint();
  };
  paint(); turon.flow.target(projectId).catch(() => {});
  off.push(turon.flow.onImage(d => { if (d?.url) put(d.url); }));
  off.push(turon.flow.onImageUrl(async d => {   // zaxira yo'l: rasm havolasi (yuklab bo'lmaganda)
    try { const r = await turon.media.fromUrl(projectId, d.url); put(r.url); } catch (er) { toast("Rasmni olib bo'lmadi. Flow'dagi «Download» tugmasini bosing.", true); }
  }));
  el.onclick = e => {
    const q = e.target.closest("[data-wq]"); if (q) { sel = +q.dataset.wq; paint(); const p = slots()[sel]?.prompt; if (p) { copyText(p); } return; }
    const st = e.target.closest("[data-site]"); if (st) { el.querySelectorAll("[data-site]").forEach(b => b.classList.toggle("on", b === st)); swap(st.dataset.site); return; }
    if (e.target.closest("#wpAll")) copyText(slots().map((s, i) => `${i + 1}. ${s.prompt}`).join("\n\n"));
    if (e.target.closest("#wpBack")) { try { if (view.canGoBack()) view.goBack(); } catch {} }
    if (e.target.closest("#wpX")) close();
  };
  const onKey = e => { if (e.key === "Escape" && document.getElementById("modal")?.hidden !== false) close(); };
  document.addEventListener("keydown", onKey);
  if (alive) timer = setInterval(() => { if (!document.querySelector(alive)) close(); else paint(); }, 1500);
  function close() {
    if (current !== api) return;
    current = null; clearInterval(timer); document.removeEventListener("keydown", onKey);
    off.forEach(f => { try { f?.(); } catch {} }); turon.flow.release?.().catch(() => {}); el.remove();
  }
  const api = { close, refresh: paint };
  return current = api;
}
export const closeWebPanel = () => current?.close();
