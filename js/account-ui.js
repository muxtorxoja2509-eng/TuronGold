// Hisob va litsenziya interfeysi: Sozlamalar → Hisob, texnik ishlar / majburiy yangilanish / litsenziya oynalari,
// e'lonlar va masofadan o'chirilgan modullar. Ma'lumot main jarayondagi account.js dan keladi.
import { $, esc, icon, toast, paintIcons } from "./ui.js";
import { gateInfo } from "./gate.js";

export let acc = null;
let upd = { state: "idle" };
const BOT_URL = "https://t.me/Turongold_bot";
const RELEASES_PAGE = "https://github.com/hamroz-2003/turon-gold-releases/releases/latest";
const subs = new Set();
// shablon → funksiya bayrog'i
const FLAG = { quiz: "quiz", monster: "monster", cards: "comparison", explainer: "explainer", stickman: "story", uzbek: "story", anim: "story", ready: "ready", custom: "custom_template" };
export const featureOn = id => { const f = acc?.features; const k = FLAG[id] || id; return !f || f[k] !== false; };
export const onAccount = fn => { subs.add(fn); return () => subs.delete(fn); };

const PLAN = { trial: "Sinov", month: "1 oy", year: "1 yil" };
const STATE = {
  active: ["ok", "Faol"], none: ["", "Faollashtirilmagan"], expired: ["bad", "Muddati tugagan"], offline_expired: ["bad", "Internetga ulanish kerak"],
  blocked: ["bad", "Bloklangan"], revoked: ["bad", "Bekor qilingan"], device_revoked: ["bad", "Bu kompyuter uzilgan"]
};
const fmtDate = s => s ? new Date(s).toLocaleDateString("uz-UZ", { year: "numeric", month: "long", day: "numeric" }) : "—";

export async function initAccount() {
  try { acc = await turon.account.status(); } catch { acc = null; }
  turon.account.onChange(s => { const before = JSON.stringify(acc?.features); acc = s; gate(); announce(); subs.forEach(fn => { try { fn(s, before !== JSON.stringify(s.features)); } catch {} }); });
  // interfeys xatolari — main faqat foydalanuvchi roziligi bo'lsa yuboradi
  window.addEventListener("error", e => { if (e.error) turon.account.error({ name: e.error.name, message: e.error.message, stack: e.error.stack }); });
  window.addEventListener("unhandledrejection", e => { const r = e.reason; turon.account.error({ name: r?.name || "Rejection", message: r?.message || String(r), stack: r?.stack || "" }); });
  try { upd = await turon.updates.state(); } catch {}
  turon.updates?.onChange(u => { upd = { appVersion: upd.appVersion, ...u }; updBar(); if (acc?.must_update) gate(); });
  gate(); announce(); updBar();
}

// To'sib qo'yuvchi oynalar: texnik ishlar → majburiy yangilanish → litsenziya
function gate() {
  let el = $("#accGate");
  const s = acc; let html = "";
  if (s?.maintenance?.on) html = `<div class="acc-card"><span class="acc-ic">${icon("gear")}</span><h2>Texnik ishlar</h2><p>${esc(s.maintenance.message || "Texnik ishlar olib borilmoqda. Birozdan keyin qayta urinib ko'ring.")}</p><button class="btn" data-acc="refresh">${icon("refresh")} Qayta tekshirish</button></div>`;
  else if (s?.must_update) html = `<div class="acc-card"><span class="acc-ic">${icon("download")}</span><h2>Yangilash kerak</h2><p>Bu versiya (${esc(s.version)}) endi qo'llab-quvvatlanmaydi. Kamida ${esc(s.min_version || "")} versiyasini o'rnating.</p>
      ${updLine()}<div class="row" style="justify-content:center">${upd.state === "ready" ? `<button class="btn gold" data-acc="install">${icon("refresh")} Yangilash va qayta ochish</button>` : ["checking", "downloading"].includes(upd.state) ? "" : `<button class="btn gold" data-acc="update">${icon("download")} Yangi versiyani yuklab olish</button>`}<button class="btn" data-acc="refresh">${icon("refresh")} Qayta tekshirish</button></div></div>`;
  else if (s && !s.allowed) html = `<div class="acc-card"><span class="acc-ic">${icon("key")}</span><h2>Litsenziya kaliti</h2><p>${esc(gateReason(s))}</p>${keyForm()}</div>`;
  if (!html) { el?.remove(); return; }
  if (!el) { el = document.createElement("div"); el.id = "accGate"; el.className = "acc-gate"; document.body.appendChild(el); el.onclick = onClick; el.onkeydown = e => { if (e.key === "Enter" && e.target.id === "accKey") $("#accGo")?.click(); }; }
  el.innerHTML = html; paintIcons(el);
}
const gateReason = s => ({ expired: "Kalitingiz muddati tugagan. Yangi kalit oling.", offline_expired: "Litsenziyani tekshirish uchun internetga ulaning.", blocked: "Kalit bloklangan. Admin bilan bog'laning.", revoked: "Kalit bekor qilingan.", device_revoked: "Bu kompyuter kalitdan uzilgan." })[s.state] || "Dasturdan foydalanish uchun litsenziya kalitini kiriting.";
const keyForm = () => `<div class="acc-key"><input class="input" id="accKey" placeholder="TG-XXXX-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false" maxlength="40"><button class="btn gold" id="accGo" data-acc="activate">${icon("check")} Faollashtirish</button></div><div class="err-msg" id="accErr"></div>
  <div class="acc-bot"><p>Kalitingiz yo'qmi? Kalitni Telegram'dagi <b>@Turongold_bot</b> orqali olasiz.</p><button class="btn gold" data-acc="bot">${icon("telegram")} @Turongold_bot orqali kalit olish</button></div>
  <p class="faint" style="margin:6px 0 0">Bir kalit — kalitdagi qurilmalar soni chegarasigacha (kompyuter yoki telefon).</p>`;

async function onClick(e) {
  const b = e.target.closest("[data-acc]"); if (!b) return;
  const a = b.dataset.acc;
  if (a === "refresh") { b.disabled = true; try { acc = await turon.account.refresh(); } finally { b.disabled = false; } gate(); }
  if (a === "update") { if (upd.apk) turon.updates.install();   // Android: APK ilova ichida yuklanadi (GitHub sahifasi ochilmaydi)
    else if (upd.state === "manual" && upd.url) turon.shell.open(upd.url); else if (upd.packaged && acc?.update) turon.update(); else turon.shell.open(RELEASES_PAGE); }
  if (a === "install") turon.updates.install();
  if (a === "bot") turon.shell.open(BOT_URL);
  if (a === "activate") {
    const inp = $("#accKey"), err = $("#accErr"), key = inp?.value.trim(); if (!key) { inp?.focus(); return; }
    b.disabled = true; b.innerHTML = '<span class="spin"></span> Tekshirilmoqda…'; if (err) err.textContent = "";
    const r = await turon.account.activate(key);
    b.disabled = false; b.innerHTML = icon("check") + " Faollashtirish";
    if (r.ok) { acc = r.status; toast("Litsenziya faollashtirildi"); gate(); subs.forEach(fn => fn(acc, true)); if (renderTarget) renderAccountTab(renderTarget); }
    else if (err) err.textContent = r.error;
  }
  if (a === "logout") { acc = await turon.account.logout(); toast("Bu kompyuterdan kalit olib tashlandi"); gate(); if (renderTarget) renderAccountTab(renderTarget); }
}

// Yangilanish holati: yuklanish foizi va «Qayta ishga tushirish»
const updLine = () => upd.state === "downloading" || upd.state === "checking"
  ? `<div class="upd-prog"><div class="upd-bar"><i style="width:${upd.percent || 0}%"></i></div><small>Yangi versiya ${esc(sv(upd.version))} yuklanmoqda… ${upd.percent || 0}%</small></div>`
  : upd.state === "error" ? `<p class="err-msg">Yangilanishni yuklab bo'lmadi. Internetni tekshirib, qayta urining.</p>` : "";
// Yangilanish siyosati (egasi qarori, 2026-12-05): kichik tuzatishlar (2.1.x → 2.1.y) JIM — xabar chiqmaydi,
// Windows'da fonda yuklanib, dastur yopilganda o'rnatiladi. Faqat katta yangilanish (2.1 → 2.2, 3.0) yoki izohida [muhim] bo'lsa ko'rsatiladi.
// Telefon o'zini jim yangilay olmaydi — u yerda har bir yangi versiya ko'rsatiladi
// qisqa versiya: 3.1.0 → 3.1 (egasi qarori: versiya qisqa ko'rinsin)
const sv = v => String(v || "").replace(/^(\d+\.\d+)\.0$/, "$1");
const quietUpd = () => { if (window.turon?.platform === "mobile") return false; const a = String(upd.appVersion || window.TURON_VERSION || "").split("."), b = String(upd.version || "").split(".");
  return a.length >= 2 && a[0] === b[0] && a[1] === b[1] && !/\[muhim\]/i.test(upd.notes || ""); };
const updNotes = () => upd.notes ? `<p style="margin:4px 0">${esc(String(upd.notes).replace(/\[muhim\]\s*/i, ""))}</p>` : "";
function updBar() {
  let el = $("#updBar");
  const show = upd.state === "ready" || upd.state === "downloading" || upd.state === "manual";
  if (!show || acc?.must_update || quietUpd()) { el?.remove(); return; }
  if (!el) {
    el = document.createElement("div"); el.id = "updBar"; el.className = "upd-toast"; document.body.appendChild(el);
    el.onclick = e => { if (e.target.closest("[data-upd=install]")) turon.updates.install(); if (e.target.closest("[data-upd=open]")) { if (upd.apk) turon.updates.install(); else turon.shell.open(upd.url); } if (e.target.closest("[data-upd=later]")) el.remove(); };
  }
  el.innerHTML = upd.state === "manual"
    ? `<span class="acc-ic sm">${icon("download")}</span><div><b>Yangi versiya ${esc(sv(upd.version))} chiqdi</b>${updNotes()}<p>${upd.apk ? "Yangilash bosilsa, ilova ichida yuklanadi va o'rnatish oynasi chiqadi. Loyihalaringiz saqlanib qoladi." : window.turon?.platform === "mobile" ? "Yangi .ipa faylni yuklab, Sideloadly bilan o'rnating. Loyihalaringiz saqlanib qoladi." : "Mac uchun yangi faylni yuklab oling va eski dastur o'rniga o'rnating. Loyihalaringiz saqlanib qoladi."}</p><div class="row"><button class="btn gold sm" data-upd="open">${upd.apk ? "Yangilash" : "Yuklab olish sahifasi"}</button><button class="btn sm" data-upd="later">Keyinroq</button></div></div>`
    : upd.state === "ready"
    ? `<span class="acc-ic sm">${icon("download")}</span><div><b>Yangi versiya ${esc(sv(upd.version))} tayyor</b>${updNotes()}<p>${upd.apk ? "Fayl yuklandi. «O'rnatish» ni bosing — Android o'rnatish oynasi chiqadi." : upd.ota ? "«Yangilash» ni bossangiz, oyna bir soniyada yangilanadi (keyingi ochilishda o'zi ham yangilanadi)." : "Qayta ishga tushirsangiz, o'rnatiladi."} Loyihalaringiz saqlanib qoladi.</p><div class="row"><button class="btn gold sm" data-upd="install">${upd.apk ? "O'rnatish" : upd.ota ? "Yangilash" : "Qayta ishga tushirish"}</button><button class="btn sm" data-upd="later">Keyinroq</button></div></div>`
    : `<span class="acc-ic sm">${icon("download")}</span><div><b>Yangi versiya ${esc(sv(upd.version))}</b>${updLine()}</div>`;
  paintIcons(el);
}

// E'lonlar: har biri bir marta ko'rsatiladi
function announce() {
  for (const a of acc?.announcements || []) {
    if ((acc.seen || []).includes(a.id)) continue;
    const el = document.createElement("div"); el.className = "acc-ann";
    el.innerHTML = `<div><b>${esc(a.title)}</b><p>${esc(a.body)}</p></div><button class="icon-btn sm" title="Yopish">${icon("x")}</button>`;
    el.querySelector("button").onclick = () => { el.remove(); turon.account.prefs({ seen: a.id }); };
    document.body.appendChild(el); paintIcons(el);
    acc.seen = [...(acc.seen || []), a.id];
    break;   // bir vaqtda bittadan
  }
}

// Sozlamalar → Hisob
// Qurilma kaliti (TG31-, @Turongold_bot) ma'lumotlari
const devCard = () => { const g = gateInfo();
  return `<div class="acc-status"><div><span class="muted">Qurilma ID</span><b style="font-family:ui-monospace,Consolas,monospace">${esc(g.device || "—")}</b></div><div><span class="muted">Kalit</span><b><span class="pill ${g.licensed ? "ok" : ""}">${g.licensed ? "Faol" : "Yo'q"}</span></b></div></div>`; };
let renderTarget = null;
export async function renderAccountTab(body) {
  renderTarget = body;
  const s = acc = await turon.account.status(), [cls, label] = STATE[s.state] || ["", s.state];
  body.innerHTML = `<div class="stack"><h3 style="margin:0">Hisob va litsenziya</h3>
    <div class="acc-status"><div><span class="muted">Holat</span><b><span class="pill ${cls}">${label}</span></b></div>
      <div><span class="muted">Tarif</span><b>${esc(PLAN[s.plan] || s.plan || "—")}</b></div>
      <div><span class="muted">Amal qiladi</span><b>${s.state === "active" || s.state === "expired" ? fmtDate(s.expires_at) : "—"}</b></div>
      <div><span class="muted">Oxirgi tekshiruv</span><b>${s.checked ? new Date(s.checked).toLocaleString("uz-UZ") : "—"}</b></div></div>
    ${s.state === "active" ? `<div class="row"><button class="btn" data-acc2="refresh">${icon("refresh")} Hozir tekshirish</button><button class="btn ghost" data-acc2="logout">${icon("x")} Bu kompyuterdan chiqish</button></div>
      <p class="faint" style="margin:0">Internetsiz ham ishlaydi: ${fmtDate(s.offline_until)} gacha. Dastur har 15 daqiqada litsenziyani o'zi tekshiradi.</p>`
      : s.require_license ? `<div class="field"><label>Litsenziya kaliti</label>${keyForm()}</div>` : ""}
    ${devCard()}
    <div class="p-sec" style="border-top:1px solid var(--line);padding-top:12px"><h4 style="margin:0 0 8px">Maxfiylik</h4>
      <label class="acc-opt"><input type="checkbox" data-pref="stats" ${s.stats ? "checked" : ""}><span><b>Anonim statistika</b><small>Qaysi bo'lim necha marta ochilgani va eksportlar soni — faqat sanoq. Loyiha, matn, rasm va ovozlaringiz yuborilmaydi.</small></span></label>
      <label class="acc-opt"><input type="checkbox" data-pref="crashConsent" ${s.crashConsent ? "checked" : ""}><span><b>Xato hisobotlari</b><small>Dastur xatoga uchrasa, texnik ma'lumot (fayl yo'llari va emaillar olib tashlangan) yuboriladi — tuzatishimiz uchun.</small></span></label></div></div>`;
  paintIcons(body);
  body.onclick = async e => {
    const b = e.target.closest("[data-acc2]");
    if (b?.dataset.acc2 === "refresh") { b.disabled = true; b.innerHTML = '<span class="spin"></span> Tekshirilmoqda…'; acc = await turon.account.refresh(); renderAccountTab(body); toast(acc.state === "active" ? "Litsenziya faol" : "Holat yangilandi"); return; }
    if (b?.dataset.acc2 === "logout") { const { confirmBox } = await import("./ui.js"); if (!await confirmBox("Bu kompyuterdan chiqish", "Kalit shu kompyuterdan olib tashlanadi. Qayta kirish uchun kalitni yana kiritasiz.", "Chiqish")) return; acc = await turon.account.logout(); renderAccountTab(body); return; }
    onClick(e);
  };
  body.onchange = async e => { const p = e.target.dataset.pref; if (p) { acc = await turon.account.prefs({ [p]: e.target.checked }); toast("Saqlandi"); } };
  body.onkeydown = e => { if (e.key === "Enter" && e.target.id === "accKey") $("#accGo")?.click(); };
}
