// AI Animatsiya — xavfsiz qafas (Web Worker). Tashqi AI yozgan sahna kodi shu yerda ishlaydi:
// DOM yo'q, dastur ko'prigi (turon) yo'q, API kalitlar yo'q, internet yo'q (CSP connect-src 'none' + quyidagi o'chirishlar).
// Kod faqat OffscreenCanvas'ga chizadi va tayyor kadrni (ImageBitmap) qaytaradi.
"use strict";
try { importScripts("kit-pro.js"); } catch (er) { self.addPro = null; }
try { importScripts("kit-motion.js"); } catch (er) { self.addMotion = null; }   // uslub va harakat qatlami   // Pro qatlam (o'z faylimiz) — AI kodidan OLDIN, keyin importScripts o'chiriladi
try { importScripts("kit-road3d.js"); } catch { self.turonRoadFrame = null; }
importScripts("kit-studio.js");
for (const k of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts", "indexedDB", "caches", "BroadcastChannel", "Worker", "SharedWorker", "WebTransport"]) { try { self[k] = undefined; } catch {} }

/* ---------------- uslublar (ranglar) ---------------- */
const STYLES = {
  dusk: { name: "Kechki shafaq", sky: ["#1b1030", "#5a2a4a", "#e0784a"], ground: "#120a18", rim: "#ffb36b", accent: "#ff7a45", ink: "#0a0610", text: "#fff3e6", glow: "#ffcf8a" },
  midnight: { name: "Tungi ko'k", sky: ["#030616", "#0b1d44", "#1d4a7a"], ground: "#04070f", rim: "#7fd4ff", accent: "#38b6ff", ink: "#02040a", text: "#e8f6ff", glow: "#9be3ff" },
  golden: { name: "Oltin soat", sky: ["#3a2410", "#a8642a", "#f6c066"], ground: "#24160a", rim: "#ffe0a0", accent: "#ffb020", ink: "#140c04", text: "#fff8e8", glow: "#ffe6a8" },
  neon: { name: "Neon tun", sky: ["#07010f", "#1c0733", "#3a0a52"], ground: "#05010a", rim: "#ff3df2", accent: "#00f0ff", ink: "#030008", text: "#ffffff", glow: "#ff6bf7" },
  story: { name: "Ertak", sky: ["#bfe3ff", "#e8f4ff", "#fff3dc"], ground: "#9bc48a", rim: "#ffffff", accent: "#ff7b54", ink: "#2b2340", text: "#2b2340", glow: "#ffffff" },
  blueprint: { name: "Chizma", sky: ["#0b2a5a", "#0f3a78", "#134a92"], ground: "#0a2450", rim: "#bfe4ff", accent: "#ffd23f", ink: "#e9f4ff", text: "#ffffff", glow: "#bfe4ff" }
};

/* ---------------- kit (AI kodi shuni ishlatadi) ---------------- */
function makeKit(ctx, W, H, t, d, styleId, seed0) {
  const P = typeof styleId === "object" && styleId ? palOf(styleId) : STYLES[styleId] || STYLES.dusk, U = Math.min(W, H) / 1080;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, p) => a + (b - a) * p;
  const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); }, easeOut = x => 1 - Math.pow(1 - clamp(x), 3), easeIn = x => Math.pow(clamp(x), 3);
  const back = x => { x = clamp(x); const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const rand = (s = 1) => { let v = Math.sin((s + seed0) * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const seg = (a, b) => clamp((t - a) / Math.max(.001, b - a));            // vaqt oralig'idagi ulush 0..1
  const K = { W, H, U, t, d, p: clamp(t / Math.max(.01, d)), pal: P, palette: P, clamp, lerp, ease, easeOut, easeIn, back, rand, seg,
    wave: (f = 1, a = 1) => Math.sin(t * f * Math.PI * 2) * a };
  K.sky = (c = ctx) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, P.sky[0]); g.addColorStop(.6, P.sky[1]); g.addColorStop(1, P.sky[2]); c.fillStyle = g; c.fillRect(0, 0, W, H); };
  K.ground = (y = H * .82, c = ctx) => { c.fillStyle = P.ground; c.fillRect(0, y, W, H - y); const g = c.createLinearGradient(0, y - 6 * U, 0, y + 30 * U); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(.2, P.rim + "55"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, y - 6 * U, W, 36 * U); };
  K.vignette = (a = .55, c = ctx) => { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${a})`); c.fillStyle = g; c.fillRect(0, 0, W, H); };
  K.glow = (x, y, r, color = P.glow, a = .55, c = ctx) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, "rgba(0,0,0,0)"); c.save(); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); };
  K.sun = (x, y, r, c = ctx) => { K.glow(x, y, r * 3, P.glow, .5, c); c.fillStyle = P.glow; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  K.stars = (n = 120, c = ctx) => { c.save(); for (let i = 0; i < n; i++) { const a = .3 + .7 * Math.abs(Math.sin(t * (1 + rand(i) * 2) + i)); c.globalAlpha = a * .8; c.fillStyle = "#fff"; const s = (rand(i + 7) * 2 + .5) * U; c.fillRect(rand(i + 1) * W, rand(i + 2) * H * .7, s, s); } c.restore(); };
  K.particles = (n = 40, color = P.glow, c = ctx) => { c.save(); for (let i = 0; i < n; i++) { const sp = .02 + rand(i) * .05, x = ((rand(i + 3) + t * sp * (rand(i + 9) - .5)) % 1 + 1) % 1 * W, y = ((rand(i + 5) - t * sp) % 1 + 1) % 1 * H; c.globalAlpha = .25 + .5 * rand(i + 11); c.fillStyle = color; c.beginPath(); c.arc(x, y, (1 + rand(i + 13) * 2.5) * U, 0, 7); c.fill(); } c.restore(); };
  K.text = (s, x, y, size = 64, o = {}, c = ctx) => { c.save(); c.font = `${o.weight || 900} ${size * U}px ${o.font || "Montserrat"}, "Segoe UI", sans-serif`; c.textAlign = o.align || "center"; c.textBaseline = o.base || "middle"; c.globalAlpha = o.alpha ?? 1;
    if (o.glow !== false) { c.shadowColor = o.glowColor || P.glow; c.shadowBlur = (o.blur ?? 18) * U; }
    if (o.stroke) { c.lineJoin = "round"; c.lineWidth = size * U * .12; c.strokeStyle = o.stroke; c.strokeText(String(s), x, y); }
    c.fillStyle = o.color || P.text; c.fillText(String(s), x, y); c.restore(); };
  K.counter = (from, to, x, y, size = 120, o = {}, c = ctx) => { const p = o.p ?? easeOut(seg(o.start ?? 0, o.end ?? Math.min(d, 2))); const v = lerp(from, to, p); K.text((o.prefix || "") + (o.decimals ? v.toFixed(o.decimals) : Math.round(v).toLocaleString("en-US")) + (o.suffix || ""), x, y, size, o, c); };
  K.bars = (vals, x, y, w, h, o = {}, c = ctx) => { const mx = Math.max(...vals, 1), n = vals.length, gap = w / n * .25, bw = w / n - gap, p = o.p ?? easeOut(seg(0, 1.2));
    vals.forEach((v, i) => { const bh = h * v / mx * clamp(p * 1.3 - i * .08); c.fillStyle = (o.colors || [])[i] || (i === (o.hi ?? -1) ? P.accent : P.rim); c.fillRect(x + i * (bw + gap), y + h - bh, bw, bh);
      if (o.labels) K.text(o.labels[i], x + i * (bw + gap) + bw / 2, y + h + 28 * U, 26, { glow: false }, c); }); };
  K.arrow = (x1, y1, x2, y2, p = 1, color = P.accent, c = ctx) => { const x = lerp(x1, x2, p), y = lerp(y1, y2, p), a = Math.atan2(y2 - y1, x2 - x1); c.save(); c.strokeStyle = c.fillStyle = color; c.lineWidth = 8 * U; c.lineCap = "round"; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x, y); c.stroke();
    c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.lineTo(-26 * U, -14 * U); c.lineTo(-26 * U, 14 * U); c.closePath(); c.fill(); c.restore(); };
  K.box = (x, y, w, h, o = {}, c = ctx) => { c.save(); c.beginPath(); c.roundRect(x, y, w, h, (o.r ?? 18) * U); c.fillStyle = o.fill || "rgba(0,0,0,.45)"; c.fill(); if (o.line !== false) { c.lineWidth = 3 * U; c.strokeStyle = o.line || P.rim; c.stroke(); } c.restore(); };
  K.shake = (amt = 6, c = ctx) => c.translate((rand(Math.floor(t * 30)) - .5) * amt * U * 2, (rand(Math.floor(t * 30) + 99) - .5) * amt * U * 2);
  K.zoom = (z = 1, cx = W / 2, cy = H / 2, c = ctx) => { c.translate(cx, cy); c.scale(z, z); c.translate(-cx, -cy); };
  // binolar, daraxtlar, tog'lar — orqa fon qatlamlari (parallaks: k — uzoqlik 0..1)
  K.city = (y = H * .82, k = .5, c = ctx) => { c.save(); c.fillStyle = mixA(P.ink, .55 + k * .4); let x = -((t * 20 * k) % 120) * U; let i = 0; while (x < W) { const bw = (60 + rand(i) * 90) * U, bh = (80 + rand(i + 5) * 260) * U * (1.2 - k * .5); c.fillRect(x, y - bh, bw, bh);
      c.fillStyle = P.glow + "66"; for (let wy = y - bh + 14 * U; wy < y - 12 * U; wy += 26 * U) for (let wx = x + 10 * U; wx < x + bw - 12 * U; wx += 22 * U) if (rand(wx * .01 + wy) > .55) c.fillRect(wx, wy, 8 * U, 12 * U);
      c.fillStyle = mixA(P.ink, .55 + k * .4); x += bw + 8 * U; i++; } c.restore(); };
  K.hills = (y = H * .8, k = .5, color, c = ctx) => { c.save(); c.fillStyle = color || mixA(P.ink, .5 + k * .45); c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 20 * U) c.lineTo(x, y - (Math.sin(x / W * 5 + k * 3 + t * .05) * .5 + .5) * H * .12 * (1.4 - k)); c.lineTo(W, H); c.closePath(); c.fill(); c.restore(); };
  K.tree = (x, y, h, c = ctx) => { c.save(); c.fillStyle = P.ink; c.fillRect(x - h * .04, y - h * .45, h * .08, h * .45); c.beginPath(); c.arc(x, y - h * .62, h * .3, 0, 7); c.arc(x - h * .18, y - h * .5, h * .2, 0, 7); c.arc(x + h * .18, y - h * .5, h * .2, 0, 7); c.fill(); c.restore(); };
  // stick odam: qora, chetida yorug'lik (rim light). pose: "stand" | "walk" | "run" | "point" | "think" | "cheer" | "sit" | "shock" | "fall" yoki { arms:[l,r], legs:[l,r], lean }
  K.stick = (x, y, h = 300, pose = "stand", o = {}, c = ctx) => {
    const s = h / 300 * U, ph = (o.phase ?? t) * (pose === "run" ? 9 : 5.5), sw = Math.sin(ph);
    const POSES = { stand: { a: [.15, -.15], l: [.08, -.08], lean: 0 }, walk: { a: [sw * .6, -sw * .6], l: [-sw * .5, sw * .5], lean: .05 }, run: { a: [sw * 1.1, -sw * 1.1], l: [-sw * .9, sw * .9], lean: .25 },
      point: { a: [-.2, 1.5], l: [.1, -.1], lean: 0 }, think: { a: [.3, -2.5], l: [.06, -.06], lean: -.04 }, cheer: { a: [2.6 + sw * .2, -2.6 - sw * .2], l: [.2, -.2], lean: 0 },
      sit: { a: [.5, -.5], l: [1.4, 1.2], lean: -.1 }, shock: { a: [2.2, -2.2], l: [.35, -.35], lean: -.15 }, fall: { a: [2.8, -1], l: [.9, -1.2], lean: 1.2 } };
    const q = typeof pose === "object" ? { a: pose.arms || [0, 0], l: pose.legs || [0, 0], lean: pose.lean || 0 } : POSES[pose] || POSES.stand, dir = o.dir || 1, bob = pose === "walk" || pose === "run" ? Math.abs(sw) * 6 * s : 0;
    c.save(); c.translate(x, y - bob); c.scale(dir, 1); c.rotate(q.lean);
    const limb = (x0, y0, ang, len) => { c.beginPath(); c.moveTo(x0, y0); const ex = x0 + Math.sin(ang) * len, ey = y0 + Math.cos(ang) * len; c.lineTo(ex, ey); c.stroke(); return [ex, ey]; };
    const draw = (col, w) => { c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w; c.lineCap = "round"; c.lineJoin = "round";
      limb(0, -130 * s, q.l[0], 130 * s); limb(0, -130 * s, q.l[1], 130 * s);            // oyoqlar
      c.beginPath(); c.moveTo(0, -130 * s); c.lineTo(0, -235 * s); c.stroke();              // tana
      limb(0, -225 * s, q.a[0], 95 * s); limb(0, -225 * s, q.a[1], 95 * s);                // qo'llar
      c.beginPath(); c.arc(0, -268 * s, 32 * s, 0, 7); c.fill(); };
    if (o.rim !== false) { c.save(); c.shadowColor = o.rimColor || P.rim; c.shadowBlur = 14 * s; draw(o.rimColor || P.rim, 22 * s); c.restore(); }
    draw(o.color || P.ink, 16 * s);
    if (o.mood) { c.fillStyle = P.rim; const m = o.mood; c.beginPath(); c.arc(-11 * s, -274 * s, 4 * s, 0, 7); c.arc(11 * s, -274 * s, 4 * s, 0, 7); c.fill(); c.strokeStyle = P.rim; c.lineWidth = 3 * s; c.beginPath();
      if (m === "happy") c.arc(0, -262 * s, 10 * s, .2, Math.PI - .2); else if (m === "sad") c.arc(0, -248 * s, 10 * s, Math.PI + .3, -.3); else { c.moveTo(-8 * s, -256 * s); c.lineTo(8 * s, -256 * s); } c.stroke(); }
    c.restore(); };
  // katta yuz (yaqin plan): mood "happy" | "sad" | "shock" | "angry" | "think"
  K.face = (x, y, r = 300, mood = "shock", c = ctx) => { const s = r / 300 * U, bl = (Math.floor(t * 1.3) % 4 === 0 && (t * 1.3 % 1) < .12) ? .15 : 1; c.save(); c.translate(x, y);
    c.shadowColor = P.rim; c.shadowBlur = 30 * s; c.fillStyle = P.ink; c.beginPath(); c.arc(0, 0, 300 * s, 0, 7); c.fill(); c.shadowBlur = 0;
    c.fillStyle = "#fff"; const ey = mood === "shock" ? 1.25 : 1; [-110, 110].forEach(ex => { c.beginPath(); c.ellipse(ex * s, -40 * s, 46 * s * ey, 56 * s * ey * bl, 0, 0, 7); c.fill(); });
    c.fillStyle = P.ink; [-110, 110].forEach(ex => { c.beginPath(); c.arc(ex * s + (mood === "think" ? 14 * s : 0), -36 * s, 20 * s * bl, 0, 7); c.fill(); });
    c.strokeStyle = "#fff"; c.lineWidth = 14 * s; c.lineCap = "round"; c.beginPath();
    if (mood === "happy") c.arc(0, 60 * s, 110 * s, .25, Math.PI - .25); else if (mood === "sad") c.arc(0, 190 * s, 110 * s, Math.PI + .35, -.35); else if (mood === "shock") { c.ellipse(0, 120 * s, 48 * s, 64 * s, 0, 0, 7); } else if (mood === "angry") { c.moveTo(-90 * s, 130 * s); c.lineTo(90 * s, 130 * s); c.moveTo(-170 * s, -130 * s); c.lineTo(-60 * s, -95 * s); c.moveTo(170 * s, -130 * s); c.lineTo(60 * s, -95 * s); } else { c.moveTo(-60 * s, 120 * s); c.lineTo(70 * s, 105 * s); }
    c.stroke(); c.restore(); };
  // "vaqt to'xtadi": rangni o'chirish va titrash
  K.freeze = (c = ctx) => { c.save(); c.globalCompositeOperation = "saturation"; c.fillStyle = "#000"; c.fillRect(0, 0, W, H); c.restore(); };
  K.title = (s, o = {}, c = ctx) => { const p = back(seg(o.start ?? 0, (o.start ?? 0) + .5)); c.save(); c.translate(W / 2, o.y ?? H * .2); c.scale(p, p); K.text(s, 0, 0, o.size ?? 86, { stroke: P.ink, ...o }, c); c.restore(); };
  // tayyor buyumlar: K.prop(name, x, y, size, {color, start, rot, alpha}) — pastki markazi (x,y), "start" soniyada sakrab chiqadi
  const PROPS = {
    house: (c, a) => { c.fillStyle = a; c.fillRect(-.4, -.55, .8, .55); c.beginPath(); c.moveTo(-.5, -.5); c.lineTo(0, -.95); c.lineTo(.5, -.5); c.closePath(); c.fill(); c.fillStyle = P.glow; c.fillRect(-.28, -.42, .18, .16); c.fillRect(.1, -.42, .18, .16); c.fillStyle = "rgba(0,0,0,.5)"; c.fillRect(-.08, -.3, .16, .3); },
    building: (c, a) => { c.fillStyle = a; c.fillRect(-.25, -1, .5, 1); c.fillStyle = P.glow; for (let y = -.92; y < -.08; y += .1) for (let x = -.18; x < .18; x += .12) if (rand(x * 9 + y * 31) > .3) c.fillRect(x, y, .06, .06); },
    car: (c, a) => { c.fillStyle = a; c.beginPath(); c.roundRect(-.5, -.32, 1, .2, .06); c.fill(); c.beginPath(); c.moveTo(-.28, -.32); c.lineTo(-.16, -.5); c.lineTo(.18, -.5); c.lineTo(.3, -.32); c.closePath(); c.fill(); c.fillStyle = P.glow; c.fillRect(-.12, -.46, .12, .12); c.fillRect(.04, -.46, .12, .12); c.fillStyle = "#111"; [-.3, .3].forEach(x => { c.beginPath(); c.arc(x, -.1, .1, 0, 7); c.fill(); }); },
    coin: (c) => { c.fillStyle = "#f5c542"; c.beginPath(); c.arc(0, -.5, .5, 0, 7); c.fill(); c.strokeStyle = "#b8860b"; c.lineWidth = .06; c.beginPath(); c.arc(0, -.5, .38, 0, 7); c.stroke(); c.fillStyle = "#b8860b"; c.font = "900 .5px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("$", 0, -.48); },
    money: (c) => { for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? "#2e8b57" : "#3cb371"; c.fillRect(-.5, -.14 - i * .12, 1, .12); } c.fillStyle = "#c8f7d0"; c.beginPath(); c.arc(0, -.44, .07, 0, 7); c.fill(); },
    book: (c, a) => { c.fillStyle = P.accent; c.fillRect(-.4, -.6, .8, .6); c.fillStyle = "#f4ead5"; c.fillRect(-.34, -.56, .68, .08); c.fillStyle = a; c.fillRect(-.42, -.62, .06, .64); },
    phone: (c, a) => { c.fillStyle = a; c.beginPath(); c.roundRect(-.25, -1, .5, 1, .07); c.fill(); c.fillStyle = P.glow; c.fillRect(-.21, -.92, .42, .8); },
    globe: (c) => { c.fillStyle = "#2a6fdb"; c.beginPath(); c.arc(0, -.5, .5, 0, 7); c.fill(); c.fillStyle = "#3fb950"; c.save(); c.beginPath(); c.arc(0, -.5, .5, 0, 7); c.clip(); const o = (t * .15) % 1; [[-.2, -.65, .22, .14], [.15, -.35, .18, .2], [-.05, -.28, .12, .08]].forEach(([x, y, w, h]) => { for (const k of [0, -1]) { c.beginPath(); c.ellipse(x + (o + k) * 1, y, w, h, 0, 0, 7); c.fill(); } }); c.restore(); },
    rocket: (c, a) => { c.fillStyle = "#e6e6e6"; c.beginPath(); c.moveTo(0, -1); c.quadraticCurveTo(.22, -.7, .16, -.2); c.lineTo(-.16, -.2); c.quadraticCurveTo(-.22, -.7, 0, -1); c.fill(); c.fillStyle = P.accent; c.beginPath(); c.moveTo(-.16, -.35); c.lineTo(-.3, -.12); c.lineTo(-.14, -.2); c.fill(); c.beginPath(); c.moveTo(.16, -.35); c.lineTo(.3, -.12); c.lineTo(.14, -.2); c.fill(); c.fillStyle = "#4aa3ff"; c.beginPath(); c.arc(0, -.62, .07, 0, 7); c.fill(); c.fillStyle = "#ff9b2f"; c.beginPath(); c.moveTo(-.1, -.2); c.lineTo(0, -.2 + .25 + Math.sin(t * 30) * .05); c.lineTo(.1, -.2); c.fill(); },
    heart: (c) => { c.fillStyle = "#ff3b5c"; c.beginPath(); c.moveTo(0, -.15); c.bezierCurveTo(-.6, -.55, -.35, -1.05, 0, -.75); c.bezierCurveTo(.35, -1.05, .6, -.55, 0, -.15); c.fill(); },
    bulb: (c) => { K.glow(0, -.6, .7, P.glow, .5, c); c.fillStyle = "#ffe066"; c.beginPath(); c.arc(0, -.62, .3, 0, 7); c.fill(); c.fillStyle = "#999"; c.fillRect(-.13, -.34, .26, .2); },
    clock: (c, a) => { c.fillStyle = "#f4f4f4"; c.beginPath(); c.arc(0, -.5, .48, 0, 7); c.fill(); c.strokeStyle = a; c.lineWidth = .06; c.stroke(); c.lineCap = "round"; c.beginPath(); c.moveTo(0, -.5); c.lineTo(Math.sin(t) * .3, -.5 - Math.cos(t) * .3); c.moveTo(0, -.5); c.lineTo(Math.sin(t / 12) * .2, -.5 - Math.cos(t / 12) * .2); c.stroke(); },
    cloud: (c) => { c.fillStyle = "rgba(255,255,255,.9)"; [[-.25, -.3, .22], [0, -.42, .28], [.27, -.3, .2], [0, -.22, .22]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }); },
    plane: (c, a) => { c.fillStyle = "#e8e8e8"; c.beginPath(); c.ellipse(0, -.5, .5, .09, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(-.05, -.5); c.lineTo(-.2, -.15); c.lineTo(.08, -.5); c.fill(); c.beginPath(); c.moveTo(-.38, -.5); c.lineTo(-.46, -.72); c.lineTo(-.3, -.5); c.fill(); },
    tree: (c, a) => { c.fillStyle = "#5b3a1e"; c.fillRect(-.05, -.45, .1, .45); c.fillStyle = "#2f8f46"; [[0, -.75, .3], [-.18, -.58, .2], [.18, -.58, .2]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }); },
    mountain: (c, a) => { c.fillStyle = a; c.beginPath(); c.moveTo(-.5, 0); c.lineTo(0, -1); c.lineTo(.5, 0); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.moveTo(-.14, -.72); c.lineTo(0, -1); c.lineTo(.14, -.72); c.lineTo(0, -.78); c.fill(); },
    flag: (c, a) => { c.fillStyle = a; c.fillRect(-.03, -1, .06, 1); c.fillStyle = P.accent; c.beginPath(); c.moveTo(.03, -1); for (let i = 0; i <= 8; i++) c.lineTo(.03 + i * .06, -1 + Math.sin(t * 6 + i) * .03); c.lineTo(.51, -.7); for (let i = 8; i >= 0; i--) c.lineTo(.03 + i * .06, -.7 + Math.sin(t * 6 + i) * .03); c.fill(); },
    check: (c) => { c.strokeStyle = "#3fb950"; c.lineWidth = .14; c.lineCap = "round"; c.beginPath(); c.moveTo(-.35, -.5); c.lineTo(-.1, -.25); c.lineTo(.4, -.8); c.stroke(); },
    cross: (c) => { c.strokeStyle = "#ff3b3b"; c.lineWidth = .14; c.lineCap = "round"; c.beginPath(); c.moveTo(-.35, -.85); c.lineTo(.35, -.15); c.moveTo(.35, -.85); c.lineTo(-.35, -.15); c.stroke(); }
  };
  K.props = Object.keys(PROPS);
  K.prop = (name, x, y, size = 200, o = {}, c = ctx) => { const f = PROPS[name]; if (!f) return; const sc = o.start != null ? back(seg(o.start, o.start + .45)) : 1; if (sc <= 0) return; const s = size * U * sc;
    c.save(); c.globalAlpha = o.alpha ?? 1; c.translate(x, y); c.rotate(o.rot || 0); c.scale(s * (o.flip ? -1 : 1), s); c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = 18 * U; c.shadowOffsetY = 6 * U; f(c, o.color || P.ink); c.restore(); };
  // gap pufagi: K.bubble(text, x, y, {start, size}) — x,y = dum uchi
  K.bubble = (s, x, y, o = {}, c = ctx) => { const p = back(seg(o.start ?? 0, (o.start ?? 0) + .4)); if (p <= 0) return; const fs = (o.size || 44) * U; c.save(); c.font = `800 ${fs}px Montserrat, sans-serif`; const w = c.measureText(s).width + fs * 1.2, h = fs * 1.9;
    c.translate(x, y); c.scale(p, p); c.fillStyle = "#fff"; c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 16 * U; c.beginPath(); c.roundRect(-w * .3, -h - fs * .9, w, h, h / 2); c.moveTo(0, 0); c.lineTo(fs * .3, -fs); c.lineTo(fs * 1.1, -fs); c.fill(); c.shadowBlur = 0; c.fillStyle = "#111"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(s, -w * .3 + w / 2, -h / 2 - fs * .9); c.restore(); };
  // chiziqli grafik: K.line(values, x, y, w, h, {p, color})
  K.line = (vals, x, y, w, h, o = {}, c = ctx) => { const mx = Math.max(...vals), mn = Math.min(...vals, 0), p = o.p ?? easeOut(seg(0, 1.6)), n = vals.length - 1; c.save(); c.strokeStyle = o.color || P.accent; c.lineWidth = 8 * U; c.lineJoin = c.lineCap = "round"; c.shadowColor = o.color || P.accent; c.shadowBlur = 14 * U; c.beginPath();
    const pt = i => [x + w * i / n, y + h - h * (vals[i] - mn) / Math.max(1e-6, mx - mn)], last = p * n; for (let i = 0; i <= Math.floor(last); i++) { const [px, py] = pt(i); i ? c.lineTo(px, py) : c.moveTo(px, py); }
    if (last % 1 && Math.ceil(last) <= n) { const [ax, ay] = pt(Math.floor(last)), [bx, by] = pt(Math.ceil(last)), f = last % 1; c.lineTo(lerp(ax, bx, f), lerp(ay, by, f)); } c.stroke(); c.restore(); };
  // doiraviy diagramma: K.pie(values, x, y, r, {p, colors})
  K.pie = (vals, x, y, r, o = {}, c = ctx) => { const sum = vals.reduce((a, b) => a + b, 0) || 1, p = o.p ?? easeOut(seg(0, 1.2)), cols = o.colors || [P.accent, P.rim, P.glow, "#4aa3ff", "#ff6b6b"]; let a0 = -Math.PI / 2; c.save();
    vals.forEach((v, i) => { const a1 = a0 + v / sum * Math.PI * 2 * p; c.fillStyle = cols[i % cols.length]; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r * U, a0, a1); c.closePath(); c.fill(); a0 = a1; }); c.restore(); };
  // stick odam ostida soya (yerga "o'tqazadi")
  const stick0 = K.stick; K.stick = (x, y, h = 300, pose, o = {}, c = ctx) => { if (o.shadow !== false) { c.save(); c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(x, y + 2 * U, h * .16 * U, h * .03 * U, 0, 0, 7); c.fill(); c.restore(); } stick0(x, y, h, pose, o, c); };
  if (self.addPro) self.addPro(K, ctx);   // kit-pro.js: K.L, K.bg, K.headline, K.icon, K.ripple, K.sine, K.num, K.pill...
  if (self.addMotion) self.addMotion(K, ctx);   // kit-motion.js: K.style, K.say, K.tw, K.enter, K.fx, K.camera, K.hero, K.shape...
  return K;
}
// foydalanuvchi uslubi (ob'ekt) → ichki palitra. spec.colors: { bg:[3], accent, hi, text, ink, line, char, eye, glow }
function palOf(spec) {
  const c = spec.colors || {}, bg = Array.isArray(c.bg) && c.bg.length ? c.bg : ["#0b1020", "#1b2a4a", "#2c4a6a"], ok = x => typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x);
  return { name: String(spec.name || "Uslub"), sky: [bg[0], bg[1] || bg[0], bg[2] || bg[1] || bg[0]].map(x => ok(x) ? x : "#1b2a4a"), ground: ok(c.ground) ? c.ground : bg[0], rim: ok(c.line) ? c.line : "#f3d9a8",
    accent: ok(c.accent) ? c.accent : "#38b6ff", ink: ok(c.char) ? c.char : "#0b0b0e", text: ok(c.text) ? c.text : "#ffffff", glow: ok(c.glow) ? c.glow : ok(c.accent) ? c.accent : "#9be3ff", spec };
}
function mixA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }

/* ---------------- sahnalar ---------------- */
const SCENES = new Map();   // id -> function(ctx, K)
let fontsReady = null;
function loadFonts() {
  if (fontsReady) return fontsReady;
  fontsReady = Promise.all([500, 700, 900].map(w => new FontFace("Montserrat", `url(./assets/story/fonts/Montserrat-${w}.ttf)`, { weight: String(w) }).load().then(f => self.fonts.add(f)).catch(() => {})));
  return fontsReady;
}
// uslub shrifti (dastur ichidagi shriftlar; nomi → fayl). Yuklanmasa Montserrat ishlatiladi
const FONT_FILES = { Anton: "Anton-400", "Bebas Neue": "BebasNeue-400", Bangers: "Bangers-400", Bungee: "Bungee-400", "Luckiest Guy": "LuckiestGuy-400", "Titan One": "TitanOne-400", "Alfa Slab One": "AlfaSlabOne-400",
  "Archivo Black": "ArchivoBlack-400", "Black Ops One": "BlackOpsOne-400", Creepster: "Creepster-400", Lobster: "Lobster-400", Pacifico: "Pacifico-400", "Permanent Marker": "PermanentMarker-400", "Press Start 2P": "PressStart2P-400",
  Righteous: "Righteous-400", "Russo One": "RussoOne-400", "Passion One": "PassionOne-700", Caveat: "Caveat-var", Comfortaa: "Comfortaa-var", Fredoka: "Fredoka-var", Nunito: "Nunito-var", Orbitron: "Orbitron-var",
  "Playfair Display": "PlayfairDisplay-var", Raleway: "Raleway-var", "Roboto Slab": "RobotoSlab-var", Rubik: "Rubik-var", Teko: "Teko-var", "Exo 2": "Exo2-var", Kanit: "Kanit-900", Oswald: "Oswald-700", Poppins: "Poppins-900", Inter: "Inter-800", Lora: "Lora-700", "JetBrains Mono": "JetBrainsMono-700" };
const fontLoads = new Map();
function loadFont(name) {
  if (!name || name === "Montserrat" || !FONT_FILES[name]) return Promise.resolve();
  if (!fontLoads.has(name)) fontLoads.set(name, new FontFace(name, `url(./assets/story/fonts/${FONT_FILES[name]}.ttf)`).load().then(f => self.fonts.add(f)).catch(() => {}));
  return fontLoads.get(name);
}
// sahnalararo o'tish (uslubdan): sahna boshida kirish, oxirida chiqish
function transIn(ctx, K, kind) {
  const { W, H, t, d } = K, q = Math.min(1, t / .32), o = Math.min(1, (d - t) / .28), e = 1 - Math.pow(1 - q, 3), eo = 1 - Math.pow(1 - Math.max(0, o), 3);
  if (kind === "zoom") { const s = (1.18 - .18 * e) * (1 + (1 - eo) * .12); ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2); }
  else if (kind === "slide") ctx.translate((1 - e) * W * .35 - (1 - eo) * W * .35, 0);
  else if (kind === "whip") ctx.translate((1 - e) * W * .9 - (1 - eo) * W * .9, 0);
  else if (kind === "spin") { const r = (1 - e) * -.25 + (1 - eo) * .25; ctx.translate(W / 2, H / 2); ctx.rotate(r); ctx.scale(1 + (1 - e) * .2, 1 + (1 - e) * .2); ctx.translate(-W / 2, -H / 2); }
  else if (kind === "rise") ctx.translate(0, (1 - e) * H * .25 - (1 - eo) * H * .25);
  return Math.min(e, eo);
}
function compile(code) {
  let src = String(code || "").replace(/```[a-z]*\s*/gi, "").trim();
  const plan = /^function scene\(ctx, K\) \{ K\.studio\(([\s\S]*)\); \}$/.exec(src);
  if (plan) {
    const spec = JSON.parse(plan[1]);
    return (_ctx, K) => K.studio(spec);
  }
  // "function scene(ctx, K) { ... }" yoki faqat tanasi
  const m = /function\s+scene\s*\(([^)]*)\)\s*\{([\s\S]*)\}\s*;?\s*$/m.exec(src);
  const body = m ? m[2] : src;
  // eslatma: Function — faqat shu qafas ichida, tashqi dunyoga yo'l yo'q
  return new Function("ctx", "K", '"use strict";\n' + body);
}
/* ---------------- HTML 2D sahna qafasi (shablonsiz) ---------------- */
const HTML_SCENES = new Map();
const HTML_RT = new Map();

function createHtmlRuntime(payload, outW, outH, d, styleObj) {
  // Mantiqiy kanvas o'lchami: portret 1080x1920, keng 1920x1080 — har qanday ekranda matn va shakllar qisilib/chiqib ketmasligi uchun
  const refW = outH > outW ? 1080 : 1920;
  const refH = outH > outW ? 1920 : 1080;
  const w = refW, h = refH;
  const mainCanvas = new OffscreenCanvas(w, h);
  const mainCtx = mainCanvas.getContext("2d");
  const canvases = [mainCanvas];
  const idMap = new Map();
  if (Array.isArray(payload.canvasIds)) payload.canvasIds.forEach(cid => { if (cid) idMap.set(cid, mainCanvas); });

  let simMs = 0;
  const baseDate = 1700000000000;
  let rafId = 0;
  let rafQueue = [];
  let timers = [];
  let timerId = 0;

  const makeEl = (tag) => {
    const t = String(tag || "div").toLowerCase();
    if (t === "canvas") {
      const c = new OffscreenCanvas(w, h);
      c.style = {};
      c.getBoundingClientRect = () => ({ width: c.width, height: c.height, top: 0, left: 0, right: c.width, bottom: c.height });
      c.addEventListener = () => {};
      c.removeEventListener = () => {};
      canvases.push(c);
      return c;
    }
    const stub = {
      tagName: t.toUpperCase(), style: {}, dataset: {}, classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
      innerHTML: "", textContent: "", value: "", children: [],
      appendChild: (ch) => { stub.children.push(ch); return ch; }, removeChild: () => {}, remove: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, setAttribute: () => {}, getAttribute: () => null,
      getBoundingClientRect: () => ({ width: w, height: h, top: 0, left: 0, right: w, bottom: h }),
      querySelector: (sel) => String(sel).includes("canvas") ? mainCanvas : null,
      querySelectorAll: (sel) => String(sel).includes("canvas") ? [mainCanvas] : []
    };
    return stub;
  };

  mainCanvas.style = {};
  mainCanvas.getBoundingClientRect = () => ({ width: mainCanvas.width, height: mainCanvas.height, top: 0, left: 0, right: mainCanvas.width, bottom: mainCanvas.height });
  mainCanvas.addEventListener = () => {};
  mainCanvas.removeEventListener = () => {};

  const vDoc = {
    body: Object.assign(makeEl("body"), { appendChild: (ch) => ch }),
    documentElement: makeEl("html"),
    head: makeEl("head"),
    hidden: false,
    readyState: "complete",
    fonts: self.fonts,
    createElement: makeEl,
    createElementNS: (_ns, tag) => makeEl(tag),
    getElementById: (id) => {
      if (idMap.has(id)) return idMap.get(id);
      if (canvases.length === 1 && (!payload.canvasIds?.length || /canvas|cv|c|app|stage|bg/i.test(id))) return mainCanvas;
      const e = makeEl("div"); idMap.set(id, e); return e;
    },
    querySelector: (sel) => {
      const s = String(sel || "");
      if (s.startsWith("#")) return vDoc.getElementById(s.slice(1));
      if (/canvas/i.test(s)) return mainCanvas;
      return makeEl("div");
    },
    querySelectorAll: (sel) => (/canvas/i.test(String(sel || "")) ? [mainCanvas] : []),
    addEventListener: (ev, fn) => { if (ev === "DOMContentLoaded" || ev === "load") { try { fn(); } catch {} } },
    removeEventListener: () => {}
  };

  const vPerf = { now: () => simMs };
  const FakeDate = class extends Date {
    constructor(...a) { super(...(a.length ? a : [baseDate + simMs])); }
    static now() { return baseDate + simMs; }
  };
  const vRaf = (fn) => { const id = ++rafId; rafQueue.push({ id, fn }); return id; };
  const vCancelRaf = (id) => { rafQueue = rafQueue.filter(x => x.id !== id); };
  const vSetInterval = (fn, ms = 16, ...args) => { const id = ++timerId; timers.push({ id, fn, ms: Math.max(8, +ms || 16), next: simMs + Math.max(8, +ms || 16), args, repeat: true }); return id; };
  const vSetTimeout = (fn, ms = 0, ...args) => { const id = ++timerId; timers.push({ id, fn, ms: Math.max(0, +ms || 0), next: simMs + Math.max(0, +ms || 0), args, repeat: false }); return id; };
  const vClearTimer = (id) => { timers = timers.filter(x => x.id !== id); };

  // Seeded Math.random — eksport va scrub vaqtida barqaror chiqishi uchun
  let rSeed = 1234567;
  const vMath = Object.create(Math);
  vMath.random = () => { rSeed = (rSeed * 16807) % 2147483647; return (rSeed - 1) / 2147483646; };

  const pal = typeof styleObj === "object" && styleObj ? palOf(styleObj) : STYLES[styleObj] || STYLES.midnight;
  const vWin = {
    innerWidth: w, innerHeight: h, devicePixelRatio: 1,
    document: vDoc, performance: vPerf, Date: FakeDate, Math: vMath,
    requestAnimationFrame: vRaf, cancelAnimationFrame: vCancelRaf,
    setInterval: vSetInterval, clearInterval: vClearTimer, setTimeout: vSetTimeout, clearTimeout: vClearTimer,
    TURON_DURATION: d, TURON_TIME: 0, TURON_PROGRESS: 0, TURON_STYLE: styleObj || pal,
    addEventListener: (ev, fn) => { if (ev === "load") { try { fn(); } catch {} } },
    removeEventListener: () => {},
    getComputedStyle: () => ({ getPropertyValue: () => "" })
  };
  vWin.window = vWin; vWin.self = vWin; vWin.globalThis = vWin;

  const src = String(payload.scripts || "");
  const epilogue = `\n;return (typeof renderFrame==='function'?renderFrame:typeof renderScene==='function'?renderScene:typeof drawFrame==='function'?drawFrame:typeof drawScene==='function'?drawScene:null);`;
  const run = new Function(
    "window", "document", "performance", "Date", "Math",
    "requestAnimationFrame", "cancelAnimationFrame", "setInterval", "clearInterval", "setTimeout", "clearTimeout",
    "innerWidth", "innerHeight", "devicePixelRatio",
    `"use strict";\n${src}${epilogue}`
  );
  const directFn = run.call(
    vWin, vWin, vDoc, vPerf, FakeDate, vMath,
    vRaf, vCancelRaf, vSetInterval, vClearTimer, vSetTimeout, vClearTimer,
    w, h, 1
  );

  // Skript o'z canvas o'lchamini belgilagan bo'lsa, o'shani mantiqiy o'lcham sifatida saqlaymiz
  const curW = Math.max(2, mainCanvas.width || w);
  const curH = Math.max(2, mainCanvas.height || h);

  return {
    outW, outH, refW: curW, refH: curH, d, mainCanvas, mainCtx, vWin, simMs: 0,
    setSimMs(ms) { simMs = ms; },
    getSimMs() { return simMs; },
    stepTick(ms) {
      simMs = ms;
      vWin.TURON_TIME = ms / 1000;
      vWin.TURON_PROGRESS = Math.max(0, Math.min(1, vWin.TURON_TIME / Math.max(.01, d)));
      for (const tm of [...timers]) {
        if (tm.next <= ms) {
          try { tm.fn(...tm.args); } catch {}
          if (tm.repeat) tm.next += tm.ms;
          else timers = timers.filter(x => x.id !== tm.id);
        }
      }
      const q = rafQueue; rafQueue = [];
      for (const item of q) { try { item.fn(ms); } catch {} }
    },
    renderFn: vWin.renderFrame || vWin.renderScene || vWin.drawFrame || vWin.drawScene || directFn || null
  };
}

async function renderHtmlFrame(m) {
  const payload = HTML_SCENES.get(m.id);
  if (!payload) throw new Error("HTML sahna yuklanmagan");
  const targetMs = Math.max(0, m.t * 1000);
  let rt = HTML_RT.get(m.id);
  if (!rt || rt.outW !== m.w || rt.outH !== m.h || (!rt.renderFn && targetMs < rt.getSimMs() - 5)) {
    rt = createHtmlRuntime(payload, m.w, m.h, m.d, m.style);
    HTML_RT.set(m.id, rt);
  }
  const cw = rt.mainCanvas.width || rt.refW;
  const ch = rt.mainCanvas.height || rt.refH;
  if (rt.renderFn) {
    rt.setSimMs(targetMs);
    rt.vWin.TURON_TIME = m.t;
    rt.vWin.TURON_PROGRESS = Math.max(0, Math.min(1, m.t / Math.max(.01, m.d)));
    rt.mainCtx.save();
    rt.mainCtx.clearRect(0, 0, cw, ch);
    rt.renderFn(m.t, m.d, rt.mainCtx, cw, ch);
    rt.mainCtx.restore();
  } else {
    const dt = 1000 / 30;
    let cur = rt.getSimMs();
    if (cur === 0 && targetMs === 0) {
      rt.stepTick(0);
    } else {
      const steps = Math.min(180, Math.max(1, Math.ceil((targetMs - cur) / dt)));
      const stepSize = (targetMs - cur) / steps;
      for (let i = 1; i <= steps; i++) rt.stepTick(cur + stepSize * i);
    }
  }
  if (cw === m.w && ch === m.h) {
    return createImageBitmap(rt.mainCanvas);
  }
  const out = new OffscreenCanvas(m.w, m.h);
  const og = out.getContext("2d");
  og.imageSmoothingQuality = "high";
  og.drawImage(rt.mainCanvas, 0, 0, m.w, m.h);
  return out.transferToImageBitmap();
}

self.onmessage = async e => {
  const m = e.data;
  try {
    if (m.type === "load") { SCENES.set(m.id, compile(m.code)); HTML_SCENES.delete(m.id); HTML_RT.delete(m.id); self.postMessage({ type: "loaded", id: m.id, ok: true }); return; }
    if (m.type === "load_html") { HTML_SCENES.set(m.id, m.payload); HTML_RT.delete(m.id); SCENES.delete(m.id); self.postMessage({ type: "loaded", id: m.id, ok: true }); return; }
    if (m.type === "drop") { SCENES.delete(m.id); HTML_SCENES.delete(m.id); HTML_RT.delete(m.id); return; }
    if (m.type === "render") {
      await loadFonts(); if (m.style && typeof m.style === "object") await loadFont(m.style.font);
      if (HTML_SCENES.has(m.id)) {
        const bmp = await renderHtmlFrame(m);
        self.postMessage({ type: "frame", req: m.req, id: m.id, bmp }, [bmp]);
        return;
      }
      const fn = SCENES.get(m.id); if (!fn) throw new Error("Sahna yuklanmagan");
      const cv = new OffscreenCanvas(m.w, m.h), ctx = cv.getContext("2d");
      const K = makeKit(ctx, m.w, m.h, m.t, m.d, m.style, m.seed || 1);
      self.addStudio(K, ctx);
      const tk = K.style?.trans && K.style.trans !== "cut" ? K.style.trans : null;
      if (tk && tk !== "fade") { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, m.w, m.h); }
      ctx.save(); const vis = tk ? transIn(ctx, K, tk) : 1;
      ctx.save(); K.sky(); ctx.restore();                  // standart fon (kod o'zi ustidan chizadi)
      ctx.save(); fn(ctx, K); ctx.restore(); ctx.restore();
      if (tk && vis < 1) { ctx.save(); ctx.globalAlpha = tk === "fade" ? 1 - vis : (1 - vis) * .5; ctx.fillStyle = tk === "flash" ? "#fff" : "#000"; ctx.fillRect(0, 0, m.w, m.h); ctx.restore(); }
      const bmp = cv.transferToImageBitmap();
      self.postMessage({ type: "frame", req: m.req, id: m.id, bmp }, [bmp]);
    }
  } catch (er) { self.postMessage({ type: "error", req: m.req, id: m.id, error: String(er && er.message || er).slice(0, 300) }); }
};
self.STYLES_LIST = Object.entries(STYLES).map(([k, v]) => [k, v.name]);
