// Turon Gold Quiz dvigateli (noldan yozilgan). Bitta canvas'da chizadi — ko'rish va eksport uchun bir xil.
// Savol turlari: pick3 (rasm + 3 variant), logo (logo yopiladi), detective (gumondorlar), oddout (bitta grid rasm),
// compare (2 rasm), yesno (ha/yo'q).
// Pro ko'rinish: harakatli fonlar (nurlar, naqsh, yorug'lik, o'z fonim), tepada banner, savol raqami + daraja zinapoyasi,
// variantlar sakrab chiqadi (to'g'risi yashil porlaydi, xatolari qizarib titraydi), 3D taymer, "Keyingi savol" o'tishi, daraja banneri.
import { rr, fitText, wrapLines, FONT_STACK, ease, backOut, clamp01, drawSticker } from "../core/gfx.js";
import { drawSub, subOf, subSfx } from "../core/subscribe.js";
import { VT, vx } from "../core/vtext.js";
import { loadBuffer, sfxBuffer, scheduler } from "../core/audio.js";

export const THEMES = {
  teal: { name: "Feruza", bg: ["#16c1b3", "#0b6f8f"], acc: "#ffd23f", card: "rgba(255,255,255,.1)" },
  red: { name: "Qizil", bg: ["#ff5a3c", "#b3121c"], acc: "#ffd23f", card: "rgba(255,255,255,.1)" },
  blue: { name: "Ko'k", bg: ["#3b9dff", "#1b3db8"], acc: "#ffd23f", card: "rgba(255,255,255,.1)" },
  orange: { name: "Apelsin", bg: ["#ffb11f", "#e8590c"], acc: "#ffffff", card: "rgba(255,255,255,.12)" },
  violet: { name: "Turon binafsha", bg: ["#1b1235", "#3b1f7a"], acc: "#f5c568", card: "rgba(255,255,255,.08)" },
  ocean: { name: "Okean", bg: ["#04223b", "#0b6aa0"], acc: "#38d9ff", card: "rgba(255,255,255,.09)" },
  sunset: { name: "Shom", bg: ["#3a0f2e", "#d0521a"], acc: "#ffd23f", card: "rgba(255,255,255,.10)" },
  forest: { name: "O'rmon", bg: ["#0a2a1d", "#15803d"], acc: "#bef264", card: "rgba(255,255,255,.09)" },
  night: { name: "Tun", bg: ["#07070d", "#1f2433"], acc: "#fb4b6b", card: "rgba(255,255,255,.07)" }
};
export const BGS = [["rays", "Nurlar (aylanadi)"], ["pattern", "Naqsh"], ["glow", "Yorug'lik"], ["own", "O'z fonim"]];
export const TIMERS = [["bar", "Chiziq + belgi"], ["num", "Katta 3D raqam"], ["ring", "Halqa"], ["pie", "Pirog"], ["bomb", "Bomba"], ["hourglass", "Qum soati"], ["digital", "Raqamli soat"], ["dots", "Nuqtalar"]];
export const QTYPES = { pick3: "Rasm + 3 variant", logo: "Logoni top", detective: "Detektiv", oddout: "Farqlisini toping", compare: "Qaysi biri?", yesno: "Ha yoki yo'q" };
export const TIERS = [["OSON", "#22c55e"], ["O'RTA", "#facc15"], ["QIYIN", "#fb923c"], ["IMKONSIZ", "#ef4444"]];
let LANG = "uz";   // chizilayotgan videoning tili
const tierLab = k => VT(LANG).tiers[k] || TIERS[k][0];
const LET = "ABC";
export const nOpts = P => P.settings.qtype === "oddout" ? 1 : P.settings.qtype === "compare" || P.settings.qtype === "yesno" ? 2 : 3;
const BANNER = { pick3: "SAVOLGA JAVOB BERING", logo: "LOGONI TOP", detective: "KIM AYBDOR?", oddout: "FARQLISINI TOPING!", compare: "QAYSI BIRI?", yesno: "HA YOKI YO'Q?" };

export function defaultQuizLook() {
  return { theme: "teal", bg: "rays", bgUrl: "", bgKind: "", timer: "bar", font: "Montserrat", musicUrl: "", musicName: "", vol: { voice: 100, music: 25, sfx: 70 }, sfx: true, intro: true, outro: true, showNum: true,
    banner: "", bannerOn: true, ladder: true, levelBanner: true, nextBanner: true, wrongRed: true, kenburns: true, sub: subOf(null, .66), outroText: "" };
}
export const tierOf = (P, i) => { const q = P.questions[i]; if (q && Number.isInteger(q.tier)) return Math.max(0, Math.min(3, q.tier)); return Math.min(3, Math.floor(i / Math.max(1, P.questions.length) * 4)); };

/* ---------------- vaqt rejasi ---------------- */
export function quizPlan(P) {
  const L = P.look, fast = !!P.settings.fast, T = fast ? Math.min(+P.settings.timer || 3, 3) : +P.settings.timer || 5, items = [], voices = [], ev = [], banners = []; let t = 0;
  const intro = L.intro ? (fast ? 2.4 : 3.2) : 0; t = intro;
  P.questions.forEach((q, i) => {
    if (L.ladder && L.levelBanner && i > 0 && tierOf(P, i) !== tierOf(P, i - 1)) { const bd = fast ? 1.2 : 1.8; banners.push({ s: t, e: t + bd, tier: tierOf(P, i) }); ev.push({ id: "impact_boom", t: t + .15 }); t += bd; }
    const vq = P.voice.mode !== "none" ? q.vq : null, va = P.voice.mode !== "none" ? q.va : null;
    const s = t, read = Math.max(fast ? 1.6 : 2.4, (vq?.dur || 0) + .4), ts = s + read, te = ts + T, rev = Math.max(fast ? 1.8 : 2.8, (va?.dur || 0) + .9), e = te + rev;
    items.push({ i, q, s, ts, te, e });
    if (vq) voices.push({ ...vq, t: s + .25 }); if (va) voices.push({ ...va, t: te + .35 });
    ev.push({ id: "whoosh_fast_03", t: s }); for (let k = 0; k < T; k++) ev.push({ id: "click_tick", t: ts + k }); ev.push({ id: "ding_bell", t: te });
    t = e;
  });
  const outro = L.outro ? (fast ? 3 : 4.5) : 0;
  return { intro, items, voices, ev, banners, outroS: t, total: Math.max(1, t + outro) };
}
const itemAt = (plan, t) => plan.items.find(x => t >= x.s && t < x.e) || null;

/* ---------------- fon ---------------- */
function star(g, cx, cy, r) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr2 = k % 2 ? r * .45 : r; g.lineTo(cx + rr2 * Math.cos(a), cy + rr2 * Math.sin(a)); } g.closePath(); }
function bolt(g, cx, cy, s) { g.beginPath(); g.moveTo(cx + .15 * s, cy - .5 * s); g.lineTo(cx - .3 * s, cy + .08 * s); g.lineTo(cx - .02 * s, cy + .08 * s); g.lineTo(cx - .15 * s, cy + .5 * s); g.lineTo(cx + .3 * s, cy - .1 * s); g.lineTo(cx + .02 * s, cy - .1 * s); g.closePath(); }
function background(g, W, H, th, t, L, res) {
  if (L.bg === "own" && L.bgUrl && res?.media) { const m = res.media(L.bgUrl, L.bgKind); if (m) { const iw = m.videoWidth || m.naturalWidth, ih = m.videoHeight || m.naturalHeight; if (iw) { const s = Math.max(W / iw, H / ih); g.drawImage(m, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, 0, W, H); return; } } }
  const gr = g.createRadialGradient(W / 2, H * .45, 0, W / 2, H * .45, Math.hypot(W, H) * .6); gr.addColorStop(0, th.bg[0]); gr.addColorStop(1, th.bg[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const U = Math.min(W, H) / 1080;
  if (L.bg === "rays") { // sekin aylanuvchi nurlar
    g.save(); g.translate(W / 2, H * .45); g.rotate(t * .08); g.fillStyle = "rgba(255,255,255,.07)"; const R = Math.hypot(W, H);
    for (let k = 0; k < 18; k++) { const a = k * Math.PI * 2 / 18; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a, a + Math.PI / 18); g.closePath(); g.fill(); }
    g.restore(); const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.hypot(W, H) * .6); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.35)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  } else if (L.bg === "pattern") { // suzib yuruvchi naqsh: ?, yulduz, chaqmoq
    const step = 150 * U, ox = (t * 18 * U) % step, oy = (t * 10 * U) % step; g.save(); g.fillStyle = "rgba(255,255,255,.1)"; g.font = `900 ${64 * U}px ${FONT_STACK("Montserrat")}`; g.textAlign = "center"; g.textBaseline = "middle";
    for (let y = -step, r = 0; y < H + step; y += step, r++) for (let x = -step, c = 0; x < W + step; x += step, c++) { const kx = x + ox + (r % 2) * step / 2, ky = y + oy, kind = (r * 3 + c) % 3;
      g.save(); g.translate(kx, ky); g.rotate(Math.sin(t * .6 + r + c) * .25); if (kind === 0) g.fillText("?", 0, 0); else if (kind === 1) { star(g, 0, 0, 26 * U); g.fill(); } else { bolt(g, 0, 0, 56 * U); g.fill(); } g.restore(); }
    g.restore();
  } else { // yorug'lik dog'lari
    g.save(); g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 7; i++) { const x = W * ((Math.sin(i * 2.1 + t * .12) + 1) / 2), y = H * ((Math.cos(i * 1.7 + t * .09) + 1) / 2), r = Math.min(W, H) * (.18 + (i % 3) * .07);
      const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, "rgba(255,255,255,.07)"); rg.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.restore();
  }
}
// rasm kartochkasi: oq ramka, soya, sekin yaqinlashish
function imageCard(g, im, x, y, w, h, U, { fit = "contain", radius = 26, border = true, zoom = 0 } = {}) {
  if (border) { g.save(); rr(g, x, y, w, h, radius * U); g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 30 * U; g.shadowOffsetY = 12 * U; g.fillStyle = "#fff"; g.fill(); g.restore(); }
  const b = border ? 10 * U : 0, X = x + b, Y = y + b, Wd = w - b * 2, Hd = h - b * 2, z = 1 + .07 * zoom;
  g.save(); rr(g, X, Y, Wd, Hd, Math.max(0, radius * U - b)); g.clip(); g.fillStyle = "#120c24"; g.fillRect(X, Y, Wd, Hd);
  let rect = null;
  if (im) {
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, cs = Math.max(Wd / iw, Hd / ih) * z, ct = Math.min(Wd / iw, Hd / ih) * z;
    if (fit === "contain") { g.filter = "blur(18px) brightness(.55)"; g.drawImage(im, X + (Wd - iw * cs) / 2, Y + (Hd - ih * cs) / 2, iw * cs, ih * cs); g.filter = "none"; rect = { x: X + (Wd - iw * ct) / 2, y: Y + (Hd - ih * ct) / 2, w: iw * ct, h: ih * ct }; }
    else rect = { x: X + (Wd - iw * cs) / 2, y: Y + (Hd - ih * cs) / 2, w: iw * cs, h: ih * cs };
    g.drawImage(im, rect.x, rect.y, rect.w, rect.h);
  } else { g.fillStyle = "rgba(255,255,255,.25)"; g.font = `800 ${40 * U}px ${FONT_STACK("Montserrat")}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Rasm yo'q", X + Wd / 2, Y + Hd / 2); }
  g.restore();
  return rect;
}
// variant tugmasi: sakrab chiqadi; to'g'risi yashil porlaydi, xatosi qizarib titraydi
function optionPill(g, x, y, w, h, U, letter, text, state, th, font, appear, since = 0) {
  if (appear <= 0) return;
  g.save(); const sc = backOut(clamp01(appear)), shake = state === "bad" ? Math.sin(since * 46) * 9 * U * clamp01(1 - since / .55) : 0;
  const pulse = state === "ok" ? 1 + Math.max(0, Math.sin(since * 7)) * .035 : 1;
  g.translate(x + w / 2 + shake, y + h / 2); g.scale(sc * pulse, sc * pulse); g.translate(-(x + w / 2), -(y + h / 2));
  g.globalAlpha = state === "dim" ? .45 : 1;
  rr(g, x, y, w, h, h / 2);
  if (state === "ok") { g.shadowColor = "rgba(34,197,94,.95)"; g.shadowBlur = (28 + Math.sin(since * 7) * 10) * U; } else { g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 18 * U; g.shadowOffsetY = 6 * U; }
  g.fillStyle = state === "ok" ? "#22c55e" : state === "bad" ? "#e3242b" : "rgba(255,255,255,.97)"; g.fill(); g.shadowColor = "transparent";
  rr(g, x, y, w, h, h / 2); g.lineWidth = 4 * U; g.strokeStyle = state === "ok" ? "#bbf7d0" : state === "bad" ? "#fecaca" : "rgba(0,0,0,.08)"; g.stroke();
  const d = h * .74; g.beginPath(); g.arc(x + h / 2, y + h / 2, d / 2, 0, Math.PI * 2); g.fillStyle = state === "ok" || state === "bad" ? "#fff" : th.acc === "#ffffff" ? "#1a1030" : th.acc; g.fill();
  g.fillStyle = state === "ok" ? "#16a34a" : state === "bad" ? "#e3242b" : th.acc === "#ffffff" ? "#fff" : "#1a1030"; g.font = `900 ${d * .55}px ${FONT_STACK(font)}`; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(state === "ok" ? "✓" : state === "bad" ? "✕" : letter, x + h / 2, y + h / 2 + 2 * U);
  fitText(g, text, x + h * 1.05, y + h * .1, w - h * 1.35, h * .8, { font, max: h * .42, min: 18 * U, color: state === "ok" || state === "bad" ? "#fff" : "#1a1030", align: "left", lines: 2 });
  g.restore();
}
// taymer: chiziq + yuruvchi belgi, katta 3D raqam yoki halqa. Oxirgi 3 soniya — qizil
function drawTimer(g, W, H, U, style, left, total, th, font, box) {
  const p = clamp01(left / total), n = Math.ceil(left - 1e-6), warn = left <= 3.01, since = n - left, punch = 1 + .28 * Math.max(0, 1 - since * 4);
  if (style === "bar") {
    const x = box?.x ?? W * .14, w = box?.w ?? W * .72, h = 34 * U, y = box?.y ?? H - 80 * U;
    g.save(); rr(g, x, y, w, h, h / 2); g.fillStyle = "rgba(0,0,0,.35)"; g.fill(); g.lineWidth = 5 * U; g.strokeStyle = "#fff"; g.stroke();
    const fw = Math.max(h, w * p), gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, "#ef4444"); gr.addColorStop(.35, "#facc15"); gr.addColorStop(1, "#22c55e");
    g.save(); rr(g, x + 4 * U, y + 4 * U, fw - 8 * U, h - 8 * U, (h - 8 * U) / 2); g.clip(); g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.globalAlpha = .25; g.fillStyle = "#fff"; for (let k = -1; k < w / (24 * U) + 2; k++) { const sx = x + k * 24 * U + ((left * 60 * U) % (24 * U)); g.beginPath(); g.moveTo(sx, y + h); g.lineTo(sx + 12 * U, y + h); g.lineTo(sx + 24 * U, y); g.lineTo(sx + 12 * U, y); g.fill(); } g.restore();
    const ix = x + fw - h / 2, r = h * .95; g.beginPath(); g.arc(ix, y + h / 2, r, 0, 7); g.fillStyle = warn ? "#ef4444" : "#fff"; g.fill(); g.lineWidth = 4 * U; g.strokeStyle = "#1a1030"; g.stroke();
    g.fillStyle = warn ? "#fff" : "#1a1030"; g.font = `900 ${r * 1.1 * (warn ? punch : 1)}px ${FONT_STACK(font)}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), ix, y + h / 2 + 2 * U);
    g.restore(); return;
  }
  const cx = box?.cx ?? W - 130 * U, cy = box?.cy ?? 130 * U, r = box?.r ?? 84 * U;
  g.save(); g.translate(cx, cy);
  if (style === "num") { // 3D: qatlamli chuqurlik + har soniyada urilish
    g.scale(punch, punch); const fs = r * 1.7, col = warn ? "#ef4444" : th.acc === "#ffffff" ? "#ffd23f" : th.acc, dark = warn ? "#7f1d1d" : "#1a1030";
    g.font = `900 ${fs}px ${FONT_STACK(font)}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (let k = 9; k >= 1; k--) { g.fillStyle = dark; g.fillText(String(n), k * 1.1 * U, k * 1.3 * U); }
    g.lineWidth = r * (warn ? .16 : .1); g.strokeStyle = warn ? "#fff" : dark; g.strokeText(String(n), 0, 0); g.fillStyle = col; g.fillText(String(n), 0, 0);
    g.save(); g.globalAlpha = .35; g.fillStyle = "#fff"; g.beginPath(); g.rect(-fs, -fs * .5, fs * 2, fs * .32); g.clip(); g.fillText(String(n), 0, 0); g.restore();
    g.restore(); return;
  }
  const pulse = warn ? 1 + Math.max(0, Math.sin((left % 1) * Math.PI)) * .08 : 1; g.scale(pulse, pulse);
  const accent = warn ? "#ef4444" : th.acc === "#ffffff" ? "#ffd23f" : th.acc;
  if (style === "pie") { // to'lib boruvchi pirog
    g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = "#fff"; g.fill(); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * .9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); g.closePath(); g.fillStyle = accent; g.fill();
    g.lineWidth = 6 * U; g.strokeStyle = "#1a1030"; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
    g.font = `900 ${r * .8}px ${FONT_STACK(font)}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = r * .14; g.lineJoin = "round"; g.strokeStyle = "#1a1030"; g.strokeText(String(n), 0, r * .04); g.fillStyle = "#fff"; g.fillText(String(n), 0, r * .04); g.restore(); return; }
  if (style === "bomb") { // bomba: pilta yonib qisqaradi, oxirida titraydi
    const shake = warn ? Math.sin(left * 60) * 3 * U : 0; g.translate(shake, 0);
    g.beginPath(); g.arc(0, r * .12, r * .78, 0, 7); const bg = g.createRadialGradient(-r * .3, -r * .15, r * .1, 0, r * .12, r * .8); bg.addColorStop(0, "#555a66"); bg.addColorStop(1, "#111318"); g.fillStyle = bg; g.fill();
    g.fillStyle = "#2b2e36"; g.fillRect(-r * .18, -r * .78, r * .36, r * .24);
    const fl = r * .9 * p, fx = r * .05 + fl * .6, fy = -r * .8 - fl * .55; g.strokeStyle = "#c9a36a"; g.lineWidth = 6 * U; g.lineCap = "round"; g.beginPath(); g.moveTo(0, -r * .78); g.quadraticCurveTo(r * .3, -r * 1.1, fx, fy); g.stroke();
    for (let k = 0; k < 6; k++) { const a = left * 20 + k, rr2 = r * (.08 + ((k * 37) % 10) / 60); g.fillStyle = k % 2 ? "#ffd23f" : "#ff6a00"; g.beginPath(); g.arc(fx + Math.cos(a) * rr2, fy + Math.sin(a) * rr2, 4 * U, 0, 7); g.fill(); }
    g.font = `900 ${r * .72}px ${FONT_STACK(font)}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = warn ? "#ff5050" : "#fff"; g.fillText(String(n), 0, r * .16); g.restore(); return; }
  if (style === "hourglass") { // qum soati: yuqoridan pastga qum oqadi
    const w = r * .78, h = r * 1.05; g.fillStyle = "#8a5a2b"; g.fillRect(-w - 6 * U, -h - 12 * U, (w + 6 * U) * 2, 12 * U); g.fillRect(-w - 6 * U, h, (w + 6 * U) * 2, 12 * U);
    const glass = () => { g.beginPath(); g.moveTo(-w, -h); g.lineTo(w, -h); g.lineTo(r * .1, 0); g.lineTo(w, h); g.lineTo(-w, h); g.lineTo(-r * .1, 0); g.closePath(); };
    glass(); g.fillStyle = "rgba(255,255,255,.18)"; g.fill(); g.save(); glass(); g.clip(); g.fillStyle = accent;
    const top = h * p, bot = h * (1 - p); g.beginPath(); g.moveTo(-w, -top * .98 + 0); g.rect(-w, -top, w * 2, top); g.fill(); g.fillRect(-w, h - bot, w * 2, bot); if (p > .02 && p < .99) g.fillRect(-2 * U, 0, 4 * U, h); g.restore();
    glass(); g.lineWidth = 5 * U; g.strokeStyle = "#fff"; g.stroke();
    g.font = `900 ${r * .5}px ${FONT_STACK(font)}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = r * .1; g.strokeStyle = "#1a1030"; g.strokeText(String(n), r * 1.25, 0); g.fillStyle = "#fff"; g.fillText(String(n), r * 1.25, 0); g.restore(); return; }
  if (style === "digital") { // raqamli soat 00:0X
    const w = r * 2.2, h = r * 1.1; rr(g, -w / 2, -h / 2, w, h, 16 * U); g.fillStyle = "#07090d"; g.fill(); g.lineWidth = 5 * U; g.strokeStyle = accent; g.stroke();
    g.font = `700 ${h * .62}px ${FONT_STACK("JetBrains Mono")}`; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = accent; g.shadowBlur = 18 * U; g.fillStyle = accent; g.fillText("00:" + String(n).padStart(2, "0"), 0, h * .04); g.restore(); return; }
  if (style === "dots") { // nuqtalar birin-ketin o'chadi
    const N = Math.max(1, Math.round(total)), on = Math.ceil(left - 1e-6); for (let k = 0; k < N; k++) { const a = -Math.PI / 2 + k / N * Math.PI * 2, x = Math.cos(a) * r * .82, y = Math.sin(a) * r * .82; g.beginPath(); g.arc(x, y, r * .16, 0, 7); g.fillStyle = k < on ? accent : "rgba(255,255,255,.18)"; g.fill(); }
    g.font = `900 ${r * .8}px ${FONT_STACK(font)}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = r * .12; g.lineJoin = "round"; g.strokeStyle = "#1a1030"; g.strokeText(String(n), 0, r * .04); g.fillStyle = "#fff"; g.fillText(String(n), 0, r * .04); g.restore(); return; }
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = "rgba(10,6,25,.85)"; g.fill();
  g.lineWidth = r * .16; g.strokeStyle = "rgba(255,255,255,.15)"; g.beginPath(); g.arc(0, 0, r * .86, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = warn ? "#ef4444" : th.acc; g.lineCap = "round"; g.beginPath(); g.arc(0, 0, r * .86, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); g.stroke();
  g.fillStyle = "#fff"; g.font = `900 ${r * .9}px ${FONT_STACK(font)}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), 0, r * .04); g.restore();
}
// taymer namunasi (montaj panelida rasm sifatida tanlash uchun)
export function drawTimerPreview(c, style, theme, font = "Montserrat") {
  const g = c.getContext("2d"), W = c.width, H = c.height, U = H / 200, th = THEMES[theme] || THEMES.teal;
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, th.bg[0]); gr.addColorStop(1, th.bg[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  drawTimer(g, W, H, U, style, 2.4, 5, th, font, style === "bar" ? { x: W * .12, w: W * .76, y: H / 2 - 17 * U } : { cx: W / 2, cy: H / 2 + (style === "bomb" ? 10 * U : 0), r: (style === "digital" ? 52 : 66) * U });
}
// logoni yopish
function logoMask(g, im, rect, mask, U, reveal, th, tt = 0) {
  if (!mask || !rect || reveal >= 1) return;
  const d0 = mask.size * Math.min(rect.w, rect.h), cx = rect.x + mask.cx * rect.w, cy = rect.y + mask.cy * rect.h;
  // harakat: sekin "nafas oladi" va chayqaladi; ochilishda kattalashib yo'qoladi
  const pulse = 1 + .06 * Math.sin(tt * 4.2), wob = .08 * Math.sin(tt * 2.6), pop = reveal > 0 ? 1 + reveal * .6 : 1, d = d0 * pulse * pop, a = 1 - reveal;
  g.save(); g.globalAlpha = a; g.translate(cx, cy); g.rotate(wob);
  g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = d * .18; g.shadowOffsetY = d * .04;
  g.beginPath(); g.arc(0, 0, d / 2, 0, Math.PI * 2); g.fillStyle = "#e3242b"; g.fill(); g.shadowColor = "transparent";
  const gl = g.createRadialGradient(-d * .15, -d * .2, d * .05, 0, 0, d / 2); gl.addColorStop(0, "rgba(255,255,255,.35)"); gl.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gl; g.fill();
  g.lineWidth = Math.max(4 * U, d * .05); g.strokeStyle = "#fff"; g.stroke();
  g.rotate(-wob * 1.6); g.fillStyle = "#fff"; g.font = `900 ${d * .62}px ${FONT_STACK("Montserrat")}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("?", 0, d * .04);
  g.restore();
}
// tepadagi banner
function drawBanner(g, W, U, text, th, font, v) {
  const fs = (v ? 56 : 54) * U; g.save(); g.font = `900 ${fs}px ${FONT_STACK(font)}`; const tw = Math.min(W * .62, g.measureText(text).width), bw = tw + 150 * U, bh = fs * 1.55, bx = (W - bw) / 2, by = 22 * U;
  g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 16 * U; g.shadowOffsetY = 6 * U; rr(g, bx, by, bw, bh, bh / 2); g.fillStyle = "rgba(10,6,25,.55)"; g.fill(); g.shadowColor = "transparent";
  rr(g, bx, by, bw, bh, bh / 2); g.lineWidth = 4 * U; g.strokeStyle = "rgba(255,255,255,.85)"; g.stroke();
  g.fillStyle = th.acc === "#ffffff" ? "#ffd23f" : th.acc; [bx + 50 * U, bx + bw - 50 * U].forEach(x => { bolt(g, x, by + bh / 2, bh * .62); g.fill(); });
  fitText(g, text, bx + 85 * U, by, bw - 170 * U, bh, { font, max: fs, min: 22 * U, color: "#fff", stroke: .12, lines: 1 });
  g.restore(); return by + bh;
}
// savol raqami (doira) + daraja zinapoyasi
function drawLadder(g, U, P, i, th, font, v, ladderOn) {
  const r = (v ? 62 : 58) * U, cx = 36 * U + r, cy = 30 * U + r;
  g.save(); g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 14 * U; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = "#fff"; g.fill(); g.shadowColor = "transparent";
  g.beginPath(); g.arc(cx, cy, r * .84, 0, 7); g.fillStyle = th.acc === "#ffffff" ? "#1a1030" : th.acc; g.fill();
  g.fillStyle = th.acc === "#ffffff" ? "#fff" : "#1a1030"; g.font = `900 ${r * (i + 1 >= 100 ? .62 : i + 1 >= 10 ? .78 : .95)}px ${FONT_STACK(font)}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(i + 1), cx, cy + 3 * U);
  if (ladderOn && !v) { const cur = tierOf(P, i); let y = cy + r + 26 * U;
    [3, 2, 1, 0].forEach(k => { const [, col] = TIERS[k], lab = tierLab(k), on = k === cur; g.font = `900 ${(on ? 26 : 19) * U}px ${FONT_STACK(font)}`; const tw = g.measureText(lab).width + 26 * U, h = (on ? 42 : 32) * U;
      rr(g, cx - tw / 2, y, tw, h, h / 2); g.fillStyle = on ? col : "rgba(0,0,0,.28)"; g.fill(); g.fillStyle = on ? "#1a1030" : "rgba(255,255,255,.55)"; g.fillText(lab, cx, y + h / 2 + 1 * U); y += h + 10 * U; }); }
  if (ladderOn && v) { const tk = tierOf(P, i), [, col] = TIERS[tk], lab = tierLab(tk); g.font = `900 ${26 * U}px ${FONT_STACK(font)}`; const tw = g.measureText(lab).width + 30 * U; rr(g, cx - tw / 2, cy + r + 14 * U, tw, 44 * U, 22 * U); g.fillStyle = col; g.fill(); g.fillStyle = "#1a1030"; g.fillText(lab, cx, cy + r + 37 * U); }
  g.restore();
}

/* ---------------- sahnalar ---------------- */
function drawIntro(g, W, H, U, P, imgs, t, th, font) {
  const v = W < H, p = clamp01(t / .6);
  const pics = imgs.filter(Boolean).slice(0, 3);
  pics.forEach((im, i) => { const w = (v ? 420 : 380) * U, h = w * .66, ang = (i - 1) * .12 + Math.sin(t * 1.3 + i) * .02, cx = W / 2 + (i - 1) * w * .78, cy = (v ? H * .62 : H * .66) + Math.abs(i - 1) * 30 * U;
    g.save(); g.globalAlpha = clamp01((t - .2 - i * .12) / .4); g.translate(cx, cy); g.rotate(ang); imageCard(g, im, -w / 2, -h / 2, w, h, U, { fit: "cover", radius: 20 }); g.restore(); });
  g.save(); const sc = backOut(p); g.translate(W / 2, v ? H * .3 : H * .3); g.scale(sc, sc);
  fitText(g, P.title || P.name, -W * .42, -150 * U, W * .84, 230 * U, { font, max: 110 * U, min: 40 * U, color: "#fff", stroke: .14, lines: 2 });
  const sub = VT(LANG).intro(P.questions.length); g.font = `800 ${38 * U}px ${FONT_STACK(font)}`; const sw = g.measureText(sub).width + 60 * U;
  rr(g, -sw / 2, 100 * U, sw, 70 * U, 35 * U); g.fillStyle = th.acc === "#ffffff" ? "#1a1030" : th.acc; g.fill(); g.fillStyle = th.acc === "#ffffff" ? "#fff" : "#1a1030"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(sub, 0, 136 * U); g.restore();
}
function drawOutro(g, W, H, U, P, t, th, font) {
  const p = clamp01(t / .5);
  g.save(); g.globalAlpha = p; g.translate(W / 2, H * .32); g.scale(backOut(p), backOut(p));
  fitText(g, P.look.outroText || VT(LANG).score, -W * .42, -110 * U, W * .84, 160 * U, { font, max: 96 * U, min: 40 * U, color: "#fff", stroke: .14, lines: 2 });
  g.font = `800 ${44 * U}px ${FONT_STACK(font)}`; g.fillStyle = th.acc; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(vx(LANG, "answer"), 0, 80 * U); g.restore();
  if (t > .6) drawSub(g, W, H, P.look.sub, t - .6, LANG);
  if (t > 1) { g.save(); g.translate(W * .16, H * .75); g.rotate(-.15); drawSticker(g, "bubble", 210 * U, t - 1, VT(LANG).comment); g.restore(); }
}
// daraja banneri: "QIYIN DARAJA!"
function drawLevelBanner(g, W, H, U, b, t, font) {
  const d = t - b.s, D = b.e - b.s, a = clamp01(d / .25) * clamp01((D - d) / .3), [, col] = TIERS[b.tier], lab = tierLab(b.tier);
  g.save(); g.globalAlpha = a; g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, 0, W, H);
  g.translate(W / 2, H / 2); g.rotate(-.05); const sc = backOut(clamp01(d / .45)); g.scale(sc, sc);
  const bw = Math.min(W * .86, 1300 * U), bh = 260 * U; rr(g, -bw / 2, -bh / 2, bw, bh, 40 * U); g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 60 * U; g.fill(); g.shadowColor = "transparent";
  rr(g, -bw / 2, -bh / 2, bw, bh, 40 * U); g.lineWidth = 10 * U; g.strokeStyle = "#fff"; g.stroke();
  fitText(g, VT(LANG).level(lab), -bw / 2 + 40 * U, -bh / 2, bw - 80 * U, bh * .72, { font, max: 130 * U, min: 40 * U, color: "#fff", stroke: .12, lines: 1 });
  g.font = `800 ${40 * U}px ${FONT_STACK(font)}`; g.fillStyle = "#1a1030"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(vx(LANG, "ready"), 0, bh * .3);
  g.restore();
}
// "Keyingi savol" o'tishi (diagonal parda)
function drawNextWipe(g, W, H, U, p, th, font) {
  if (p <= 0 || p >= 1) return; const x = W * 1.25 - p * W * 2.5, sk = H * .35;
  g.save(); g.beginPath(); g.moveTo(x - W * .55, 0); g.lineTo(x + W * .55 + sk, 0); g.lineTo(x + W * .55, H); g.lineTo(x - W * .55 - sk, H); g.closePath();
  g.fillStyle = th.acc === "#ffffff" ? "#1a1030" : th.acc; g.fill(); g.clip();
  g.font = `900 ${110 * U}px ${FONT_STACK(font)}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 14 * U; g.strokeStyle = "#1a1030"; g.strokeText(VT(LANG).next, x, H / 2); g.fillStyle = "#fff"; g.fillText(VT(LANG).next, x, H / 2);
  g.restore();
}
function drawQuestion(g, W, H, U, P, it, t, res, th, font) {
  const q = it.q, type = P.settings.qtype, v = W < H, L = P.look, n = nOpts(P), enter = clamp01((t - it.s) / .45), revealed = t >= it.te, rp = clamp01((t - it.te) / .4), since = Math.max(0, t - it.te);
  const zoom = L.kenburns ? clamp01((t - it.s) / Math.max(1, it.e - it.s)) : 0;
  g.save(); g.globalAlpha = enter;
  const im = res.img(q.image), im2 = res.img(q.image2);
  const opts = (q.o || []).slice(0, n), state = k => !revealed ? "" : k === q.a ? "ok" : L.wrongRed ? "bad" : "dim";
  const appear = k => (t - it.s - .5 - k * .15) / .3;
  if (type === "detective") {
    imageCard(g, im, 0, 0, W, H, U, { fit: "cover", radius: 0, border: false, zoom });
    const gr = g.createLinearGradient(0, H * .45, 0, H); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.85)"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const bh = (v ? 230 : 150) * U; rr(g, 50 * U, 40 * U, W - 100 * U, bh, 18 * U); g.fillStyle = "#c81e2b"; g.fill();
    fitText(g, q.q, 80 * U, 40 * U, W - 160 * U, bh, { font, max: 52 * U, min: 24 * U, color: "#fff", lines: 3 });
    const marks = q.marks?.length ? q.marks : [{ x: .22, y: .55 }, { x: .5, y: .5 }, { x: .78, y: .55 }];
    marks.slice(0, 3).forEach((m, k) => { const cx = m.x * W, cy = m.y * H, r = 46 * U, st = state(k); g.save(); g.globalAlpha = st === "dim" || st === "bad" ? .45 : 1; g.beginPath(); g.arc(cx, cy, r * (st === "ok" ? 1.25 : 1), 0, Math.PI * 2); g.fillStyle = st === "ok" ? "#22c55e" : st === "bad" ? "#e3242b" : th.acc; g.fill(); g.lineWidth = 6 * U; g.strokeStyle = "#fff"; g.stroke();
      g.fillStyle = "#1a1030"; g.font = `900 ${r}px ${FONT_STACK(font)}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(LET[k], cx, cy + 3 * U); g.restore(); });
    const ow = (W - 160 * U) / 3, oy = H - (v ? 330 : 150) * U; opts.forEach((o, k) => optionPill(g, 60 * U + k * (ow + 20 * U), oy, ow, 90 * U, U, LET[k], o, state(k), th, font, appear(k), since));
    if (revealed && q.explain) { g.save(); g.globalAlpha = rp; const eh = (v ? 240 : 150) * U, ey = oy - 24 * U; rr(g, 60 * U, ey - eh, W - 120 * U, eh, 20 * U); g.fillStyle = "rgba(10,6,25,.88)"; g.fill(); g.lineWidth = 4 * U; g.strokeStyle = "#22c55e"; g.stroke();
      fitText(g, q.explain, 90 * U, ey - eh, W - 180 * U, eh, { font, weight: 700, max: 40 * U, min: 20 * U, color: "#fff", lines: 4 }); g.restore(); }
    if (!revealed && t >= it.ts) drawTimer(g, W, H, U, L.timer, it.te - t, it.te - it.ts, th, font, L.timer === "bar" ? { x: W * .2, w: W * .6, y: oy - 70 * U } : { cx: W - 110 * U, cy: (v ? 330 : 260) * U, r: 74 * U });
    g.restore(); return;
  }
  if (type === "oddout") {
    const side = v ? 70 * U : 130 * U;
    const top = L.bannerOn ? drawBanner(g, W, U, (L.banner || BANNER.oddout).toUpperCase(), th, font, v) : 20 * U;
    if (L.showNum || L.ladder) drawLadder(g, U, P, it.i, th, font, v, L.ladder);
    const x = side, y = top + (v ? 70 : 22) * U, w = W - side * 2, h = H - y - 164 * U;
    const rect = imageCard(g, im, x, y, w, h, U, { fit: "contain", radius: 24 });
    if (revealed && q.answerPoint && rect) {
      const cx = rect.x + q.answerPoint.x * rect.w, cy = rect.y + q.answerPoint.y * rect.h;
      const iw = im?.naturalWidth || im?.width, ih = im?.naturalHeight || im?.height;
      const radius = Math.max(30 * U, Math.min(rect.w, rect.h) * .2) * backOut(clamp01(rp / .35));
      const pop = clamp01(rp / .2);
      g.save(); g.globalAlpha = pop; rr(g, rect.x, rect.y, rect.w, rect.h, 18 * U); g.clip();
      g.fillStyle = "rgba(255,255,255,.68)"; g.fillRect(rect.x, rect.y, rect.w, rect.h); g.restore();
      if (iw && ih) {
        const crop = Math.min(iw, ih) * .16;
        const sx = Math.max(0, Math.min(iw - crop, q.answerPoint.x * iw - crop / 2));
        const sy = Math.max(0, Math.min(ih - crop, q.answerPoint.y * ih - crop / 2));
        const scale = backOut(clamp01(rp / .35));
        g.save(); g.globalAlpha = pop; g.translate(cx, cy); g.scale(scale, scale);
        g.beginPath(); g.arc(0, 0, radius, 0, Math.PI * 2); g.fillStyle = "#fff"; g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 20 * U; g.fill(); g.shadowColor = "transparent"; g.clip();
        g.drawImage(im, sx, sy, crop, crop, -radius, -radius, radius * 2, radius * 2); g.restore();
      }
      g.save(); g.globalAlpha = pop; g.beginPath(); g.arc(cx, cy, radius, 0, Math.PI * 2);
      g.lineWidth = 14 * U; g.strokeStyle = "#fff"; g.shadowColor = "#16a34a"; g.shadowBlur = 28 * U; g.stroke();
      g.shadowBlur = 0; g.lineWidth = 8 * U; g.strokeStyle = "#22c55e"; g.stroke(); g.restore();
    }
    const timerBox = L.timer === "bar"
      ? { x: W * .2, w: W * .6, y: H - 74 * U }
      : { cx: W - 100 * U, cy: y + 50 * U, r: 64 * U };
    if (!revealed && t >= it.ts) drawTimer(g, W, H, U, L.timer, it.te - t, it.te - it.ts, th, font, timerBox);
    g.restore(); return;
  }
  // tepada: banner, chapda raqam + zinapoya
  const side = !v && (L.showNum || L.ladder) ? 230 * U : 70 * U;
  let top = L.bannerOn ? drawBanner(g, W, U, (L.banner || VT(LANG).banner[type] || BANNER[type] || "").toUpperCase(), th, font, v) : 20 * U;
  if (L.showNum || L.ladder) drawLadder(g, U, P, it.i, th, font, v, L.ladder);
  // savol matni
  const qh = (v ? 230 : 140) * U, qy = top + (v ? 120 : 14) * U;
  fitText(g, String(q.q).replace(/\*+/g, ""), side, qy, W - side - 70 * U, qh, { font, max: (v ? 68 : 60) * U, min: 26 * U, color: "#fff", stroke: .14, lines: 3 });
  let timerBox = null;
  if (type === "compare") {
    const gap = 70 * U, cw = v ? W - 140 * U : (W - side - 70 * U - gap) / 2, ch = v ? (H - qy - qh - 560 * U) / 2 : H - qy - qh - 260 * U, y0 = qy + qh + 24 * U;
    [im, im2].forEach((m, k) => { const x = v ? 70 * U : side + k * (cw + gap), y = v ? y0 + k * (ch + 150 * U) : y0, st = state(k);
      g.save(); if (st === "dim" || st === "bad") g.globalAlpha = .55; imageCard(g, m, x, y, cw, ch, U, { fit: "cover", zoom }); if (st === "ok") { rr(g, x, y, cw, ch, 26 * U); g.lineWidth = 12 * U; g.strokeStyle = "#22c55e"; g.shadowColor = "#22c55e"; g.shadowBlur = 30 * U; g.stroke(); } g.restore();
      optionPill(g, x + cw * .08, y + ch + 22 * U, cw * .84, 92 * U, U, LET[k], opts[k] || "", st, th, font, appear(k), since); });
    const vx = v ? W / 2 : side + cw + gap / 2, vy = v ? y0 + ch + 75 * U : y0 + ch / 2; g.save(); g.translate(vx, vy); g.rotate(-.08); g.beginPath(); g.arc(0, 0, 64 * U, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill(); g.beginPath(); g.arc(0, 0, 56 * U, 0, Math.PI * 2); g.fillStyle = "#e3242b"; g.fill(); g.fillStyle = "#fff"; g.font = `900 ${50 * U}px ${FONT_STACK(font)}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("VS", 0, 3 * U); g.restore();
    timerBox = L.timer === "bar" ? { x: W * .2, w: W * .6, y: H - 64 * U } : { cx: W - 110 * U, cy: qy + qh / 2, r: 64 * U };
  } else {
    // rasm + variantlar (yonma-yon yoki ustma-ust)
    const barH = L.timer === "bar" ? 90 * U : 0, ix = v ? 70 * U : side, iy = qy + qh + 16 * U, iw = v ? W - 140 * U : (W - side) * .56, ih = v ? H * .36 : H - iy - 50 * U - barH;
    const rect = imageCard(g, im, ix, iy, iw, ih, U, { zoom });
    if (type === "logo") logoMask(g, im, rect, q.mask, U, rp, th, t - it.s);
    const ox = v ? 70 * U : ix + iw + 50 * U, ow = v ? W - 140 * U : W - ox - 70 * U, oh = (v ? 120 : 108) * U, gap = 26 * U, oy0 = v ? iy + ih + 44 * U : iy + (ih - (n * oh + (n - 1) * gap)) / 2;
    if (type === "yesno") { const bw = (ow - gap) / 2; [0, 1].forEach(k => optionPill(g, ox + k * (bw + gap), oy0 + (v ? 0 : (oh + gap) / 2), bw, oh * 1.1, U, LET[k], opts[k] || (k ? "Yo'q" : "Ha"), state(k), th, font, appear(k), since)); }
    else opts.forEach((o, k) => optionPill(g, ox, oy0 + k * (oh + gap), ow, oh, U, LET[k], o, state(k), th, font, appear(k), since));
    timerBox = L.timer === "bar" ? { x: v ? 120 * U : ix + 40 * U, w: v ? W - 240 * U : W - ix - 110 * U, y: v ? oy0 + n * (oh + gap) + 40 * U : H - 74 * U } : v ? { cx: W / 2, cy: Math.min(H - 150 * U, oy0 + n * (oh + gap) + 150 * U), r: 100 * U } : { cx: ix + iw - 30 * U, cy: iy + 30 * U, r: 72 * U };
    if (revealed && q.explain && type !== "yesno") { g.save(); g.globalAlpha = rp; const eh = 110 * U, ey = iy + ih - eh - 26 * U; rr(g, ix + 26 * U, ey, iw - 52 * U, eh, 18 * U); g.fillStyle = "rgba(10,6,25,.88)"; g.fill(); g.lineWidth = 4 * U; g.strokeStyle = "#22c55e"; g.stroke();
      fitText(g, q.explain, ix + 46 * U, ey, iw - 92 * U, eh, { font, weight: 700, max: 34 * U, min: 18 * U, color: "#fff", lines: 2 }); g.restore(); }
    if (revealed && q.explain && type === "yesno") { g.save(); g.globalAlpha = rp; const eh = 100 * U, ey = v ? oy0 + oh * 1.1 + 30 * U : oy0 + (oh + gap) / 2 + oh * 1.1 + 30 * U; rr(g, ox, ey, ow, eh, 18 * U); g.fillStyle = "rgba(10,6,25,.88)"; g.fill(); g.lineWidth = 4 * U; g.strokeStyle = "#22c55e"; g.stroke();
      fitText(g, q.explain, ox + 20 * U, ey, ow - 40 * U, eh, { font, weight: 700, max: 32 * U, min: 18 * U, color: "#fff", lines: 2 }); g.restore(); }
  }
  if (!revealed && t >= it.ts) drawTimer(g, W, H, U, L.timer, it.te - t, it.te - it.ts, th, font, timerBox);
  if (revealed && t - it.te < 1.2) { g.save(); g.globalAlpha = (1 - (t - it.te) / 1.2) * .7; g.fillStyle = "rgba(34,197,94,.22)"; g.fillRect(0, 0, W, H); g.restore(); }
  g.restore();
}

export function drawQuiz(c, t, P, plan, res) {
  LANG = P.settings?.lang || "uz"; if (!P.look.sub) P.look.sub = subOf(null, .66);
  const g = c.getContext("2d"), W = c.width, H = c.height, U = Math.min(W, H) / 1080, L = P.look, th = THEMES[L.theme] || THEMES.teal, font = L.font || "Montserrat";
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = "none";
  background(g, W, H, th, t, L, res);
  const ban = plan.banners?.find(b => t >= b.s && t < b.e);
  if (t < plan.intro) drawIntro(g, W, H, U, P, P.questions.map(q => res.img(q.image)), t, th, font);
  else if (t >= plan.outroS) drawOutro(g, W, H, U, P, t - plan.outroS, th, font);
  else if (ban) drawLevelBanner(g, W, H, U, ban, t, font);
  else { const it = itemAt(plan, t); if (it) { drawQuestion(g, W, H, U, P, it, t, res, th, font); if (L.nextBanner && it.i > 0 && !plan.banners?.some(b => Math.abs(b.e - it.s) < .01)) drawNextWipe(g, W, H, U, (t - it.s) / .7, th, font); } }
  if (t < .25) { g.fillStyle = `rgba(0,0,0,${1 - t / .25})`; g.fillRect(0, 0, W, H); }
}
export async function prepareQuiz(P, res) { const L = P.look; await Promise.all([...P.questions.flatMap(q => [res.waitImg(q.image), res.waitImg(q.image2)]), L.bg === "own" && L.bgKind !== "video" ? res.waitImg(L.bgUrl) : null]); }

/* ---------------- ovoz ---------------- */
export async function scheduleQuiz(ctx, P, plan, t0, out) {
  const L = P.look, S = scheduler(ctx, t0, out), vb = S.bus(L.vol.voice / 100), sb = S.bus(L.sfx ? L.vol.sfx / 100 : 0), speech = [];
  for (const v of plan.voices) { const b = await loadBuffer(v.url).catch(() => null); if (b) { const d = Math.min(v.dur, b.duration - (v.off || 0)); S.play(b, v.t, v.off || 0, d, vb); speech.push([v.t, v.t + d]); } }
  if (L.sfx) { const cache = {}, ev = [...plan.ev, ...(L.outro ? subSfx(L.sub, plan.outroS + .6) : [])]; for (const e of ev) { cache[e.id] = cache[e.id] || await sfxBuffer(e.id); S.play(cache[e.id], e.t, 0, null, sb); } }
  if (L.musicUrl) S.music(await loadBuffer(L.musicUrl).catch(() => null), L.vol.music / 100, speech, plan.total);
  return S.srcs;
}
