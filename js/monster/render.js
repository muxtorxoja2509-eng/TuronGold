// Turon Gold Monster Size dvigateli: qahramonlar kichigidan kattasigacha birin-ketin chiqadi, kamera ortga tortiladi,
// avvalgilari qatorda qoladi, chapda metr chizg'ichi, masshtab uchun odam silueti, oxirida hammasi yonma-yon.
// Fonlar: pastel osmon, kulrang bulutlar, shom, tun, shahar, balandlik (yer → bulut → stratosfera → kosmos), o'z fonim.
import { rr, fitText, FONT_STACK, ease, backOut, clamp01, keyGreen } from "../core/gfx.js";
import { drawSub, subOf, subSfx, SUB_DUR } from "../core/subscribe.js";
import { VT, humanWord } from "../core/vtext.js";
import { loadBuffer, sfxBuffer, scheduler } from "../core/audio.js";

export const BGS = {
  pastel: { name: "Pastel osmon", sky: ["#8f9fe6", "#c9c3f0", "#f6d2c4"], ground: "#d9c6c0", line: "rgba(40,30,70,.28)", text: "#2a2140", acc: "#f5c568", fig: "#1b1626" },
  clouds: { name: "Kulrang bulutlar", sky: ["#8d8f94", "#c4c6ca", "#e0e1e3"], ground: "#262729", line: "rgba(30,30,32,.35)", text: "#1e1f22", acc: "#ff3b3b", fig: "#2b2c2f" },
  alt: { name: "Yerdan kosmosgacha", sky: ["#4f9be6", "#a9d4ff", "#e7f3ff"], ground: "#2c3a24", line: "rgba(255,255,255,.3)", text: "#fff", acc: "#ffd23f", fig: "#141018" },
  city: { name: "Shahar", sky: ["#384a7a", "#9aa7cf", "#f2c6a0"], ground: "#15161c", line: "rgba(255,255,255,.22)", text: "#fff", acc: "#f5c568", fig: "#0f0d16" },
  dusk: { name: "Shom", sky: ["#2b1a4a", "#7a3d5a", "#c96a4a"], ground: "#120a1c", line: "rgba(255,255,255,.2)", text: "#fff", acc: "#f5c568", fig: "#0e0914" },
  night: { name: "Tun", sky: ["#05060f", "#111a33", "#1e2a4a"], ground: "#05060a", line: "rgba(255,255,255,.18)", text: "#fff", acc: "#7c5cff", fig: "#000" },
  desert: { name: "Cho'l", sky: ["#e9a25b", "#f3c98b", "#fbe6c2"], ground: "#b98446", line: "rgba(80,40,10,.3)", text: "#3a220c", acc: "#ff5a1f", fig: "#1d120a" },
  ocean: { name: "Okean", sky: ["#0b4f7a", "#2d8fc4", "#a7dcf2"], ground: "#0a3550", line: "rgba(255,255,255,.25)", text: "#fff", acc: "#ffd23f", fig: "#05141f" },
  forest: { name: "O'rmon", sky: ["#2f5a3a", "#6f9a6a", "#cfe0b8"], ground: "#1f2e1a", line: "rgba(255,255,255,.22)", text: "#fff", acc: "#f5c568", fig: "#0b120a" },
  space: { name: "Koinot", sky: ["#020208", "#0d0a24", "#24124a"], ground: "#08060f", line: "rgba(255,255,255,.18)", text: "#fff", acc: "#38e1ff", fig: "#000" },
  studio: { name: "Qora studiya", sky: ["#0c0c10", "#16161c", "#24242c"], ground: "#050507", line: "rgba(255,255,255,.14)", text: "#e8e8ee", acc: "#ff3b3b", fig: "#000" },
  white: { name: "Oq studiya", sky: ["#e9e9ee", "#f4f4f7", "#ffffff"], ground: "#cfcfd6", line: "rgba(20,20,30,.22)", text: "#1a1a22", acc: "#e10026", fig: "#101014" },
  own: { name: "O'z fonim", sky: ["#222", "#333", "#444"], ground: "#111", line: "rgba(255,255,255,.3)", text: "#fff", acc: "#f5c568", fig: "#0e0914" }
};
const OLD_SKY = { day: "alt", storm: "clouds" };
export function defaultMonsterLook() {
  return { bg: "pastel", bgUrl: "", bgKind: "", musicUrl: "", musicName: "", vol: { music: 30, sfx: 70, voice: 100 }, sfx: true, voice: false, voiceName: "Charon",
    chan: "", titleOn: true, outro: true, human: true, ft: true, lineup: true, dir: "ltr",
    txt: { font: "Montserrat", color: "#ffffff", acc: "", size: 100, anim: "type", keepPrev: false, typeSfx: true },
    sil: { tint: true, color: "#0e0e12", keepGlow: false },
    real: { shape: "circle", x: .86, y: .22, size: 100, stroke: "#ffffff", sw: 10 },
    sub: subOf(null, .62), outroText: "" };
}
// eski loyihalar uchun yetishmayotgan sozlamalar
export function ensureMonsterLook(L) {
  const d = defaultMonsterLook();
  for (const k of ["txt", "sil", "real"]) L[k] = { ...d[k], ...(L[k] || {}) };
  L.sub = subOf(L.sub, .62); if (L.outroText === undefined) L.outroText = "";
  return L;
}
// matn animatsiyalari
export const TXT_ANIMS = [["type", "Klaviatura"], ["fade", "Paydo bo'lish"], ["pop", "Sakrab chiqish"], ["slide", "Pastdan chiqish"], ["zoom", "Kattalashib"], ["none", "Animatsiyasiz"]];
export const REAL_SHAPES = [["circle", "Doira"], ["rounded", "Yumaloq burchak"], ["square", "Kvadrat"], ["hex", "Olti burchak"]];
const TYPE_CPS = 16;   // klaviatura: soniyasiga harf
// ketma-ketlik (qahramon vaqtining ulushi): avval siluet chiqadi → keyin nomi yoziladi → keyin haqiqiy rasm
export const T_RISE = .42, T_LABEL = .42, T_REAL = .62;
// har bir qahramonning haqiqiy rasmi uchun alohida joy/o'lcham (bo'lmasa umumiy sozlama)
export const realOf = (L, x) => ({ ...L.real, ...(x?.realPos || {}) });
export const lookBg = L => BGS[L.bg] ? L.bg : OLD_SKY[L.sky] || BGS[L.sky] && L.sky || "pastel";

export function monsterPlan(P) {
  const L = P.look, per = +P.settings.per || 4, intro = L.titleOn ? 2.6 : 0, n = P.items.length;
  const items = P.items.map((x, i) => ({ i, x, s: intro + i * per }));
  const lineS = intro + n * per, lineD = L.lineup && n > 1 ? 5 : 0, outroS = lineS + lineD + .6;
  const ev = items.map(it => ({ id: it.i === n - 1 ? "impact_boom" : "whoosh_soft_06", t: it.s }));
  if (lineD) ev.push({ id: "whoosh_soft_06", t: lineS });
  return { intro, per, items, lineS, lineD, outroS, total: Math.max(1, outroS + (L.outro ? 4 : 0)), ev };
}
const niceStep = v => { const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };
export const fmtH = h => h >= 1000 ? (h / 1000).toFixed(h >= 10000 ? 0 : 1).replace(/\.0$/, "") + " km" : h >= 10 ? Math.round(h) + " m" : h >= 1 ? h.toFixed(1).replace(/\.0$/, "") + " m" : Math.round(h * 100) + " sm";
const fmtFt = h => { const f = h * 3.28084; return f >= 5280 * 2 ? (f / 5280).toFixed(1).replace(/\.0$/, "") + " mi" : (f >= 100 ? Math.round(f) : f.toFixed(1).replace(/\.0$/, "")) + " ft"; };
// gapirish uchun: "12 metr"
export function sayH(h, lang) {
  const w = { uz: ["santimetr", "metr", "kilometr"], ru: ["сантиметров", "метров", "километров"], en: ["centimeters", "meters", "kilometers"], tr: ["santimetre", "metre", "kilometre"] }[lang] || ["centimeters", "meters", "kilometers"];
  return h >= 1000 ? `${+(h / 1000).toFixed(1)} ${w[2]}` : h >= 1 ? `${+h.toFixed(h >= 10 ? 0 : 1)} ${w[1]}` : `${Math.round(h * 100)} ${w[0]}`;
}

// rasm (yashil fon olib tashlangan) yoki rasm bo'lmasa — qorong'i shakl
const TINT = new WeakMap();
function tinted(src, color, keepGlow) {
  let m = TINT.get(src); if (!m) TINT.set(src, m = new Map()); const key = color + (keepGlow ? "g" : ""); if (m.has(key)) return m.get(key);
  const c = document.createElement("canvas"); c.width = src.width; c.height = src.height; const g = c.getContext("2d"); g.drawImage(src, 0, 0);
  if (keepGlow) { // yorqin to'yingan joylar (ko'z, olov) qoladi, qolgani bir xil rang
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data, n = parseInt(color.slice(1), 16), R = n >> 16 & 255, G = n >> 8 & 255, B = n & 255;
    for (let i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; const mx = Math.max(p[i], p[i + 1], p[i + 2]), mn = Math.min(p[i], p[i + 1], p[i + 2]); if (mx > 140 && (mx - mn) / mx > .45) continue; p[i] = R; p[i + 1] = G; p[i + 2] = B; }
    g.putImageData(d, 0, 0);
  } else { g.globalCompositeOperation = "source-in"; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); }
  m.set(key, c); return c;
}
let CURP = null;   // chizilayotgan loyiha (siluet bo'yash sozlamasi uchun)
function figure(res, x) { const im = res.img(x.image); if (!im) return null; const k = keyGreen(im), S = CURP?.look?.sil; return S?.tint && CURP.imgMode !== "real" ? tinted(k, S.color || "#0e0e12", S.keepGlow) : k; }
function aspectOf(res, x) { const f = figure(res, x); return f ? f.width / f.height : x.kind === "building" ? .45 : .6; }
const HUMAN_H = 1.75;

// ---------- fonlar ----------
let cloudTex = null;
function clouds(W, H) { // kulrang bulutlar teksturasi (bir marta chiziladi, keyin suriladi)
  if (cloudTex && cloudTex.width === W * 2 && cloudTex.height === H) return cloudTex;
  const c = document.createElement("canvas"); c.width = W * 2; c.height = H; const g = c.getContext("2d");
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 46; i++) {
    const x = rnd() * W * 2, y = H * (.08 + rnd() * .7), r = H * (.05 + rnd() * .09) * (1 + layer * .3), sh = 200 + layer * 18 + rnd() * 20;
    for (let k = 0; k < 6; k++) { const cx = x + (rnd() - .5) * r * 2.4, cy = y + (rnd() - .5) * r * .5, rr2 = r * (.5 + rnd() * .6);
      const gr = g.createRadialGradient(cx, cy - rr2 * .3, rr2 * .1, cx, cy, rr2); gr.addColorStop(0, `rgba(${sh},${sh},${sh + 3},.75)`); gr.addColorStop(1, `rgba(${sh - 40},${sh - 40},${sh - 36},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, rr2, 0, 7); g.fill();
      [cx - W * 2, cx + W * 2].forEach(xx => { if (xx > -rr2 && xx < W * 2 + rr2) { g.fillStyle = gr; g.save(); g.translate(xx - cx, 0); g.beginPath(); g.arc(cx, cy, rr2, 0, 7); g.fill(); g.restore(); } }); }
  }
  return (cloudTex = c);
}
function stars(g, W, H, a, seed0 = 3) { let s = seed0; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; g.save(); g.globalAlpha = a; g.fillStyle = "#fff"; for (let i = 0; i < 160; i++) { const r = rnd() * 1.6 + .3; g.fillRect(rnd() * W, rnd() * H * .9, r, r); } g.restore(); }
function mix(a, b, p) { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), c = (s) => Math.round(((pa >> s) & 255) * (1 - p) + ((pb >> s) & 255) * p); return "#" + ((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, "0"); }

function drawBg(g, W, H, groundY, B, key, t, V, camX, k, sx, sy, res, L) {
  if (key === "own") {
    const m = res.media?.(L.bgUrl, L.bgKind);
    if (m) { const iw = m.videoWidth || m.naturalWidth, ih = m.videoHeight || m.naturalHeight; if (iw) { const s = Math.max(W / iw, H / ih); g.drawImage(m, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s); return; } }
  }
  let sky = B.sky;
  if (key === "alt") { // balandlikka qarab: yer (ko'k) → bulutlar → stratosfera (to'q ko'k) → kosmos (qora)
    const p1 = clamp01(Math.log10(Math.max(1, V) / 800) / 1.3), p2 = clamp01(Math.log10(Math.max(1, V) / 15000) / 1);
    sky = [mix(mix("#4f9be6", "#1c3f8f", p1), "#02030a", p2), mix(mix("#a9d4ff", "#3f6fc4", p1), "#0a1030", p2), mix(mix("#e7f3ff", "#9cc4f2", p1), "#2a3f7a", p2)];
  }
  const gr = g.createLinearGradient(0, 0, 0, groundY); gr.addColorStop(0, sky[0]); gr.addColorStop(.6, sky[1]); gr.addColorStop(1, sky[2]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (key === "night" || key === "space") stars(g, W, H, .8);
  if (key === "space") { g.save(); const nb = g.createRadialGradient(W * .7, H * .3, 0, W * .7, H * .3, H * .7); nb.addColorStop(0, "rgba(140,60,220,.35)"); nb.addColorStop(1, "rgba(140,60,220,0)"); g.fillStyle = nb; g.fillRect(0, 0, W, H); g.restore(); }
  if (key === "alt") {
    stars(g, W, H, clamp01(Math.log10(Math.max(1, V) / 20000) * 1.4));
    // dunyoga bog'langan bulut qatlami (1.5–3 km balandlikda)
    const y1 = sy(3000), y2 = sy(1500);
    if (y2 > 0 && y1 < groundY) { g.save(); g.globalAlpha = .85; const tex = clouds(W, H); const off = ((camX * k * .2) % (W * 2) + W * 2) % (W * 2); g.drawImage(tex, off, 0, W, H, 0, y1, W, Math.max(4, y2 - y1)); g.restore(); }
  }
  if (key === "clouds") { const tex = clouds(W, H), off = (t * 12 * W / 1920) % (W * 2); g.save(); g.globalAlpha = .9; g.drawImage(tex, off, 0, Math.min(W, W * 2 - off), H, 0, 0, Math.min(W, W * 2 - off), groundY); if (off > W) g.drawImage(tex, 0, 0, off - W, H, W * 2 - off, 0, off - W, groundY); g.restore(); }
  if (key === "pastel") { g.save(); g.globalAlpha = .5; const sun = g.createRadialGradient(W * .78, groundY * .82, 0, W * .78, groundY * .82, H * .5); sun.addColorStop(0, "rgba(255,240,220,.9)"); sun.addColorStop(1, "rgba(255,240,220,0)"); g.fillStyle = sun; g.fillRect(0, 0, W, H); g.restore(); }
  if (key === "dusk") { g.fillStyle = "rgba(30,15,45,.55)"; g.beginPath(); g.moveTo(0, groundY); for (let x = 0; x <= W; x += 30) g.lineTo(x, groundY - (60 + 40 * Math.sin((x / W) * 6 + camX * .02)) * H / 1080); g.lineTo(W, groundY); g.fill(); }
  if (key === "city") { // dunyoga bog'langan binolar (10–160 m) — kamera uzoqlashgani sari kichrayadi
    g.save(); const kb = k * .4, bx = x => W * .5 + (x - camX * .4) * kb, x0 = camX * .4 - W / kb, x1 = camX * .4 + W / kb, step = 16; let i0 = Math.floor(x0 / step) - 2; // uzoqdagi shahar (parallaks)
    for (let i = i0; i * step < x1 + step * 2; i++) { const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, h = 10 + r * r * 80, w = step * (.5 + r * .4), px = bx(i * step), pw = w * kb, ph = h * kb;
      if (ph < 1 || px > W || px + pw < 0) continue; g.fillStyle = `rgba(28,30,52,${.35 + r * .25})`; g.fillRect(px, groundY - ph, pw, ph);
      if (ph > 30) { g.fillStyle = "rgba(255,214,120,.22)"; for (let wy = groundY - ph + 6; wy < groundY - 6; wy += Math.max(6, ph / 18)) for (let wx = px + 4; wx < px + pw - 4; wx += Math.max(6, pw / 6)) if ((wx * 7 + wy * 3) % 5 < 2) g.fillRect(wx, wy, Math.max(1.5, pw / 18), Math.max(1.5, ph / 40)); } }
    g.restore();
  }
}

// ---------- odam silueti (masshtab) ----------
function drawHuman(g, x, y, w, h, color) {
  g.save(); g.fillStyle = color; const hr = h * .075;
  g.beginPath(); g.arc(x + w / 2, y + hr, hr, 0, 7); g.fill();
  rr(g, x + w * .18, y + hr * 2.1, w * .64, h * .42, w * .18); g.fill();                       // tana
  rr(g, x + w * .2, y + h * .52, w * .26, h * .48, w * .1); g.fill(); rr(g, x + w * .54, y + h * .52, w * .26, h * .48, w * .1); g.fill(); // oyoqlar
  rr(g, x + w * .02, y + hr * 2.3, w * .17, h * .36, w * .08); g.fill(); rr(g, x + w * .81, y + hr * 2.3, w * .17, h * .36, w * .08); g.fill(); // qo'llar
  g.restore();
}

// ---------- kamera ----------
function camFor(lay, W, H, groundY) {
  const span = groundY - H * .12, hum = lay.human, all = [...(hum ? [hum] : []), ...lay.items];
  const left = Math.min(...all.map(x => x.x0)), right = Math.max(...all.map(x => x.x0 + x.w)), maxH = Math.max(...all.map(x => x.h)), ax = lay.rtl ? .42 : .58;
  return {
    item: i => { const it = lay.items[i]; return { cx: it.x0 + it.w / 2, V: Math.max(it.h * 1.45, (hum ? HUMAN_H : 0) * 1.6), ax }; },
    lineup: () => { const wv = (right - left) * 1.12; return { cx: (left + right) / 2, V: Math.max(maxH * 1.3, wv * span / W), ax: .5 }; }
  };
}
const lerpCam = (a, b, p) => ({ cx: a.cx + (b.cx - a.cx) * p, V: Math.exp(Math.log(a.V) + (Math.log(b.V) - Math.log(a.V)) * p), ax: a.ax + (b.ax - a.ax) * p });

export function drawMonster(c, t, P, plan, res) {
  CURP = P;
  const g = c.getContext("2d"), W = c.width, H = c.height, U = Math.min(W, H) / 1080, L = ensureMonsterLook(P.look), key = lookBg(L), B = BGS[key], TX = L.txt, lang = P.settings?.lang;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = "none";
  const groundY = H * .86, items = plan.items;
  if (!items.length) { g.fillStyle = B.sky[1]; g.fillRect(0, 0, W, H); return; }
  // joylashuv (dunyo koordinatalari, metrda)
  const lay = { items: [], human: null }; let wx = 0;
  const rtl = L.dir === "rtl";
  if (L.human) { lay.human = { h: HUMAN_H, w: HUMAN_H * .32, x0: rtl ? HUMAN_H * .58 : -HUMAN_H * .9 }; }
  items.forEach(it => { const h = Math.max(.05, +it.x.h || 1), w = h * aspectOf(res, it.x); lay.items.push({ ...it, h, w, x0: rtl ? -wx - w : wx }); wx += w + Math.max(h * .16, .4); });
  lay.rtl = rtl; const cams = camFor(lay, W, H, groundY);
  const k0 = (t - plan.intro) / plan.per, cur = Math.max(0, Math.min(items.length - 1, Math.floor(k0))), fr = t < plan.intro ? 0 : clamp01(k0 - cur), mv = ease(clamp01(fr / T_RISE));
  let cam;
  if (t < plan.intro) cam = cams.item(0);
  else if (t < plan.lineS) cam = cur === 0 ? cams.item(0) : lerpCam(cams.item(cur - 1), cams.item(cur), mv);
  else cam = plan.lineD ? lerpCam(cams.item(items.length - 1), cams.lineup(), ease(clamp01((t - plan.lineS) / 2.2))) : cams.item(items.length - 1);
  const V = cam.V, camX = cam.cx, k = (groundY - H * .12) / V, sx = x => W * cam.ax + (x - camX) * k, sy = y => groundY - y * k;
  drawBg(g, W, H, groundY, B, key, t, V, camX, k, sx, sy, res, L);
  // chizg'ich: metr chiziqlari (va fut)
  const step = niceStep(V / 5); g.save(); g.font = `700 ${24 * U}px ${FONT_STACK(key === "clouds" ? "Lora" : "Montserrat")}`; g.textBaseline = "middle";
  for (let y = step; y < V * 1.1; y += step) { const py = sy(y); if (py < 8 * U) break; g.strokeStyle = B.line; g.lineWidth = 2 * U; g.setLineDash(key === "clouds" ? [] : [10 * U, 12 * U]); g.beginPath(); g.moveTo(0, py); g.lineTo(W, py); g.stroke(); g.setLineDash([]);
    g.fillStyle = B.text; g.textAlign = "left"; g.fillText(fmtH(y).toUpperCase(), 16 * U, py - 16 * U); }
  g.restore();
  const showAll = t >= plan.lineS;
  // odam
  if (lay.human) { const hu = lay.human, x = sx(hu.x0), w = hu.w * k, h = hu.h * k; if (h > 2) { drawHuman(g, x, groundY - h, w, h, B.fig);
    if (h > 26 * U) { g.save(); g.font = `800 ${Math.min(26, Math.max(14, h / U / 6)) * U}px ${FONT_STACK("Montserrat")}`; g.fillStyle = B.text; g.textAlign = "center"; g.fillText(humanWord(lang), x + w / 2, groundY - h - 30 * U); g.font = `600 ${Math.min(20, Math.max(12, h / U / 8)) * U}px ${FONT_STACK("Montserrat")}`; g.fillText(fmtH(HUMAN_H) + (L.ft ? " / " + fmtFt(HUMAN_H) : ""), x + w / 2, groundY - h - 10 * U); g.restore(); } } }
  // qahramonlar
  const labels = [];
  lay.items.forEach((it, i) => {
    if (!showAll && (t < plan.intro ? i > 0 : i > cur)) return;
    const rise = !showAll && i === cur && t >= plan.intro ? ease(clamp01(fr / T_RISE)) : 1, x = sx(it.x0), w = it.w * k, h = it.h * k, y = sy(it.h) + h * (1 - rise);
    if (x + w < 0 || x > W || h < .8) return;
    const f = figure(res, it.x);
    g.save(); g.beginPath(); g.rect(0, 0, W, groundY); g.clip();
    if (f) g.drawImage(f, x, y, w, h); else { g.fillStyle = B.fig; rr(g, x, y, w, h, Math.min(w, h) * .3); g.fill(); g.fillStyle = "#ff2a2a"; g.beginPath(); g.arc(x + w * .38, y + h * .18, Math.max(1.5, w * .05), 0, 7); g.arc(x + w * .62, y + h * .18, Math.max(1.5, w * .05), 0, 7); g.fill(); }
    g.restore();
    if (h > 22 * U) labels.push({ i, x, w, y, h, it });
  });
  // yorliqlar: nom + "69 m / 226 ft"
  const FN = FONT_STACK(TX.font || "Montserrat"), accC = TX.acc || B.acc;
  labels.forEach(({ i, x, w, y, h, it }) => {
    const on = !showAll && i === cur;
    if (!on && !showAll && !TX.keepPrev) return;                       // oldingi qahramon matni o'chadi
    const dl = (fr - T_LABEL) * plan.per;                                // yorliq chiqqanidan beri soniya (siluet chiqib bo'lgach)
    let a = on ? (TX.anim === "type" || TX.anim === "none" ? (dl >= 0 ? 1 : 0) : clamp01(dl / .45)) : showAll ? clamp01((t - plan.lineS - 1.6) / .6) * .95 : .9; if (a <= 0) return;
    if (on) a *= clamp01((1 - fr) * plan.per / .25);                     // keyingisi kelishidan oldin sekin o'chadi
    const cx = x + w / 2, fs = Math.min(on ? 46 : 34, Math.max(16, w / U / 4.5)) * U * (TX.size || 100) / 100, t2full = fmtH(it.h) + (L.ft ? " / " + fmtFt(it.h) : "");
    let t1 = it.x.name, t2 = t2full, sc = 1, dy = 0;
    if (on && TX.anim === "type") { const n = Math.floor(dl * TYPE_CPS); t1 = t1.slice(0, Math.max(0, n)); t2 = t2full.slice(0, Math.max(0, n - it.x.name.length - 2)); }
    if (on && TX.anim === "pop") sc = backOut(clamp01(dl / .45));
    if (on && TX.anim === "zoom") sc = .4 + .6 * ease(clamp01(dl / .5));
    if (on && TX.anim === "slide") dy = (1 - ease(clamp01(dl / .5))) * fs * 1.6;
    const ly = Math.max(fs * 1.4, y - fs * 1.9) + dy;
    g.save(); g.globalAlpha = a; g.textAlign = "center"; g.textBaseline = "middle"; g.translate(cx, ly); g.scale(Math.max(.01, sc), Math.max(.01, sc));
    if (t1) { g.font = `900 ${fs}px ${FN}`; g.lineJoin = "round"; g.lineWidth = fs * .16; g.strokeStyle = "rgba(10,6,20,.85)"; g.strokeText(t1, 0, -fs * .35); g.fillStyle = on ? accC : TX.color || "#fff"; g.fillText(t1, 0, -fs * .35);
      if (on && TX.anim === "type" && t1.length < it.x.name.length && Math.floor(dl * 3) % 2 === 0) { const tw = g.measureText(t1).width; g.fillRect(tw / 2 + fs * .06, -fs * .78, fs * .08, fs * .86); } }
    if (t2) { g.font = `700 ${fs * .55}px ${FN}`; const w2 = g.measureText(t2full).width, bw = w2 + fs * .6, bh = fs * .82; rr(g, -bw / 2, fs * .28, bw, bh, bh * .25); g.fillStyle = "rgba(10,6,20,.82)"; g.fill();
      g.fillStyle = TX.color || "#fff"; g.fillText(t2, 0, fs * .28 + bh / 2); }
    g.restore();
  });
  // yer
  g.fillStyle = B.ground; g.fillRect(0, groundY, W, H - groundY); g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(0, groundY, W, 3 * U);
  if (L.chan) { g.save(); g.font = `800 ${28 * U}px ${FONT_STACK("Montserrat")}`; g.fillStyle = "rgba(255,255,255,.4)"; g.textAlign = "right"; g.textBaseline = "middle"; g.fillText(L.chan, W - 36 * U, groundY + (H - groundY) / 2); g.restore(); }
  // haqiqiy rasm (burchakdagi doira)
  const real = t >= plan.intro && t < plan.lineS ? res.img(items[cur].x.real) : null;
  if (real) { const x0 = items[cur].x, RL = realOf(L, x0), r = 160 * U * (RL.size || 100) / 100, cx = RL.x * W, cy = RL.y * H, a = clamp01((fr - T_REAL) / .08) * clamp01((1 - fr) / .06), sc = backOut(clamp01((fr - T_REAL) / .14)), bw = (RL.sw ?? 10) * U;
    g.save(); g.globalAlpha = a; g.translate(cx, cy); g.scale(sc, sc);
    const shape = (rad) => { g.beginPath(); if (RL.shape === "square") g.rect(-rad, -rad, rad * 2, rad * 2); else if (RL.shape === "rounded") g.roundRect(-rad, -rad, rad * 2, rad * 2, rad * .25); else if (RL.shape === "hex") { for (let q = 0; q < 6; q++) { const an = Math.PI / 6 + q * Math.PI / 3; g[q ? "lineTo" : "moveTo"](rad * Math.cos(an), rad * Math.sin(an)); } g.closePath(); } else g.arc(0, 0, rad, 0, 7); };
    g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 24 * U; if (bw > 0) { shape(r + bw); g.fillStyle = RL.stroke || "#fff"; g.fill(); } g.shadowColor = "transparent"; shape(r); g.clip();
      // asosiy ko'rinadigan joy (focus) va yaqinlashtirish — foydalanuvchi tanlaydi
      const fo = x0.realFocus || {}, z = Math.max(1, +fo.z || 1), iw = real.naturalWidth, ih = real.naturalHeight, s2 = Math.max(2 * r / iw, 2 * r / ih) * z, dw = iw * s2, dh = ih * s2;
      const ox = Math.max(r - dw, Math.min(-r, -(fo.x ?? .5) * dw)), oy = Math.max(r - dh, Math.min(-r, -(fo.y ?? .5) * dh));
      g.drawImage(real, ox, oy, dw, dh); g.restore(); }
  // sarlavha va oxiri
  if (t < plan.intro) { const p = clamp01(t / .5) * clamp01((plan.intro - t) / .4); g.save(); g.globalAlpha = p; g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(0, 0, W, H);
    fitText(g, P.name, W * .1, H * .3, W * .8, H * .3, { max: 110 * U, min: 40 * U, color: "#fff", stroke: .14, lines: 2 }); g.restore(); }
  if (t >= plan.outroS && L.outro) { const d = t - plan.outroS; g.save(); g.fillStyle = `rgba(0,0,0,${clamp01(d / .5) * .55})`; g.fillRect(0, 0, W, H);
    g.globalAlpha = clamp01(d / .5); fitText(g, L.outroText || VT(lang).wow, W * .1, H * .2, W * .8, H * .2, { font: TX.font, max: 80 * U, min: 36 * U, color: "#fff", stroke: .14, lines: 2 });
    g.globalAlpha = 1; drawSub(g, W, H, L.sub, d - .5, lang); g.restore(); }
  if (t < .25) { g.fillStyle = `rgba(0,0,0,${1 - t / .25})`; g.fillRect(0, 0, W, H); }
}
export { bgMedia } from "../core/bgmedia.js";
export async function prepareMonster(P, res) {
  const L = P.look; await Promise.all([...P.items.flatMap(x => [res.waitImg(x.image), res.waitImg(x.real)]), L.bg === "own" && L.bgKind !== "video" ? res.waitImg(L.bgUrl) : null]);
}
export async function scheduleMonster(ctx, P, plan, t0, out) {
  const L = P.look, S = scheduler(ctx, t0, out), sb = S.bus(L.sfx ? L.vol.sfx / 100 : 0);
  ensureMonsterLook(L);
  if (L.sfx) { const cache = {}, ev = [...plan.ev], tb = S.bus((L.vol.sfx / 100) * .55);
    if (L.txt.anim === "type" && L.txt.typeSfx) plan.items.forEach(it => { const n = Math.min(28, String(it.x.name || "").length + 6), t1 = it.s + T_LABEL * plan.per; for (let q = 0; q < n; q += 2) ev.push({ id: "click_type", t: t1 + q / TYPE_CPS, v: .55 }); });
    plan.items.forEach(it => { if (it.x.real) ev.push({ id: "pop_soft", t: it.s + T_REAL * plan.per }); });   // haqiqiy rasm chiqishi
    if (L.outro) ev.push(...subSfx(L.sub, plan.outroS + .5));
    for (const e of ev) { cache[e.id] = cache[e.id] || await sfxBuffer(e.id); S.play(cache[e.id], e.t, 0, null, e.v ? tb : sb); } }
  const speech = [];
  if (L.voice) { const vb = S.bus((L.vol.voice ?? 100) / 100);
    for (const it of plan.items) { const v = it.x.voice; if (!v?.url) continue; const buf = await loadBuffer(v.url).catch(() => null); if (!buf) continue; const at = it.s + .45; S.play(buf, at, 0, null, vb); speech.push([at, at + buf.duration]); } }
  if (L.musicUrl) S.music(await loadBuffer(L.musicUrl).catch(() => null), L.vol.music / 100, speech, plan.total);
  return S.srcs;
}
