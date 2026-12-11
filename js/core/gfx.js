// Turon Gold grafik yadrosi — barcha shablonlar uchun umumiy: rasm keshi, shriftlar, matn, yashil fonni olib tashlash,
// kadrlararo o'tishlar va o'zimiz chizgan animatsiyali stikerlar (emojisiz, vektor).

/* ---------------- rasmlar ---------------- */
export class Images {
  constructor(onChange) { this.onChange = onChange || (() => {}); this.map = new Map(); this._t = 0; }
  changed() { cancelAnimationFrame(this._t); this._t = requestAnimationFrame(() => this.onChange()); }
  img(url) {
    if (!url) return null;
    let e = this.map.get(url);
    if (!e) { const im = new Image(); e = { im, ok: false }; this.map.set(url, e); im.onload = () => { e.ok = true; this.changed(); }; im.onerror = () => { e.bad = true; }; im.src = url; }
    return e.ok ? e.im : null;
  }
  waitImg(url) {
    if (!url) return Promise.resolve(null); const im = this.img(url); if (im) return Promise.resolve(im);
    const e = this.map.get(url); if (e.bad) return Promise.resolve(null);
    return new Promise(ok => { e.im.addEventListener("load", () => ok(e.im), { once: true }); e.im.addEventListener("error", () => ok(null), { once: true }); setTimeout(() => ok(null), 15000); });
  }
}

/* ---------------- shriftlar (FlowCraft studio shriftlari) ---------------- */
// Shriftlar (assets/story/fonts, SIL OFL / Apache 2.0 — litsenziyalar licenses/ papkasida).
// Qiymat: qalinliklar ro'yxati (Nom-500.ttf ...) yoki "var" — bitta o'zgaruvchan fayl (Nom-var.ttf, 100–900).
export const FONTS = {
  "Montserrat": [500, 700, 900], "Poppins": [500, 700, 900], "Inter": [500, 800], "Rubik": "var", "Nunito": "var", "Raleway": "var", "Exo 2": "var", "Kanit": [700, 900],
  "Oswald": [500, 600, 700], "Anton": [400], "Bebas Neue": [400], "Teko": "var", "Archivo Black": [400], "Russo One": [400], "Passion One": [700],
  "Bangers": [400], "Luckiest Guy": [400], "Titan One": [400], "Fredoka": "var", "Bungee": [400], "Righteous": [400], "Comfortaa": "var",
  "Lora": [500, 700], "Playfair Display": "var", "Roboto Slab": "var", "Alfa Slab One": [400],
  "Lobster": [400], "Pacifico": [400], "Caveat": "var", "Permanent Marker": [400],
  "Orbitron": "var", "Press Start 2P": [400], "Black Ops One": [400], "Creepster": [400], "JetBrains Mono": [500, 700]
};
// kirill yozuvi bor shriftlar (rus, qozoq, tojik... videolari uchun)
export const CYR_FONTS = new Set(["Montserrat", "Inter", "Rubik", "Nunito", "Raleway", "Exo 2", "Oswald", "Lora", "Playfair Display", "Roboto Slab", "Comfortaa", "Russo One", "Lobster", "Caveat", "Press Start 2P", "Alfa Slab One", "JetBrains Mono", "Bebas Neue", "Anton", "Kanit"]);
const FONT_DONE = new Map();
const fontFile = (name, w) => `url("./assets/story/fonts/${name.replace(/\s/g, "")}-${w}.ttf")`;
export function loadFont(name) {
  const spec = FONTS[name]; if (!spec) return Promise.resolve();
  if (!FONT_DONE.has(name)) FONT_DONE.set(name, (async () => {
    // bitta qalinlikli shrift barcha qalinliklarga xizmat qiladi (brauzer soxta qalinlashtirmasin)
    const list = spec === "var" ? [["var", "100 900"]] : spec.length === 1 ? [[spec[0], "100 900"]] : spec.map(w => [w, String(w)]);
    await Promise.all(list.map(async ([w, weight]) => { try { const ff = new FontFace(name, fontFile(name, w), { weight }); await ff.load(); document.fonts.add(ff); } catch {} }));
  })());
  return FONT_DONE.get(name);
}
export const loadAllFonts = () => Promise.all(Object.keys(FONTS).map(loadFont));
// shrift tanlash panelini chizish: har bir nom o'z shriftida ko'rinadi
export function fontGrid(selected, attr = "data-font") {
  loadAllFonts();
  return `<div class="font-grid">${Object.keys(FONTS).map(n => `<button class="font-tile${n === selected ? " on" : ""}" ${attr}="${n}" style="font-family:'${n}',sans-serif;font-weight:${FONTS[n] === "var" ? 800 : Math.max(...FONTS[n])}">${n}</button>`).join("")}</div>`;
}
export const FONT_STACK = name => `'${name}', 'Montserrat', 'Segoe UI', sans-serif`;
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
export function wrapLines(g, text, width, max = 4) {
  const ws = String(text || "").split(/\s+/).filter(Boolean), out = []; let line = "";
  for (const w of ws) { const t = line ? line + " " + w : w; if (g.measureText(t).width <= width || !line) line = t; else { out.push(line); line = w; } }
  if (line) out.push(line); return out.slice(0, max);
}
// matnni qutiga sig'dirib yozish (o'lchamni o'zi kichraytiradi)
export function fitText(g, text, x, y, w, h, { font = "Montserrat", weight = 900, max = 80, min = 22, color = "#fff", align = "center", stroke = 0, strokeColor = "rgba(0,0,0,.85)", lines = 3 } = {}) {
  let size = max, L;
  for (; size >= min; size -= 2) { g.font = `${weight} ${size}px ${FONT_STACK(font)}`; L = wrapLines(g, text, w, 99); if (L.length <= lines && L.length * size * 1.15 <= h) break; }
  L = L.slice(0, lines); const lh = size * 1.15, y0 = y + h / 2 - (L.length - 1) * lh / 2;
  g.textAlign = align; g.textBaseline = "middle"; const tx = align === "center" ? x + w / 2 : align === "right" ? x + w : x;
  L.forEach((s, i) => { if (stroke) { g.lineJoin = "round"; g.lineWidth = size * stroke; g.strokeStyle = strokeColor; g.strokeText(s, tx, y0 + i * lh); } g.fillStyle = color; g.fillText(s, tx, y0 + i * lh); });
  return size;
}
export const ease = p => p * p * (3 - 2 * p);
export const backOut = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
export const clamp01 = x => Math.max(0, Math.min(1, x));

/* ---------------- yashil fonni olib tashlash (siluetlar uchun) ---------------- */
const KEYED = new WeakMap();
export function keyGreen(im) {
  if (!im) return null; if (KEYED.has(im)) return KEYED.get(im);
  const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, w, h), p = d.data; let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], gg = p[i + 1], b = p[i + 2], green = gg - Math.max(r, b);
    if (green > 40 && gg > 90) p[i + 3] = 0; else if (green > 14) { p[i + 3] = Math.max(0, 255 - green * 6); p[i + 1] = Math.max(r, b); }
    if (p[i + 3] > 30) { const k = i / 4, x = k % w, y = (k / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  g.putImageData(d, 0, 0);
  let out = c;
  if (x1 > x0 && y1 > y0) { out = document.createElement("canvas"); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1; out.getContext("2d").drawImage(c, -x0, -y0); }
  KEYED.set(im, out); return out;
}

/* ---------------- kadrlararo o'tishlar ---------------- */
export const TRANSITIONS = [["none", "Yo'q"], ["smooth", "Silliq"], ["black", "Qorayish"], ["flash", "Oq chaqnash"], ["zoom", "Kattalashish"], ["slide", "Surilish"], ["fromLeft", "Chapdan"], ["fromTop", "Tepadan"], ["fromBottom", "Pastdan"],
  ["circle", "Doira ochilishi"], ["diag", "Qiyshiq parda"], ["blinds", "Jalyuzi"], ["doors", "Eshik"], ["zoomBlur", "Zoom portlash"], ["spin", "Aylanish"], ["push", "Yuqoriga itarish"], ["glitch", "Glitch"], ["heart", "Yurak"]];
export const CINEMA = ["circle", "diag", "blinds", "doors", "zoomBlur", "spin", "push", "glitch", "zoom", "slide"];
export function drawTransition(g, W, H, A, B, kind, p) {
  const e = ease(clamp01(p));
  g.save();
  switch (kind) {
    case "none": g.drawImage(B, 0, 0); break;
    case "black": g.fillStyle = "#000"; g.fillRect(0, 0, W, H); g.globalAlpha = p < .5 ? 1 - p * 2 : (p - .5) * 2; g.drawImage(p < .5 ? A : B, 0, 0); break;
    case "flash": g.drawImage(p < .5 ? A : B, 0, 0); g.globalAlpha = 1 - Math.abs(p - .5) * 2; g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); break;
    case "zoom": { g.drawImage(A, 0, 0); const z = 1.18 - .18 * e; g.globalAlpha = e; g.drawImage(B, W * (1 - z) / 2, H * (1 - z) / 2, W * z, H * z); break; }
    case "slide": g.drawImage(A, -W * e, 0); g.drawImage(B, W - W * e, 0); break;
    case "fromLeft": g.drawImage(A, 0, 0); g.drawImage(B, -W + W * e, 0); break;
    case "fromTop": g.drawImage(A, 0, 0); g.drawImage(B, 0, -H + H * e); break;
    case "fromBottom": g.drawImage(A, 0, 0); g.drawImage(B, 0, H - H * e); break;
    case "push": g.drawImage(A, 0, -H * e); g.drawImage(B, 0, H - H * e); break;
    case "circle": g.drawImage(A, 0, 0); g.beginPath(); g.arc(W / 2, H / 2, Math.hypot(W, H) / 2 * e, 0, Math.PI * 2); g.clip(); g.drawImage(B, 0, 0); break;
    case "diag": { g.drawImage(A, 0, 0); const x = (W + H) * e; g.beginPath(); g.moveTo(0, 0); g.lineTo(x, 0); g.lineTo(x - H, H); g.lineTo(0, H); g.closePath(); g.clip(); g.drawImage(B, 0, 0); break; }
    case "blinds": { g.drawImage(A, 0, 0); const n = 8, bh = H / n; g.beginPath(); for (let i = 0; i < n; i++) g.rect(0, i * bh, W, bh * e); g.clip(); g.drawImage(B, 0, 0); break; }
    case "doors": { g.drawImage(B, 0, 0); const o = W / 2 * e; g.save(); g.beginPath(); g.rect(0, 0, W / 2 - o, H); g.clip(); g.drawImage(A, -o, 0); g.restore(); g.beginPath(); g.rect(W / 2 + o, 0, W / 2, H); g.clip(); g.drawImage(A, o, 0); break; }
    case "zoomBlur": { const z = 1 + e * .6; g.globalAlpha = 1 - e; g.filter = `blur(${Math.round(e * 14)}px)`; g.drawImage(A, W * (1 - z) / 2, H * (1 - z) / 2, W * z, H * z); g.filter = "none"; g.globalAlpha = e; const z2 = 1.25 - .25 * e; g.drawImage(B, W * (1 - z2) / 2, H * (1 - z2) / 2, W * z2, H * z2); break; }
    case "spin": { g.fillStyle = "#000"; g.fillRect(0, 0, W, H); const half = p < .5, q = ease(half ? p * 2 : (p - .5) * 2), sc = half ? 1 - .8 * q : .2 + .8 * q, rot = (half ? q : q - 1) * Math.PI * .5; g.translate(W / 2, H / 2); g.rotate(rot); g.scale(sc, sc); g.drawImage(half ? A : B, -W / 2, -H / 2); break; }
    case "glitch": { g.drawImage(p < .5 ? A : B, 0, 0); const k = 1 - Math.abs(p - .5) * 2; for (let i = 0; i < 9; i++) { const y = ((Math.sin(i * 91.7 + p * 40) + 1) / 2) * H, h = H * .04, dx = Math.sin(i * 13 + p * 70) * W * .06 * k; g.drawImage(p < .5 ? A : B, 0, y, W, h, dx, y, W, h); } g.globalAlpha = .25 * k; g.fillStyle = "#7c5cff"; g.fillRect(0, 0, W, H); break; }
    case "heart": { g.drawImage(A, 0, 0); const s = Math.max(W, H) * 1.6 * e; g.translate(W / 2, H / 2 + s * .1); g.beginPath(); g.moveTo(0, s * .3); g.bezierCurveTo(-s * .6, -s * .1, -s * .3, -s * .55, 0, -s * .25); g.bezierCurveTo(s * .3, -s * .55, s * .6, -s * .1, 0, s * .3); g.closePath(); g.setTransform(1, 0, 0, 1, 0, 0); g.clip(); g.drawImage(B, 0, 0); break; }
    default: g.drawImage(A, 0, 0); g.globalAlpha = e; g.drawImage(B, 0, 0);
  }
  g.restore();
}

/* ---------------- stikerlar (o'zimiz chizamiz) ---------------- */
// matnli stikerlar: wow, bubble, banner, tag
export const STICKERS = [["arrow", "Strelka"], ["circle", "Belgilash doirasi"], ["wow", "Portlash (matn)"], ["bubble", "Gap bulutchasi (matn)"], ["banner", "Lenta (matn)"], ["tag", "Yorliq (matn)"],
  ["question", "Savol belgisi"], ["exclaim", "Diqqat"], ["check", "To'g'ri"], ["cross", "Noto'g'ri"], ["star", "Yulduz"], ["heart", "Yurak"], ["crown", "Toj"], ["bolt", "Chaqmoq"], ["fire", "Olov"], ["coin", "Pul"], ["pin", "Joy belgisi"], ["clock", "Soat"], ["like", "Layk"], ["bell", "Qo'ng'iroqcha"], ["sub", "Obuna tugmasi"]];
export const TEXT_STICKERS = new Set(["wow", "bubble", "banner", "tag", "sub"]);
const GOLD = "#f5c568", RED = "#e3242b", VIO = "#7c5cff";
function star(g, n, R, r) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rad = i % 2 ? r : R; g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); } g.closePath(); }
function thumb(g, s) { g.beginPath(); g.moveTo(-.38 * s, -.05 * s); g.lineTo(-.2 * s, -.05 * s); g.lineTo(-.2 * s, .38 * s); g.lineTo(-.38 * s, .38 * s); g.closePath(); g.moveTo(-.12 * s, -.05 * s); g.lineTo(.02 * s, -.38 * s); g.quadraticCurveTo(.16 * s, -.42 * s, .14 * s, -.24 * s); g.lineTo(.1 * s, -.08 * s); g.lineTo(.34 * s, -.08 * s); g.quadraticCurveTo(.44 * s, -.04 * s, .38 * s, .08 * s); g.lineTo(.3 * s, .34 * s); g.quadraticCurveTo(.26 * s, .4 * s, .18 * s, .4 * s); g.lineTo(-.12 * s, .4 * s); g.closePath(); }
function bell(g, s) { g.beginPath(); g.moveTo(-.34 * s, .22 * s); g.quadraticCurveTo(-.26 * s, .12 * s, -.26 * s, -.04 * s); g.quadraticCurveTo(-.24 * s, -.34 * s, 0, -.36 * s); g.quadraticCurveTo(.24 * s, -.34 * s, .26 * s, -.04 * s); g.quadraticCurveTo(.26 * s, .12 * s, .34 * s, .22 * s); g.closePath(); g.moveTo(.08 * s, .28 * s); g.arc(0, .28 * s, .08 * s, 0, Math.PI); }
function outlineText(g, t, x, y, size, fill, stroke = "#1a1030", w = .16) { g.font = `900 ${size}px ${FONT_STACK("Montserrat")}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = size * w; g.strokeStyle = stroke; g.strokeText(t, x, y); g.fillStyle = fill; g.fillText(t, x, y); }
// (0,0) markazda, s — taxminiy o'lcham (px), d — chiqqandan beri soniya
export function drawSticker(g, id, s, d = 1, text = "") {
  g.save(); g.lineJoin = "round"; g.lineCap = "round";
  const sh = () => { g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = s * .06; g.shadowOffsetY = s * .02; };
  switch (id) {
    case "arrow": { const p = clamp01(d / .5); g.strokeStyle = RED; g.lineWidth = s * .09; sh(); g.beginPath(); g.moveTo(-s * .42, s * .3); g.quadraticCurveTo(-s * .3, -s * .25, s * .3 * p, -s * .22 * p); g.stroke();
      if (p > .9) { g.fillStyle = RED; g.translate(s * .3, -s * .22); g.rotate(-.25); g.beginPath(); g.moveTo(s * .14, 0); g.lineTo(-s * .08, -s * .12); g.lineTo(-s * .08, s * .12); g.closePath(); g.fill(); } break; }
    case "circle": { const p = clamp01(d / .6); g.strokeStyle = RED; g.lineWidth = s * .06; sh(); g.beginPath(); g.ellipse(0, 0, s * .5, s * .36, -.08, -Math.PI * .6, -Math.PI * .6 + Math.PI * 2.1 * p); g.stroke(); break; }
    case "wow": { const r = s * .5, w = 1 + Math.sin(d * 6) * .03; g.scale(w, w); sh(); star(g, 12, r, r * .72); g.fillStyle = "#ffd23f"; g.fill(); g.shadowColor = "transparent"; g.lineWidth = s * .03; g.strokeStyle = "#1a1030"; g.stroke(); star(g, 12, r * .78, r * .56); g.fillStyle = RED; g.fill(); outlineText(g, (text || "WOW!").slice(0, 10), 0, 0, s * (text && text.length > 5 ? .16 : .22), "#fff"); break; }
    case "bubble": { const w = s * 1.2, h = s * .55; sh(); rr(g, -w / 2, -h / 2, w, h, h * .35); g.fillStyle = "#fff"; g.fill(); g.beginPath(); g.moveTo(-w * .2, h / 2 - 2); g.lineTo(-w * .32, h / 2 + s * .18); g.lineTo(-w * .05, h / 2 - 2); g.fill(); g.shadowColor = "transparent";
      g.font = `900 ${s * .13}px ${FONT_STACK("Montserrat")}`; g.fillStyle = "#1a1030"; g.textAlign = "center"; g.textBaseline = "middle"; const L = wrapLines(g, text || "Izohda yozing!", w * .86, 2); L.forEach((t, i) => g.fillText(t, 0, (i - (L.length - 1) / 2) * s * .16)); break; }
    case "banner": { const w = s * 1.3, h = s * .3; sh(); g.fillStyle = "#b8871f"; g.beginPath(); g.moveTo(-w / 2 - s * .12, -h * .2); g.lineTo(-w / 2, -h * .2); g.lineTo(-w / 2, h * .7); g.lineTo(-w / 2 - s * .12, h * .7); g.lineTo(-w / 2 - s * .06, h * .25); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(w / 2 + s * .12, -h * .2); g.lineTo(w / 2, -h * .2); g.lineTo(w / 2, h * .7); g.lineTo(w / 2 + s * .12, h * .7); g.lineTo(w / 2 + s * .06, h * .25); g.closePath(); g.fill();
      const gr = g.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, "#ffe39a"); gr.addColorStop(1, "#e9ad3d"); g.fillStyle = gr; g.fillRect(-w / 2, -h / 2, w, h); g.shadowColor = "transparent";
      g.font = `900 ${s * .14}px ${FONT_STACK("Montserrat")}`; g.fillStyle = "#1a1030"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText((text || "ENG ZO'R").slice(0, 22), 0, s * .01); break; }
    case "tag": { g.font = `900 ${s * .16}px ${FONT_STACK("Montserrat")}`; const t = (text || "YANGI").slice(0, 22), w = g.measureText(t).width + s * .3, h = s * .28; sh(); rr(g, -w / 2, -h / 2, w, h, h / 2); g.fillStyle = VIO; g.fill(); g.shadowColor = "transparent"; g.lineWidth = s * .02; g.strokeStyle = "#fff"; g.stroke(); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, 0, s * .01); break; }
    case "question": { const k = 1 + Math.sin(d * 4) * .04; g.scale(k, k); sh(); g.beginPath(); g.arc(0, 0, s * .42, 0, Math.PI * 2); g.fillStyle = VIO; g.fill(); g.shadowColor = "transparent"; g.lineWidth = s * .04; g.strokeStyle = "#fff"; g.stroke(); outlineText(g, "?", 0, s * .03, s * .55, "#ffd23f", "#1a1030", .1); break; }
    case "exclaim": { g.rotate(Math.sin(d * 9) * .05); sh(); g.beginPath(); g.moveTo(0, -s * .45); g.lineTo(s * .48, s * .38); g.lineTo(-s * .48, s * .38); g.closePath(); g.fillStyle = "#ffd23f"; g.fill(); g.shadowColor = "transparent"; g.lineWidth = s * .04; g.strokeStyle = "#1a1030"; g.stroke(); outlineText(g, "!", 0, s * .08, s * .45, "#1a1030", "#ffd23f", .02); break; }
    case "check": case "cross": { sh(); g.beginPath(); g.arc(0, 0, s * .42, 0, Math.PI * 2); g.fillStyle = id === "check" ? "#22c55e" : RED; g.fill(); g.shadowColor = "transparent"; g.strokeStyle = "#fff"; g.lineWidth = s * .1; g.beginPath();
      if (id === "check") { g.moveTo(-s * .2, 0); g.lineTo(-s * .05, s * .16); g.lineTo(s * .22, -s * .14); } else { g.moveTo(-s * .17, -s * .17); g.lineTo(s * .17, s * .17); g.moveTo(s * .17, -s * .17); g.lineTo(-s * .17, s * .17); } g.stroke(); break; }
    case "star": { g.rotate(d * .6); sh(); star(g, 5, s * .46, s * .2); const gr = g.createLinearGradient(0, -s * .46, 0, s * .46); gr.addColorStop(0, "#ffe39a"); gr.addColorStop(1, "#e9ad3d"); g.fillStyle = gr; g.fill(); g.shadowColor = "transparent"; g.lineWidth = s * .03; g.strokeStyle = "#a8741a"; g.stroke(); break; }
    case "heart": { const k = 1 + Math.max(0, Math.sin(d * 7)) * .08; g.scale(k, k); sh(); g.beginPath(); g.moveTo(0, s * .38); g.bezierCurveTo(-s * .62, -s * .02, -s * .3, -s * .5, 0, -s * .2); g.bezierCurveTo(s * .3, -s * .5, s * .62, -s * .02, 0, s * .38); g.fillStyle = RED; g.fill(); break; }
    case "crown": { sh(); g.beginPath(); g.moveTo(-s * .44, s * .26); g.lineTo(-s * .48, -s * .2); g.lineTo(-s * .2, s * .02); g.lineTo(0, -s * .34); g.lineTo(s * .2, s * .02); g.lineTo(s * .48, -s * .2); g.lineTo(s * .44, s * .26); g.closePath(); const gr = g.createLinearGradient(0, -s * .34, 0, s * .26); gr.addColorStop(0, "#ffe39a"); gr.addColorStop(1, "#e9ad3d"); g.fillStyle = gr; g.fill(); g.shadowColor = "transparent"; g.lineWidth = s * .03; g.strokeStyle = "#a8741a"; g.stroke(); [[-.48, -.2], [0, -.34], [.48, -.2]].forEach(([x, y]) => { g.beginPath(); g.arc(x * s, y * s, s * .05, 0, Math.PI * 2); g.fillStyle = RED; g.fill(); }); break; }
    case "bolt": { g.globalAlpha = .75 + Math.abs(Math.sin(d * 10)) * .25; sh(); g.beginPath(); g.moveTo(s * .1, -s * .48); g.lineTo(-s * .26, s * .06); g.lineTo(-s * .02, s * .06); g.lineTo(-s * .1, s * .48); g.lineTo(s * .28, -s * .08); g.lineTo(s * .04, -s * .08); g.closePath(); g.fillStyle = "#ffd23f"; g.fill(); g.shadowColor = "transparent"; g.lineWidth = s * .03; g.strokeStyle = "#1a1030"; g.stroke(); break; }
    case "fire": { const f = Math.sin(d * 12) * .03; sh(); g.beginPath(); g.moveTo(0, s * .45); g.bezierCurveTo(-s * (.42 + f), s * .4, -s * .38, -s * .05, -s * .05, -s * .48); g.bezierCurveTo(-s * .02, -s * .15, s * .2, -s * .2, s * .14, -s * .38); g.bezierCurveTo(s * (.45 + f), -s * .05, s * .42, s * .4, 0, s * .45); const gr = g.createLinearGradient(0, -s * .48, 0, s * .45); gr.addColorStop(0, "#ffd23f"); gr.addColorStop(.6, "#ff7a1a"); gr.addColorStop(1, RED); g.fillStyle = gr; g.fill(); g.shadowColor = "transparent"; g.beginPath(); g.ellipse(0, s * .22, s * .14, s * .2, 0, 0, Math.PI * 2); g.fillStyle = "#ffe39a"; g.fill(); break; }
    case "coin": { const k = Math.abs(Math.cos(d * 3)) * .7 + .3; g.scale(k, 1); sh(); g.beginPath(); g.arc(0, 0, s * .42, 0, Math.PI * 2); const gr = g.createLinearGradient(0, -s * .42, 0, s * .42); gr.addColorStop(0, "#ffe39a"); gr.addColorStop(1, "#d9961f"); g.fillStyle = gr; g.fill(); g.shadowColor = "transparent"; g.lineWidth = s * .04; g.strokeStyle = "#a8741a"; g.stroke(); outlineText(g, "$", 0, s * .02, s * .5, "#fff6d6", "#a8741a", .08); break; }
    case "pin": { const b = Math.abs(Math.sin(d * 4)) * s * .06; g.translate(0, -b); sh(); g.beginPath(); g.moveTo(0, s * .48); g.bezierCurveTo(-s * .5, -s * .02, -s * .32, -s * .48, 0, -s * .48); g.bezierCurveTo(s * .32, -s * .48, s * .5, -s * .02, 0, s * .48); g.fillStyle = RED; g.fill(); g.shadowColor = "transparent"; g.beginPath(); g.arc(0, -s * .16, s * .13, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill(); break; }
    case "clock": { sh(); g.beginPath(); g.arc(0, 0, s * .42, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill(); g.shadowColor = "transparent"; g.lineWidth = s * .06; g.strokeStyle = VIO; g.stroke(); g.strokeStyle = "#1a1030"; g.lineWidth = s * .05;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(d * 4 - Math.PI / 2) * s * .28, Math.sin(d * 4 - Math.PI / 2) * s * .28); g.moveTo(0, 0); g.lineTo(Math.cos(d * .35 - Math.PI / 2) * s * .18, Math.sin(d * .35 - Math.PI / 2) * s * .18); g.stroke(); break; }
    case "like": { sh(); g.beginPath(); g.arc(0, 0, s * .42, 0, Math.PI * 2); g.fillStyle = "#2f80ff"; g.fill(); g.shadowColor = "transparent"; g.fillStyle = "#fff"; thumb(g, s * .78); g.fill(); break; }
    case "bell": { const r = Math.sin(d * 14) * Math.max(0, 1 - (d % 2) / 1) * .35; sh(); g.beginPath(); g.arc(0, 0, s * .42, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill(); g.shadowColor = "transparent"; g.rotate(r); g.fillStyle = "#1a1030"; bell(g, s * .8); g.fill(); break; }
    case "sub": drawSubscribe(g, 0, 0, s * 1.6, d, text || "OBUNA BO'LING"); break;
  }
  g.restore();
}

/* ---------------- obuna tugmasi: chiqadi → kursor bosadi → "obuna bo'lindi" + layk + qo'ng'iroqcha ---------------- */
const doneText = text => /^OBUNA BO.LING$/i.test(text) ? "✓ OBUNA BO'LINDI" : /^SUBSCRIBE$/i.test(text) ? "✓ SUBSCRIBED" : "✓ " + text;
export function drawSubscribe(g, cx, cy, w, d, text = "OBUNA BO'LING") {
  const h = w * .22, r = h / 2, clicked = d > 1.35, x = cx - w / 2, y = cy - h / 2, lr = h * .42;
  g.save(); g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = h * .35; g.shadowOffsetY = h * .08;
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = clicked ? "#3d3d3d" : RED; g.fill(); g.restore();
  const badge = (px, bg, fg, pr, rot, draw) => { if (pr <= 0) return; g.save(); g.translate(px, cy); g.scale(backOut(pr), backOut(pr)); g.beginPath(); g.arc(0, 0, lr, 0, Math.PI * 2); g.fillStyle = bg; g.fill(); g.rotate(rot || 0); g.fillStyle = fg; draw(); g.fill(); g.restore(); };
  badge(x - h * .62, d > 1.0 ? "#2f80ff" : "#ffffff", d > 1.0 ? "#ffffff" : "#2f80ff", clamp01((d - .2) / .35), 0, () => thumb(g, lr * 1.7));
  const ring = clicked ? Math.sin((d - 1.35) * 30) * Math.max(0, 1 - (d - 1.35) / .9) * .5 : 0;
  badge(x + w + h * .62, "#ffffff", "#1a1030", clamp01((d - .35) / .35), ring, () => bell(g, lr * 1.7));
  g.save(); g.fillStyle = "#fff"; g.font = `900 ${h * .42}px ${FONT_STACK("Montserrat")}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(clicked ? doneText(text) : text, cx, cy + h * .02); g.restore();
  if (d > .55 && d < 2.6) {
    const mp = Math.min(1, (d - .55) / .7), e = 1 - Math.pow(1 - mp, 3), sx = cx + w * .7, sy = cy + h * 2.2, tx = cx + w * .12, ty = cy + h * .1, kx = sx + (tx - sx) * e, ky = sy + (ty - sy) * e, press = d > 1.2 && d < 1.45 ? .85 : 1;
    if (d > 1.25 && d < 1.7) { g.save(); g.globalAlpha = 1 - (d - 1.25) / .45; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(kx, ky, h * (.2 + (d - 1.25) * 1.4), 0, Math.PI * 2); g.stroke(); g.restore(); }
    g.save(); g.translate(kx, ky); g.scale(press * h / 60, press * h / 60);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 34); g.lineTo(9, 26); g.lineTo(16, 40); g.lineTo(22, 37); g.lineTo(15, 23); g.lineTo(26, 23); g.closePath();
    g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 2.5; g.fill(); g.stroke(); g.restore();
  }
}
// stiker kirish/chiqish animatsiyasi
export const STK_ANIM = [["pop", "Sakrab chiqish"], ["bounce", "Sakrash"], ["float", "Suzish"], ["shake", "Titrash"], ["spin", "Aylanib chiqish"], ["slide", "Yondan kirish"]];
export function stickerXf(g, anim, cx, cy, d, left, W) {
  const a = anim || "pop", inP = clamp01(d / .45), sc = a === "slide" ? 1 : backOut(inP), out = clamp01(left / .25);
  let dx = 0, dy = 0, rot = 0;
  if (a === "bounce") dy = -Math.abs(Math.sin(d * 4.2)) * 18;
  if (a === "float") { dy = Math.sin(d * 2.2) * 9; rot = Math.sin(d * 1.6) * .04; }
  if (a === "shake") rot = Math.sin(d * 28) * .06 * Math.max(.3, 1 - (d % 2) / 2);
  if (a === "spin") rot = (1 - inP) * -Math.PI * 1.5;
  if (a === "slide") dx = (1 - backOut(inP)) * (cx < W / 2 ? -W * .3 : W * .3);
  g.translate(cx + dx, cy + dy); g.rotate(rot); g.scale(Math.max(.01, sc), Math.max(.01, sc)); g.globalAlpha = Math.min(1, inP * 3) * out;
}
