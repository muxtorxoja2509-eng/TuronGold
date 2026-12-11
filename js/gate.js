// Turon Gold 3.1 kirish oynasi: Qurilma ID → @Turongold_bot (yoki egasi) → TG31- kalit → dastur ochiladi.
// ID va kalit formati: core/devid.js (bot va admin ilova bilan bir xil). Dastur faqat OCHIQ kalit bilan tekshiradi —
// maxfiy kalit faqat serverda (Supabase secret TURON_LICENSE31). Kalit faqat o'z ID'sida ishlaydi.
// Ma'lumot localStorage "turon-gold-31". 3.1 gacha bo'lgan TG…/TM… ID va TGK- kalitlar QABUL QILINMAYDI (0 dan boshlandi).
import { idFromHex, shown, keyOf, verifyKey, normId, findId, oldId, KEY_PREFIX } from "./core/devid.js";

const BOT = "Turongold_bot";
// Ochiq kalit (sir emas) — 2026-12-05 yaratildi; maxfiy qismi secrets/license31-private.pkcs8.b64 va Supabase'da
const PUBS = ["MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEk1/AXUfTtHaWelw5I9B7019oS2aMyyWFtGFuxhsv/+kXDMPXBFM1SxqaVDBCWbNn34dyJXGjLIwcDPFyUIOTFQ=="];
const KEY = "turon-gold-31";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const store = patch => { const v = Object.assign(load(), patch); try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} return v; };
const MOBILE = () => window.turon?.platform === "mobile";
const hadOld = () => { try { return !!JSON.parse(localStorage.getItem("turon-gold-gate"))?.licence; } catch { return false; } };
const wait = (p, ms) => Promise.race([Promise.resolve(p).catch(() => ""), new Promise(r => setTimeout(() => r(""), ms))]);

// Qurilma ID.
// Kompyuter: main.js bir marta aniqlab faylga yozadi (doim bir xil); birinchi ochilishda chip so'rovi ~2–30 s bo'lishi mumkin — kutamiz.
// Telefon: bir marta aniqlangan ID saqlanadi va keyin doim o'sha (qurilma so'rovi osilsa ham ID o'zgarmaydi).
async function deviceId() {
  const P = MOBILE() ? "T" : "K";
  if (MOBILE()) { const saved = normId(load().device); if (saved && saved[0] === P) return saved; }
  const src = String(await wait(window.turon?.device?.(), MOBILE() ? 8000 : 45000) || "");
  let id = /^[0-9a-f]{64}$/i.test(src) ? idFromHex(src.toLowerCase(), P) : "";
  if (!id && MOBILE()) {   // telefon identifikatori berilmadi — tasodifiy, lekin saqlanadi (o'chirib qayta o'rnatilguncha o'zgarmaydi)
    const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", crypto.getRandomValues(new Uint8Array(32))))].map(x => x.toString(16).padStart(2, "0")).join("");
    id = idFromHex(h, P);
  }
  if (id && (MOBILE() || load().device !== id)) store({ device: id });
  return id;
}
export const verify = (key, id) => verifyKey(key, id, PUBS);
export { keyOf };
export const gateInfo = () => { const r = load(); return { device: r.device ? shown(r.device) : "", licensed: !!r.licence }; };

const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) n.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "class") n.className = v;
    else if (k in n && k !== "list") n[k] = v; else n.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c)));
  return n;
};
const svg = html => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
const steps = n => el("div", { class: "gate-steps", "aria-hidden": "true" }, [0, 1].map(i => el("i", { class: i < n ? "on" : "" })));
const field = (label, input) => el("label", { class: "field" }, el("span", { class: "lbl" }, label), input);
// Telegram havolasi: telefonda Telegram ilovasining o'zi ochiladi
const openUrl = url => { try { (window.turon.shell.openApp || window.turon.shell.open)(url); } catch { window.open(url, "_blank"); } };
const copyText = async t => { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } };

// Kiritilgan matn nima ekanini aniqlab, tushunarli xato (kalit mos kelmaganda)
function whyBad(raw, k, id) {
  const t = String(raw || "").trim();
  if (/^FC-?AI/i.test(t)) return `Bu FlowCraft (Chrome kengaytmasi) kodi — dastur kaliti emas. Dastur kaliti ${KEY_PREFIX} bilan boshlanadi.`;
  if (findId(t) || oldId(t)) return `Bu Qurilma ID — kalit emas. Uni @${BOT} ga yuboring, bot ${KEY_PREFIX} bilan boshlanadigan kalit qaytaradi.`;
  if (/^TGK/i.test(t)) return `Bu eski (3.1 gacha) kalit — endi ishlamaydi. @${BOT} ga shu ID'ni yuboring: ${shown(id)}. Yangi kalit bepul.`;
  if (!/^TG31/i.test(k)) return `Bu Turon Gold kaliti emas. Kalit ${KEY_PREFIX} bilan boshlanadi — botning xabaridan nusxalang.`;
  if (k.replace(/^TG31-?/i, "").length < 86) return `Kalit to'liq emas. Bot yuborgan kalitni boshidan oxirigacha nusxalang.`;
  return `Bu kalit boshqa qurilma uchun berilgan. Shu qurilmaning ID'sini yuboring: ${shown(id)} — kalit faqat o'z ID'sida ishlaydi.`;
}

// Kalitsiz dastur ochilmaydi. Promise — kalit tasdiqlanib, dastur ochilganda bajariladi.
export function startGate() {
  return new Promise(async resolve => {
    const gate = el("div", { class: "gate", id: "gate" }), box = el("div", { class: "gate-box", role: "region", "aria-live": "polite" });
    const open = () => { if (!gate.isConnected) { gate.append(box); document.body.append(gate); document.body.classList.add("gated"); } };
    const finish = async id => { gate.remove(); document.body.classList.remove("gated"); await guard(id); resolve(); };
    const logo = document.querySelector(".side-logo img")?.getAttribute("src") || "";
    let id = "";
    // ID aniqlanguncha (kompyuterda birinchi marta bir necha soniya) — «Tayyorlanmoqda»
    const slow = setTimeout(() => { open(); box.replaceChildren(el("div", { class: "gate-hero" }, el("h2", {}, "Tayyorlanmoqda…"), el("p", {}, "Qurilma aniqlanmoqda. Birinchi ochilishda bir necha soniya ketadi."))); }, 600);
    for (;;) {
      id = await deviceId();
      if (id) break;
      clearTimeout(slow); open();
      await new Promise(r => box.replaceChildren(
        el("div", { class: "gate-hero" }, el("h2", {}, "Qurilma aniqlanmadi"), el("p", {}, "Kompyuter identifikatorini o'qib bo'lmadi. Qayta urinib ko'ring; bo'lmasa kompyuterni qayta yoqing yoki @" + BOT + " ga yozing.")),
        el("button", { type: "button", class: "btn gold", onClick: r }, "Qayta urinish")));
    }
    clearTimeout(slow);
    const r0 = load();
    if (r0.licence && await verify(r0.licence, id)) { await finish(id); return; }
    open();
    const back = to => { const b = el("button", { type: "button", class: "btn gate-back", "aria-label": "Orqaga", onClick: () => show(to) }); b.append(svg('<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>')); return b; };
    function show(page) {
      box.replaceChildren(...{ id: pageId, enter, done }[page]().filter(x => x != null && x !== false));
      gate.scrollTop = 0;
      box.querySelector("input")?.focus({ preventScroll: true });
    }
    // 1) Qurilma ID
    function pageId() {
      const copy = el("button", { type: "button", class: "btn", onClick: async () => { copy.textContent = await copyText(shown(id)) ? "Nusxalandi ✓" : shown(id); } }, "ID'ni nusxalash");
      return [
        steps(1),
        el("div", { class: "gate-hero" }, logo && el("div", { class: "gate-logo" }, el("img", { src: logo, alt: "Turon Gold" })),
          el("h2", {}, "Kalit olish"), el("p", {}, hadOld() || r0.licence ? "Turon Gold 3.1 — yangi kalit tizimi. Eski kalit ishlamaydi, yangisi bepul (1 daqiqa)." : "Dasturdan foydalanish uchun shu qurilmaga kalit oling.")),
        el("div", { class: "gate-id" }, el("small", {}, "Qurilma ID"), el("strong", {}, shown(id)), copy),
        el("ol", {}, [`@${BOT} ni oching va «Kontaktni ulashish» tugmasini bosing.`, "Shu Qurilma ID'ni botga yuboring.", "Bot yuborgan kalitni keyingi oynaga qo'ying."]
          .map((t, i) => el("li", {}, el("b", {}, String(i + 1)), el("span", {}, t)))),
        el("button", { type: "button", class: "btn gold", onClick: async () => { await copyText(shown(id)); openUrl("https://t.me/" + BOT); setTimeout(() => show("enter"), 700); } }, `@${BOT} dan kalit olish`),
        MOBILE() && window.turon?.shareText && el("button", { type: "button", class: "btn", onClick: () => window.turon.shareText(`Turon Gold Qurilma ID: ${shown(id)}`) }, "ID'ni ulashish"),
        el("button", { type: "button", class: "btn", onClick: () => show("enter") }, "Kalitim bor"),
        el("p", { class: "gate-small" }, "Tugma bosilganda ID o'zi nusxalanadi — botga qo'yib yuboring.")
      ];
    }
    // 2) Kalitni kiritish
    function enter() {
      const input = el("input", { type: "text", placeholder: KEY_PREFIX + "…", autocomplete: "off", spellcheck: false, "aria-label": "Kalit" });
      const row = el("div", { class: "gate-key" }, input,
        el("button", { type: "button", class: "btn", onClick: async () => { try { input.value = (await navigator.clipboard.readText()).trim(); sync(); } catch { input.focus(); } } }, "Qo'yish"));
      const err = el("div", { class: "gate-err", role: "alert", hidden: true });
      const go = el("button", { type: "button", class: "btn gold", disabled: true }, "Faollashtirish");
      const sync = () => { go.disabled = !input.value.trim(); err.hidden = true; row.classList.remove("bad"); };
      input.addEventListener("input", sync);
      input.addEventListener("keydown", e => { if (e.key === "Enter" && !go.disabled) go.click(); });
      go.addEventListener("click", async () => {
        go.disabled = true;
        const k = keyOf(input.value);
        if (await verify(k, id)) { store({ licence: k, device: id, at: Date.now() }); show("done"); return; }
        err.textContent = whyBad(input.value, k, id); err.hidden = false; row.classList.add("bad"); go.disabled = false;
      });
      return [
        steps(2), back("id"),
        el("h2", {}, "Kalitni kiriting"),
        el("p", {}, `Bot yuborgan kalitni (${KEY_PREFIX} bilan boshlanadi) shu yerga qo'ying. Butun xabarni qo'ysangiz ham bo'ladi.`),
        field("Kalit", row), err,
        el("div", { class: "gate-line" }, el("span", {}, "Qurilma ID"), el("span", {}, shown(id))),
        go,
        el("p", { class: "gate-small" }, "Kalit yo'qmi? ", el("button", { type: "button", class: "gate-link", onClick: () => openUrl("https://t.me/" + BOT) }, `@${BOT} ga yozish`))
      ];
    }
    function done() {
      const tick = el("div", { class: "gate-tick" }); tick.append(svg('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'));
      return [
        tick,
        el("div", { class: "gate-hero" }, el("h2", {}, "Faollashtirildi!"), el("p", {}, "Turon Gold shu qurilmada to'liq ochildi.")),
        el("span", { class: "gate-pill" }, "Litsenziya · " + shown(id)),
        el("button", { type: "button", class: "btn gold", onClick: () => finish(id) }, "Boshlash")
      ];
    }
    show("id");
  });
}

// ---------------- Bloklash (kalit berish ilovasi → «Bloklash») ----------------
// Dastur ochilganda va har 30 daqiqada server bilan tekshiriladi: qurilma bloklangan bo'lsa — ishlash to'xtaydi (loyihalar saqlangan).
// Internet bo'lmasa ishlayveradi, lekin oxirgi muvaffaqiyatli tekshiruvdan 7 kun o'tsa — bir marta internetga ulanish so'raladi.
const GRACE = 7 * 86400e3, EVERY = 30 * 60e3;
let watchTimer = null, lockOpen = null;
async function ping(id) { try { return (await window.turon?.gatePing?.({ device: id })) || null; } catch { return null; } }
async function check(id) {
  const res = await ping(id);
  if (res) { store({ lastOk: Date.now(), blocked: res.blocked ? { reason: res.reason || "" } : null }); if (!res.blocked && res.messages?.length) showWarnings(id, res.messages); }
  return res;
}
async function guard(id) {
  const r = load(); if (!r.lastOk) store({ lastOk: Date.now() });
  const stale = Date.now() - (load().lastOk || 0) > GRACE;
  if (r.blocked || stale) { const res = await check(id); if (!res || res.blocked) await lockScreen(id, res ? (res.reason || "") : null); }
  else check(id).then(res => { if (res?.blocked) lockScreen(id, res.reason || ""); });
  clearInterval(watchTimer); watchTimer = setInterval(() => check(id).then(res => { if (res?.blocked) lockScreen(id, res.reason || ""); }), EVERY);
}
// reason: null — internet kerak (uzoq vaqt tekshirilmagan); satr — bloklangan (sababi bilan)
function lockScreen(id, reason) {
  if (lockOpen) return lockOpen;
  return lockOpen = new Promise(resolve => {
    const offline = reason === null, gate = el("div", { class: "gate", id: "gateLock" }), box = el("div", { class: "gate-box", role: "alertdialog", "aria-live": "assertive" });
    const msg = el("div", { class: "gate-err", role: "alert", hidden: true });
    const retry = el("button", { type: "button", class: "btn gold", onClick: async () => { retry.disabled = true; retry.textContent = "Tekshirilmoqda…"; const res = await check(id);
      if (res && !res.blocked) { gate.remove(); document.body.classList.remove("gated"); lockOpen = null; resolve(); return; }
      msg.textContent = !res ? "Server bilan bog'lanib bo'lmadi. Internetni tekshirib, qayta urinib ko'ring." : "Qurilma hali ham bloklangan."; msg.hidden = false; retry.disabled = false; retry.textContent = "Qayta tekshirish"; } }, "Qayta tekshirish");
    box.append(...[
      el("div", { class: "gate-hero" }, el("h2", {}, offline ? "Internetga ulaning" : "Dastur bloklangan"),
        el("p", {}, offline ? "Litsenziyani tekshirish uchun dastur bir marta internetga ulanishi kerak. Ulanib, «Qayta tekshirish» ni bosing." : "Bu qurilmada Turon Gold'dan foydalanish to'xtatilgan.")),
      !offline && reason ? el("div", { class: "gate-line" }, el("span", {}, "Sabab"), el("span", {}, reason)) : null,
      el("div", { class: "gate-line" }, el("span", {}, "Qurilma ID"), el("span", {}, shown(id))),
      msg, retry,
      el("button", { type: "button", class: "btn", onClick: () => openUrl("https://t.me/" + BOT) }, `@${BOT} ga yozish`),
      el("p", { class: "gate-small" }, "Loyihalaringiz saqlangan — blok olib tashlansa, davom ettirasiz.")
    ].filter(Boolean));
    gate.append(box); document.body.append(gate); document.body.classList.add("gated");
  });
}

// Egasining ogohlantirishi: ekranda ko'rsatiladi, «Tushundim» bosilgach o'qildi deb belgilanadi
let warnOpen = false;
function showWarnings(id, list) {
  const seen = new Set(load().seenMsgs || []), fresh = list.filter(m => !seen.has(m.id)); if (!fresh.length || warnOpen) return; warnOpen = true;
  const gate = el("div", { class: "gate", id: "gateWarn" }), box = el("div", { class: "gate-box", role: "alertdialog", "aria-live": "assertive" });
  box.append(el("div", { class: "gate-hero" }, el("h2", {}, "⚠️ Ogohlantirish"), el("p", {}, "Administratordan xabar:")),
    ...fresh.map(m => el("div", { class: "gate-line", style: "display:block;white-space:pre-wrap;text-align:left" }, m.text)),
    el("button", { type: "button", class: "btn gold", onClick: async () => { const ids = fresh.map(m => m.id); store({ seenMsgs: [...seen, ...ids].slice(-200) }); try { await window.turon?.gateAck?.({ device: id, ids }); } catch {} gate.remove(); warnOpen = false; } }, "Tushundim"));
  gate.append(box); document.body.append(gate);
}
