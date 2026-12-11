// Umumiy yordamchilar: ikonkalar, xabarlar, dialog, formatlash.
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const ASSET = "./assets/";
export const uid = () => crypto.randomUUID();
export const sleep = ms => new Promise(r => setTimeout(r, ms));

const ICONS = {
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  ratio: '<rect x="3" y="6" width="12" height="12" rx="2"/><rect x="17" y="4" width="4" height="16" rx="1"/>',
  cut: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  home: '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  tv: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  user: '<circle cx="12" cy="7" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  timer: '<path d="M10 2h4"/><circle cx="12" cy="14" r="8"/><path d="M12 14l3-3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sticker: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
  sfx: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  font: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  bg: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  trans: '<rect x="2" y="6" width="9" height="12" rx="1"/><rect x="13" y="6" width="9" height="12" rx="1"/><path d="M9 12h6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>', chevR: '<path d="m9 18 6-6-6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  upload: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  play: '<path d="M7 4v16l13-8z"/>', pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
  skipB: '<path d="M19 20 9 12l10-8zM5 19V5"/>', skipF: '<path d="m5 4 10 8-10 8zM19 5v14"/>',
  vol: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/>',
  volX: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  paste: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/>',
  zoomIn: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6M11 8v6"/>',
  zoomOut: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeX: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.4-1"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/>',
  film: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M16 7l3 3M14 9l2 2"/>',
  grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
  up: '<path d="m18 15-6-6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  ext: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  ans: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  broadcast: '<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5"/>',
  telegram: '<path d="m22 3-20 8 7 2 2 7 4-5 5 4z"/><path d="m9 13 13-10"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8"/>',
  youtube: '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/>'
};
export const icon = (n, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ""}</svg>`;
export function paintIcons(root = document) { root.querySelectorAll("i[data-i]").forEach(el => { if (!el.firstChild) el.innerHTML = icon(el.dataset.i); }); }

let toastTm = 0;
export function toast(msg, bad = false) {
  const t = $("#toast"); t.textContent = msg; t.classList.toggle("bad", bad); t.hidden = false;
  t.setAttribute("role", bad ? "alert" : "status"); t.setAttribute("aria-live", bad ? "assertive" : "polite");   // yordamchi texnologiyalar o'qiydi
  clearTimeout(toastTm); toastTm = setTimeout(() => { t.hidden = true; }, Math.min(12000, (bad ? 5200 : 2600) + String(msg).length * 30));   // uzun xabar uzoqroq turadi
}
// Xato matni: qaysi bosqich (IPC kanalidan), sabab turi va qayta urinish yo'li. Kalit/token qiymatlari matnga kirmaydi.
const STAGE = { "ai:text": "AI matn", "ai:generate": "AI matn", "ai:tts": "AI ovoz", "ai:image": "AI rasm", "ai:video": "AI video (Veo)", "ai:describe": "Rasmni tasvirlash", "ai:findLogo": "Logoni topish",
  "speech:align": "Ovozni matnga moslash", "speech:words": "Nutqni aniqlash", "speech:geminiText": "Ovozni matnga aylantirish", "speech:getModel": "Nutq modelini yuklash", "stock:search": "Stok rasmlar",
  "media:fromUrl": "Rasmni yuklash", "media:import": "Faylni qo'shish", "projects:save": "Saqlash", "projects:load": "Loyihani ochish", "export:finish": "Eksport (yakuniy yozish)", "export:write": "Eksport (yozish)", "keys:test": "Kalitni tekshirish", "keys:testModel": "Modelni tekshirish" };
export function errorReason(s) {
  if (/Sozlamalar →|Bekor qilindi/.test(s)) return "";
  if (/\((401|403)\)|API key not valid|PERMISSION_DENIED|invalid.?api.?key/i.test(s)) return "kalit noto'g'ri yoki bu xizmatga ruxsat yo'q — Sozlamalar → API kalitlar.";
  // Gemini rasm modellari bepul kalitda ishlamaydi (kvota «limit: 0») — eng ko'p uchraydigan «Gemini rasm yaratmayapti» sababi
  if (/(\(429\)|quota|RESOURCE_EXHAUSTED)/i.test(s) && /limit:\s*0|free.?tier|image/i.test(s)) return "Gemini rasm yaratish odatda bepul kalitda ishlamaydi (Google rasm uchun to'lov yoqilgan kalit talab qiladi). Google AI Studio'da billing yoqing yoki rasmlarni «Google Flow» / galereyadan qo'ying.";
  if (/\(429\)|quota|RESOURCE_EXHAUSTED|rate.?limit/i.test(s)) return "limit yoki kvota tugagan — birozdan keyin qayta urinib ko'ring yoki boshqa kalit qo'shing.";
  if (/\(404\)|not found|is not supported/i.test(s) && /model|Gemini|OpenAI|Claude/i.test(s)) return "model topilmadi yoki yopilgan — Sozlamalar → Modellar bo'limida boshqasini tanlang.";
  if (/\((500|502|503|504)\)|UNAVAILABLE|overloaded|INTERNAL/i.test(s)) return "xizmat vaqtincha band — bir daqiqadan keyin qayta urinib ko'ring.";
  if (/Internetga ulanib bo'lmadi|Failed to fetch|ERR_INTERNET|ENOTFOUND|network/i.test(s)) return "internet aloqasini tekshirib, qayta urinib ko'ring.";
  if (/SAFETY|blocked|mazmun cheklovi|PROHIBITED/i.test(s)) return "mazmun cheklovi — matn yoki promptni o'zgartirib qayta urinib ko'ring.";
  return "";
}
export function errorText(e) {
  const raw = String(e?.message || e || "Noma'lum xato"), ch = /^Error invoking remote method '([^']+)'/.exec(raw)?.[1];
  const s = raw.replace(/^Error invoking remote method '[^']+': (Error: )?/, "").replace(/(key|token|Bearer)[=: ]+[A-Za-z0-9._\-]{16,}/gi, "$1=••••");
  if (/No handler registered/i.test(s)) return "Dasturning bu qismi ishga tushmadi. Dasturni yopib qayta oching; takrorlansa adminga yozing.";
  if (/Array buffer allocation failed|Out of memory/i.test(s)) return "Xotira yetmadi. Boshqa dasturlarni yopib qayta urinib ko'ring.";
  const stage = STAGE[ch], why = errorReason(s);
  return (stage ? stage + ": " : "") + s + (why ? " — " + why : "");
}

/// Oddiy dialog: html + tugmalar. Natija — bosilgan tugma qiymati (yopilsa null).
// Klaviatura: ochilganda fokus dialog ichiga o'tadi, Tab dialog ichida aylanadi, Escape yopadi, yopilganda fokus chaqirgan tugmaga qaytadi.
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
export function trapFocus(card, e) {
  if (e.key !== "Tab") return;
  const f = [...card.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent !== null || x === document.activeElement); if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  else if (!card.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
}
export function modal(html, buttons = [{ v: "ok", l: "Yopish", cls: "gold" }], onMount) {
  return new Promise(resolve => {
    const m = $("#modal"), card = $("#modalCard"), opener = document.activeElement;
    card.innerHTML = html + `<div class="modal-actions">${buttons.map(b => `<button class="btn ${b.cls || ""}" data-mv="${b.v}">${esc(b.l)}</button>`).join("")}</div>`;
    paintIcons(card);
    const h = card.querySelector("h1, h2, h3"); if (h) { h.id = h.id || "modalTitle"; card.setAttribute("aria-labelledby", h.id); } else card.removeAttribute("aria-labelledby");
    card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true");
    m.hidden = false;
    const close = v => { m.hidden = true; m.onclick = null; document.removeEventListener("keydown", key, true); try { if (opener && document.contains(opener)) opener.focus(); } catch {} resolve(v); };
    const key = e => { if (m.hidden) return; if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(null); } else trapFocus(card, e); };
    document.addEventListener("keydown", key, true);
    m.onclick = e => {
      const b = e.target.closest("[data-mv]");
      if (b) { const v = b.dataset.mv; if (onMount?.validate && v !== "cancel" && onMount.validate(v, card) === false) return; close(v); }
      else if (e.target === m) close(null);
    };
    if (typeof onMount === "function") onMount(card); else onMount?.mount?.(card);
    setTimeout(() => { if (m.hidden || card.contains(document.activeElement)) return; (card.querySelector("[autofocus], input, textarea, select") || card.querySelector(".modal-actions .gold, .modal-actions .btn"))?.focus(); }, 0);
  });
}
export const confirmBox = (title, text, okLabel = "Ha", danger = false) =>
  modal(`<h3>${esc(title)}</h3><p class="muted">${esc(text)}</p>`, [{ v: "cancel", l: "Bekor qilish", cls: "ghost" }, { v: "ok", l: okLabel, cls: danger ? "danger" : "gold" }]).then(v => v === "ok");

export function fmt(t, tenths = true) {
  t = Math.max(0, t || 0);
  const m = Math.floor(t / 60), s = t - m * 60;
  return String(m).padStart(2, "0") + ":" + (tenths ? s.toFixed(1).padStart(4, "0") : String(Math.floor(s)).padStart(2, "0"));
}
export function ago(ts) {
  if (!ts) return "";
  const d = (Date.now() - ts) / 1000;
  if (d < 60) return "hozirgina";
  if (d < 3600) return Math.floor(d / 60) + " daqiqa oldin";
  if (d < 86400) return Math.floor(d / 3600) + " soat oldin";
  return new Date(ts).toLocaleDateString("uz-UZ");
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast("Nusxalandi"); return true; }
  catch { toast("Nusxalab bo'lmadi", true); return false; }
}
export function debounce(fn, ms) { let t = 0; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

// Matn yoziladigan joylar (Probel shu yerda harf; boshqa hamma joyda — faqat play/pauza)
export const TYPING = 'textarea,select,[contenteditable="true"],input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=color]):not([type=button]):not([type=file])';
// Probel tugma/slayderni bosib yubormasin: faqat play/pauza (har bir montaj oynasi o'zi tinglaydi)
for (const ev of ["keydown", "keyup"]) window.addEventListener(ev, e => {
  if (e.code !== "Space" || e.target.closest?.(TYPING)) return;
  e.preventDefault();
  if (ev === "keydown" && e.target !== document.body) e.target.blur?.();
}, true);
// Tavsifda YouTube taymkod bloki bormi: "0:00 Nom" bilan boshlanadigan qator va kamida yana bitta taymkodli qator.
// Oddiy matndagi "0:00" (masalan "soat 0:00 da") taymkod bloki deb hisoblanmaydi.
export function hasChapterBlock(desc) {
  const s = String(desc || "");
  return /^\s*0?0:00(?::00)?\s+\S/m.test(s) && (s.match(/^\s*\d{1,2}:\d{2}(?::\d{2})?\s+\S/gm) || []).length >= 2;
}
