// AI Animatsiya — "Harakat va uslub" qatlami (2026-12-03). sandbox-worker.js da kit-pro.js dan keyin importScripts bilan yuklanadi.
// Maqsad: bitta qolipga bog'lanib qolmaslik. Foydalanuvchi uslubi (K.style) — ranglar, fon turi, qahramon, shrift, yozuv effekti,
// harakat xarakteri, kamera, o'tishlar — hamma chizish funksiyalariga o'zi ta'sir qiladi. Yangi harakat "so'zlari":
// kalit kadrlar (K.tw), kirish/chiqish (K.enter/K.exit), yo'l bo'ylab harakat (K.move), chizilib chiqish (K.drawOn),
// shakllar (K.shape), matn animatsiyalari (K.say), zarrachalar (K.fx), kamera (K.camera), qahramon (K.hero).
// Hamma narsa deterministik: bir xil K.t → bir xil kadr.
"use strict";
self.STYLE_DEFAULTS = { bg: "pro", texture: 0, vignette: .5, character: "face", font: "Montserrat", textCase: "normal", textFx: "shadow", textAnim: "pop",
  motion: "bouncy", camera: "push", trans: "cut", energy: .5, lines: 0, shading: "soft" };
self.addMotion = function addMotion(K, ctx) {
  const { W, H, U, t, d, clamp, lerp, rand, seg } = K, P = K.pal, portrait = H > W * 1.1;
  const S = K.style = Object.assign({}, self.STYLE_DEFAULTS, P.spec || {});
  const C = K.C, col = P.spec?.colors || {};
  if (col.accent) C.accent = col.accent; if (col.hi) C.gold = col.hi; if (col.text) C.text = col.text; if (col.muted) C.muted = col.muted;
  if (col.bg) C.sky = col.bg;
  const hexA = K.alpha, u = v => v * U, PI = Math.PI;

  // ---------------- easing (harakat xarakteri) ----------------
  const E = K.E = {
    linear: x => clamp(x), in: x => Math.pow(clamp(x), 3), out: x => 1 - Math.pow(1 - clamp(x), 3), inOut: x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; },
    back: K.back, snap: x => 1 - Math.pow(1 - clamp(x), 5),
    elastic: x => { x = clamp(x); return x === 0 || x === 1 ? x : Math.pow(2, -10 * x) * Math.sin((x * 10 - .75) * (2 * PI / 3)) + 1; },
    bounce: x => { x = clamp(x); const n = 7.5625, dd = 2.75; if (x < 1 / dd) return n * x * x; if (x < 2 / dd) return n * (x -= 1.5 / dd) * x + .75; if (x < 2.5 / dd) return n * (x -= 2.25 / dd) * x + .9375; return n * (x -= 2.625 / dd) * x + .984375; },
    spring: x => { x = clamp(x); return 1 - Math.exp(-6 * x) * Math.cos(x * 9); }
  };
  const FEEL = { bouncy: ["back", 1], smooth: ["inOut", 1], snappy: ["snap", .6], slow: ["inOut", 1.7], elastic: ["elastic", 1.3], springy: ["spring", 1.2], bounce: ["bounce", 1.1] }[S.motion] || ["back", 1];
  const feel = E[FEEL[0]], tm = FEEL[1];
  K.feel = feel; K.tm = tm;
  K.pop = (start = 0, dur = .45) => feel(seg(start, start + dur * tm));
  K.fade = (start = 0, dur = .35) => E.out(seg(start, start + dur * tm));

  // ---------------- kalit kadrlar ----------------
  // K.tw([[0, {x:0, s:.5}], [.6, {x:200, s:1}], [2, {x:300}]], "inOut") → joriy qiymatlar (raqam yoki ob'ekt)
  K.tw = (keys, ease = FEEL[0]) => {
    const ez = typeof ease === "function" ? ease : E[ease] || E.inOut; if (!keys?.length) return 0;
    if (t <= keys[0][0]) return keys[0][1]; const last = keys[keys.length - 1]; if (t >= last[0]) return last[1];
    let i = 0; while (i < keys.length - 1 && t > keys[i + 1][0]) i++;
    const [t0, a] = keys[i], [t1, b] = keys[i + 1], q = ez((t - t0) / Math.max(1e-6, t1 - t0));
    if (typeof a === "number") return lerp(a, b, q);
    const out = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = typeof (a[k] ?? b[k]) === "number" ? lerp(a[k] ?? b[k], b[k] ?? a[k], q) : (q < .5 ? a[k] ?? b[k] : b[k] ?? a[k]); return out;
  };
  // ---------------- kirish / chiqish ----------------
  const KINDS = ["pop", "up", "down", "left", "right", "zoom", "spin", "drop", "stretch", "flip", "fade", "swing"];
  K.enterKinds = () => KINDS.slice();
  // qaytaradi {x, y, s, sx, sy, r, a} — K.apply bilan ishlatiladi. kind "auto" — shu elementga deterministik tasodifiy tur
  K.enter = (kind = "pop", start = 0, dur = .5, seed = 0) => {
    if (kind === "auto") kind = KINDS[Math.floor(rand(start * 13 + seed * 7 + 3) * KINDS.length)];
    const q = seg(start, start + dur * tm), e = feel(q), o = E.out(q), a = clamp(q * 2.5);
    switch (kind) {
      case "up": return { y: (1 - o) * 160, a, s: 1 }; case "down": return { y: -(1 - o) * 160, a, s: 1 };
      case "left": return { x: -(1 - o) * 260, a, s: 1 }; case "right": return { x: (1 - o) * 260, a, s: 1 };
      case "zoom": return { s: lerp(2.2, 1, o), a }; case "spin": return { s: e, r: (1 - o) * -PI, a };
      case "drop": return { y: -(1 - E.bounce(q)) * 500, a: q > 0 ? 1 : 0, s: 1 }; case "stretch": return { sx: lerp(.2, 1, E.elastic(q)), sy: lerp(1.6, 1, E.elastic(q)), a, s: 1 };
      case "flip": return { sx: Math.cos((1 - o) * PI / 2), a, s: 1 }; case "fade": return { a: o, s: 1 }; case "swing": return { r: Math.sin((1 - q) * 6) * (1 - q) * .6, s: e, a };
      default: return { s: e, a };
    }
  };
  K.exit = (kind = "fade", end = d, dur = .35) => {
    const q = seg(end - dur * tm, end), e = E.in(q);
    switch (kind) { case "up": return { y: -e * 200, a: 1 - q }; case "down": return { y: e * 200, a: 1 - q }; case "left": return { x: -e * 300, a: 1 - q }; case "right": return { x: e * 300, a: 1 - q };
      case "zoom": return { s: 1 + e * 1.5, a: 1 - q }; case "shrink": return { s: 1 - e, a: 1 }; default: return { a: 1 - q }; }
  };
  // bir nechta o'zgarishni qo'shish: K.mix(K.enter(...), K.exit(...))
  K.mix = (...trs) => trs.reduce((m, r) => ({ x: (m.x || 0) + (r.x || 0), y: (m.y || 0) + (r.y || 0), s: (m.s ?? 1) * (r.s ?? 1), sx: (m.sx ?? 1) * (r.sx ?? 1), sy: (m.sy ?? 1) * (r.sy ?? 1), r: (m.r || 0) + (r.r || 0), a: (m.a ?? 1) * (r.a ?? 1) }), {});
  // o'zgarishni x,y markaz atrofida qo'llab, fn() ni chizadi. Qaytaradi: chizildimi
  K.apply = (tr, x, y, fn, c = ctx) => {
    tr = tr || {}; const a = tr.a ?? 1, s = tr.s ?? 1; if (a <= 0 || s <= 0) return false;
    c.save(); c.globalAlpha *= clamp(a); c.translate(x + u(tr.x || 0), y + u(tr.y || 0)); if (tr.r) c.rotate(tr.r); c.scale(s * (tr.sx ?? 1), s * (tr.sy ?? 1)); c.translate(-x, -y);
    try { fn(c); } finally { c.restore(); } return true;
  };
  // doimiy "tiriklik": suzish, tebranish, puls
  K.float = (amp = 10, sp = 1.4, ph = 0) => Math.sin(t * sp + ph) * amp * U;
  K.pulse = (amt = .05, sp = 3, ph = 0) => 1 + Math.sin(t * sp + ph) * amt;
  K.wobble = (amt = .06, sp = 2.4, ph = 0) => Math.sin(t * sp + ph) * amt;

  // ---------------- yo'l bo'ylab harakat va chizilib chiqish ----------------
  const crPoint = (pts, q) => { const n = pts.length - 1; if (n < 1) return pts[0] || [0, 0]; const f = clamp(q) * n, i = Math.min(n - 1, Math.floor(f)), s = f - i;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)], s2 = s * s, s3 = s2 * s;
    return [0, 1].map(k => .5 * (2 * p1[k] + (-p0[k] + p2[k]) * s + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * s2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * s3)); };
  // K.move([[x,y],...], q) → [x, y, burchak] silliq egri chiziq bo'ylab (q = 0..1)
  K.move = (pts, q) => { const a = crPoint(pts, q), b = crPoint(pts, Math.min(1, q + .01)); return [a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0])]; };
  K.drawOn = (pts, q, o = {}, c = ctx) => {
    q = clamp(q); if (q <= 0 || pts.length < 2) return; c.save(); c.strokeStyle = o.color || C.accent; c.lineWidth = u(o.width || 8); c.lineCap = "round"; c.lineJoin = "round";
    if (o.glow) { c.shadowColor = o.color || C.accent; c.shadowBlur = u(16); } if (o.dash) c.setLineDash([u(o.dash), u(o.dash * .8)]);
    c.beginPath(); const N = Math.max(8, pts.length * 14), m = Math.floor(N * q); for (let i = 0; i <= m; i++) { const [x, y] = o.straight ? lin(pts, i / N) : crPoint(pts, i / N); i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke(); if (o.arrow && q > .05) { const [x, y, a] = K.move(pts, q); c.fillStyle = o.color || C.accent; c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(u(8), 0); c.lineTo(-u(24), -u(15)); c.lineTo(-u(24), u(15)); c.closePath(); c.fill(); }
    c.restore();
  };
  const lin = (pts, q) => { const n = pts.length - 1, f = clamp(q) * n, i = Math.min(n - 1, Math.floor(f)), s = f - i; return [lerp(pts[i][0], pts[i + 1][0], s), lerp(pts[i][1], pts[i + 1][1], s)]; };

  // ---------------- shakllar ----------------
  const outline = (c, w) => { if (S.lines > 0) { c.lineWidth = u(3 + S.lines * 7) / (w || 1); c.strokeStyle = col.line || "#111"; c.lineJoin = "round"; c.stroke(); } };
  const SHAPES = {
    circle: c => { c.beginPath(); c.arc(0, 0, .5, 0, 7); }, square: c => { c.beginPath(); c.roundRect(-.5, -.5, 1, 1, .12); }, ring: c => { c.beginPath(); c.arc(0, 0, .5, 0, 7); c.arc(0, 0, .32, 0, 7, true); },
    tri: c => { c.beginPath(); c.moveTo(0, -.52); c.lineTo(.5, .4); c.lineTo(-.5, .4); c.closePath(); }, diamond: c => { c.beginPath(); c.moveTo(0, -.55); c.lineTo(.42, 0); c.lineTo(0, .55); c.lineTo(-.42, 0); c.closePath(); },
    star: c => { c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .22 : .52, a = i / 10 * PI * 2 - PI / 2; i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); },
    hexagon: c => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; i ? c.lineTo(Math.cos(a) * .5, Math.sin(a) * .5) : c.moveTo(.5, 0); } c.closePath(); },
    heart: c => { c.beginPath(); c.moveTo(0, .42); c.bezierCurveTo(-.75, -.05, -.32, -.62, 0, -.22); c.bezierCurveTo(.32, -.62, .75, -.05, 0, .42); },
    burst: c => { c.beginPath(); for (let i = 0; i < 24; i++) { const r = i % 2 ? .34 : .52, a = i / 24 * PI * 2; i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(r, 0); } c.closePath(); },
    blob: (c, o) => { c.beginPath(); const n = 64; for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, r = .5 + Math.sin(a * 3 + t * 1.6 + (o.seed || 0)) * .04 + Math.sin(a * 5 - t * 1.1) * .03; i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(r, 0); } c.closePath(); },
    arrow: c => { c.beginPath(); c.moveTo(-.5, -.12); c.lineTo(.1, -.12); c.lineTo(.1, -.3); c.lineTo(.5, 0); c.lineTo(.1, .3); c.lineTo(.1, .12); c.lineTo(-.5, .12); c.closePath(); },
    bubble: c => { c.beginPath(); c.roundRect(-.5, -.36, 1, .62, .2); c.moveTo(-.18, .25); c.lineTo(-.3, .5); c.lineTo(.02, .25); }
  };
  K.shapes = () => Object.keys(SHAPES);
  // K.shape(nomi, x, y, size, {color, start, enter, rot, spin, alpha, glow, stroke}) — size px (1080 asosida)
  K.shape = (name, x, y, size = 200, o = {}, c = ctx) => {
    const f = SHAPES[name] || SHAPES.circle, tr = o.start != null ? K.enter(o.enter || "pop", o.start, o.dur || .5) : {}, s = u(size);
    return K.apply(tr, x, y, cc => { cc.translate(x, y); cc.rotate((o.rot || 0) + (o.spin ? t * o.spin : 0)); cc.scale(s, s); cc.globalAlpha *= o.alpha ?? 1;
      f(cc, o); if (o.glow) { cc.shadowColor = o.color || C.accent; cc.shadowBlur = u(24); }
      if (o.stroke) { cc.lineWidth = u(o.stroke) / s; cc.strokeStyle = o.color || C.accent; cc.stroke(); } else { shade(cc, o.color || C.accent); cc.fill("evenodd"); cc.shadowBlur = 0; outline(cc, s); } }, c);
  };
  const shade = (c, base) => { if (S.shading === "flat" || !/^#[0-9a-f]{6}$/i.test(base)) { c.fillStyle = base; return; } const g = c.createLinearGradient(0, -.5, 0, .5); g.addColorStop(0, mixHex(base, "#ffffff", .22)); g.addColorStop(1, mixHex(base, "#000000", .25)); c.fillStyle = g; };
  function mixHex(a, b, q) { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16), m = (s) => Math.round(lerp(x >> s & 255, y >> s & 255, q)); return `rgb(${m(16)},${m(8)},${m(0)})`; }
  K.mixHex = mixHex;

  // ---------------- shrift va matn ----------------
  const FAM = `"${S.font}", Montserrat, "Segoe UI", sans-serif`;
  K.fontFam = FAM;
  const caseOf = s => S.textCase === "upper" ? String(s).toUpperCase() : S.textCase === "lower" ? String(s).toLowerCase() : String(s);
  K.font = (size, w = 900) => `${w} ${u(size)}px ${FAM}`;
  // matn effekti (uslubdan): shadow | outline | glow | box | none | 3d
  const textFx = (c, size, colr, fx = S.textFx) => {
    c.shadowColor = "transparent";
    if (fx === "shadow") { c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = size * .12; c.shadowOffsetY = size * .05; }
    else if (fx === "glow") { c.shadowColor = colr; c.shadowBlur = size * .35; }
  };
  const drawWord = (c, w, x, y, size, colr, fx = S.textFx) => {
    if (fx === "box") { const m = c.measureText(w).width; c.save(); c.fillStyle = col.box || "rgba(0,0,0,.72)"; c.beginPath(); c.roundRect(x - m / 2 - size * .18, y - size * .62, m + size * .36, size * 1.2, size * .16); c.fill(); c.restore(); }
    if (fx === "3d") { c.save(); c.fillStyle = mixHex(/^#[0-9a-f]{6}$/i.test(colr) ? colr : "#ffffff", "#000000", .55); for (let i = 4; i > 0; i--) c.fillText(w, x + size * .018 * i, y + size * .018 * i); c.restore(); }
    if (fx === "outline") { c.save(); c.lineJoin = "round"; c.lineWidth = size * .16; c.strokeStyle = lum(colr) < .45 ? "#ffffff" : (lum(col.line || "#000000") < .45 ? col.line || "#000" : "#000000"); c.strokeText(w, x, y); c.restore(); }
    textFx(c, size, colr, fx); c.fillStyle = colr; c.fillText(w, x, y);
  };
  // rang yorqinligi 0..1 (kontur yozuvga qarama-qarshi bo'lishi uchun)
  function lum(h) { if (!/^#[0-9a-f]{6}$/i.test(h || "")) return .5; const n = parseInt(h.slice(1), 16); return ((n >> 16 & 255) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255; }
  const ANIMS = ["pop", "type", "wave", "slide", "rise", "scramble", "stamp", "highlight", "bounce", "blur", "split"];
  K.textAnims = () => ANIMS.slice();
  // K.say(matn, x, y, {size, anim, start, hi:[so'zlar], color, hiColor, fx, maxW, weight, align, stay})
  // anim: pop | type | wave | slide | rise | scramble | stamp | highlight | bounce | blur | split | "auto"
  K.say = (text, x, y, o = {}, c = ctx) => {
    let anim = o.anim || S.textAnim || "pop"; if (anim === "auto") anim = ANIMS[Math.floor(rand((o.start || 0) * 17 + String(text).length) * ANIMS.length)];
    const st = o.start ?? .05, raw = caseOf(text), weight = o.weight || 900, maxW = o.maxW || W * .88; let size = u(o.size || (portrait ? 84 : 76));
    c.save(); c.font = `${weight} ${size}px ${FAM}`; c.textBaseline = "middle"; c.textAlign = "center";
    const words = raw.split(/\s+/).filter(Boolean); let lines = [words];
    if (c.measureText(raw).width > maxW && words.length > 1) { let best = 1, bd = 1e9; for (let k = 1; k < words.length; k++) { const m = Math.max(c.measureText(words.slice(0, k).join(" ")).width, c.measureText(words.slice(k).join(" ")).width); if (m < bd) { bd = m; best = k; } } lines = [words.slice(0, best), words.slice(best)]; }
    const widest = Math.max(...lines.map(l => c.measureText(l.join(" ")).width)); if (widest > maxW) { size *= maxW / widest; c.font = `${weight} ${size}px ${FAM}`; }
    const lh = size * 1.15, y0 = y - (lines.length - 1) * lh / 2, sp = c.measureText(" ").width, isHi = w => (o.hi || []).some(h => w.toLowerCase().includes(String(h).toLowerCase()));
    const base = o.color || C.text, hiC = o.hiColor || C.gold, fx = o.fx || S.textFx; let wi = 0, ci = 0;
    const total = words.join("").length, step = anim === "type" ? Math.min(.06, (d * .5) / Math.max(1, total)) : .09 * tm;
    lines.forEach((ln, li) => {
      const lw = c.measureText(ln.join(" ")).width, yy = y0 + li * lh; let xx = (o.align === "left" ? x : o.align === "right" ? x - lw : x - lw / 2);
      ln.forEach(w => {
        const ww = c.measureText(w).width, cx = xx + ww / 2, colr = isHi(w) ? hiC : base, ws = st + wi * step;
        if (anim === "type" || anim === "wave" || anim === "rise" || anim === "scramble" || anim === "split") {
          let lx = xx; for (const ch of w) { const chw = c.measureText(ch).width, cs = anim === "type" ? st + ci * step : st + ci * .035 * tm, q = seg(cs, cs + .35 * tm); ci++;
            if (anim === "type" && t < cs) { lx += chw; continue; }
            let dy = 0, sc = 1, a = 1, chr = ch;
            if (anim === "wave") { a = clamp(q * 3); dy = (1 - E.out(q)) * size * .6 + Math.sin(t * 5 + ci * .5) * size * .05; }
            else if (anim === "rise") { a = clamp(q * 2); dy = (1 - feel(q)) * size * .8; }
            else if (anim === "split") { a = clamp(q * 2); dy = (ci % 2 ? -1 : 1) * (1 - E.out(q)) * size; }
            else if (anim === "scramble") { if (q < 1) chr = "#%&@$*+=?!ABCDXYZ0123456789"[Math.floor(rand(ci * 3 + Math.floor(t * 18)) * 27)]; a = clamp(seg(st, st + .15)); }
            if (a > 0) { c.save(); c.globalAlpha = a * (o.alpha ?? 1); c.translate(lx + chw / 2, yy + dy); c.scale(sc, sc); c.textAlign = "center"; drawWord(c, chr, 0, 0, size, colr, fx); c.restore(); }
            lx += chw; }
          if (anim === "type" && t >= st && Math.floor(t * 2.5) % 2 === 0 && wi === words.length - 1) { c.save(); c.fillStyle = base; c.fillRect(lx + size * .06, yy - size * .45, size * .07, size * .9); c.restore(); }
        } else {
          const q = seg(ws, ws + .45 * tm); let tr = { a: clamp(q * 3) };
          if (anim === "pop") tr = { s: .4 + .6 * feel(q), a: clamp(q * 3), y: (1 - E.out(q)) * 30 };
          else if (anim === "slide") tr = { x: -(1 - E.out(q)) * 120, a: clamp(q * 2.5) };
          else if (anim === "stamp") { const qq = seg(st, st + .3); tr = { s: lerp(2.6, 1, E.out(qq)), a: clamp(qq * 4), r: (1 - qq) * -.15 }; }
          else if (anim === "bounce") tr = { y: -(1 - E.bounce(q)) * 160, a: q > 0 ? 1 : 0 };
          else if (anim === "blur") tr = { a: E.out(q), s: lerp(1.25, 1, E.out(q)) };
          else if (anim === "highlight") { tr = { a: clamp(q * 3) }; if (isHi(w) && q > 0) { const hq = E.inOut(seg(ws + .2, ws + .7)); c.save(); c.fillStyle = col.marker || hexA(C.gold, .85); c.beginPath(); c.roundRect(xx - size * .1, yy - size * .5, (ww + size * .2) * hq, size * 1.0, size * .12); c.fill(); c.restore(); } }
          if (tr.a > 0 && (tr.s ?? 1) > 0) { c.save(); c.globalAlpha = clamp(tr.a) * (o.alpha ?? 1); c.translate(cx + u(tr.x || 0), yy + u(tr.y || 0)); if (tr.r) c.rotate(tr.r); c.scale(tr.s ?? 1, tr.s ?? 1);
            drawWord(c, w, 0, 0, size, anim === "highlight" && isHi(w) ? (col.markerText || "#111") : colr, anim === "highlight" && isHi(w) ? "none" : fx); c.restore(); }
        }
        xx += ww + sp; wi++;
      });
    });
    c.restore(); if (anim === "stamp" && t > st && t < st + .25) K.shake(4);
  };
  // eski funksiyalar uslubga bo'ysunadi: sarlavha → K.say, matnlar shrift va harflar holatini oladi
  const hl0 = K.headline, txt0 = K.txt, caps0 = K.caps;
  if (P.spec) {
    K.headline = (s, o = {}, c = ctx) => K.say(s, W / 2, o.y ?? K.L.titleY, { hi: o.hi, start: o.start, size: o.size, color: o.color, alpha: o.alpha, maxW: o.maxW }, c);
    K.txt = (s, x, y, size, o = {}, c) => txt0(caseOf(s), x, y, size, o, c);
    K.caps = (s, x, y, o = {}, c) => caps0(s, x, y, { color: C.gold, ...o }, c);
  }

  // ---------------- zarrachalar ----------------
  const FX = ["confetti", "sparks", "smoke", "rain", "snow", "dust", "bubbles", "stars", "hearts", "speedlines", "streaks", "fireflies", "leaves"];
  K.fxKinds = () => FX.slice();
  // K.fx(tur, {x, y, start, n, color, colors, spread, dur})
  K.fx = (kind, o = {}, c = ctx) => {
    const st = o.start ?? 0; if (t < st) return; const n = Math.round((o.n ?? 30) * (.5 + S.energy)), x0 = o.x ?? W / 2, y0 = o.y ?? H / 2, cols = o.colors || [o.color || C.accent, C.gold, "#ffffff", col.accent2 || "#ff6b9a"], lt = t - st;
    c.save();
    for (let i = 0; i < n; i++) { const r1 = rand(i * 3 + 1), r2 = rand(i * 7 + 2), r3 = rand(i * 11 + 5), cl = cols[i % cols.length];
      switch (kind) {
        case "confetti": { const q = lt / (o.dur || 2.4); if (q > 1) break; const a = -PI / 2 + (r1 - .5) * 2.2, v = u(600 + r2 * 900); const x = x0 + Math.cos(a) * v * q, y = y0 + Math.sin(a) * v * q + u(1400) * q * q;
          c.save(); c.translate(x, y); c.rotate(lt * (4 + r3 * 8)); c.scale(1, Math.cos(lt * 6 + i)); c.globalAlpha = 1 - q * q; c.fillStyle = cl; c.fillRect(-u(10), -u(5), u(20), u(10)); c.restore(); break; }
        case "sparks": { const q = lt / (o.dur || .9); if (q > 1) break; const a = r1 * PI * 2, v = u(200 + r2 * (o.spread || 500)), e = E.out(q); c.strokeStyle = cl; c.lineWidth = u(4); c.globalAlpha = 1 - q; c.lineCap = "round";
          c.beginPath(); c.moveTo(x0 + Math.cos(a) * v * e * .7, y0 + Math.sin(a) * v * e * .7); c.lineTo(x0 + Math.cos(a) * v * e, y0 + Math.sin(a) * v * e); c.stroke(); break; }
        case "smoke": { const q = (lt * .35 + r1) % 1, x = x0 + (r2 - .5) * u(160) + Math.sin(lt + i) * u(30) * q, y = y0 - q * u(500); c.globalAlpha = (1 - q) * .35; c.fillStyle = o.color || "#cfd3da"; c.beginPath(); c.arc(x, y, u(30 + q * 90), 0, 7); c.fill(); break; }
        case "rain": { const x = (r1 * W + lt * u(120)) % W, y = ((r2 + lt * (1.4 + r3)) % 1) * (H + u(80)) - u(40); c.strokeStyle = o.color || "rgba(180,210,255,.55)"; c.lineWidth = u(3); c.beginPath(); c.moveTo(x, y); c.lineTo(x - u(10), y + u(46)); c.stroke(); break; }
        case "snow": { const x = (r1 * W + Math.sin(lt * .8 + i) * u(40)) % W, y = ((r2 + lt * (.08 + r3 * .12)) % 1) * H; c.globalAlpha = .5 + r3 * .5; c.fillStyle = o.color || "#ffffff"; c.beginPath(); c.arc(x, y, u(3 + r3 * 6), 0, 7); c.fill(); break; }
        case "dust": { const x = (r1 * W + Math.sin(lt * .3 + i) * u(60)) % W, y = ((r2 - lt * (.01 + r3 * .02)) % 1 + 1) % 1 * H; c.globalAlpha = (.15 + .35 * Math.abs(Math.sin(lt * (1 + r3) + i))); c.fillStyle = o.color || C.gold; c.beginPath(); c.arc(x, y, u(2 + r3 * 4), 0, 7); c.fill(); break; }
        case "bubbles": { const q = (lt * (.12 + r3 * .1) + r1) % 1, x = x0 + (r2 - .5) * (o.spread ? u(o.spread) : W * .8) + Math.sin(lt * 2 + i) * u(16), y = (o.y ?? H) - q * (o.y ?? H) * 1.05; c.globalAlpha = .6 * (1 - q); c.strokeStyle = o.color || "#bfe8ff"; c.lineWidth = u(3); c.beginPath(); c.arc(x, y, u(8 + r3 * 24), 0, 7); c.stroke(); break; }
        case "stars": { const x = r1 * W, y = r2 * H, a = .3 + .7 * Math.abs(Math.sin(lt * (1 + r3 * 2) + i)); c.globalAlpha = a; c.fillStyle = o.color || "#ffffff"; const s = u(2 + r3 * 5); c.beginPath(); c.moveTo(x, y - s * 2); c.lineTo(x + s * .5, y - s * .5); c.lineTo(x + s * 2, y); c.lineTo(x + s * .5, y + s * .5); c.lineTo(x, y + s * 2); c.lineTo(x - s * .5, y + s * .5); c.lineTo(x - s * 2, y); c.lineTo(x - s * .5, y - s * .5); c.fill(); break; }
        case "hearts": { const q = (lt * .3 + r1) % 1, x = x0 + (r2 - .5) * u(o.spread || 500) + Math.sin(lt * 2 + i) * u(20), y = y0 - q * u(600); c.globalAlpha = 1 - q; c.save(); c.translate(x, y); c.scale(u(30 + r3 * 30), u(30 + r3 * 30)); SHAPES.heart(c, {}); c.fillStyle = o.color || "#ff5c7a"; c.fill(); c.restore(); break; }
        case "speedlines": { const a = r1 * PI * 2, r0 = Math.max(W, H) * (.35 + r2 * .2), len = Math.max(W, H) * (.25 + r3 * .3), fl = Math.abs(Math.sin(lt * 18 + i * 3)); c.globalAlpha = .25 + fl * .45; c.strokeStyle = o.color || "#ffffff"; c.lineWidth = u(2 + r3 * 5);
          c.beginPath(); c.moveTo(x0 + Math.cos(a) * r0, y0 + Math.sin(a) * r0); c.lineTo(x0 + Math.cos(a) * (r0 + len), y0 + Math.sin(a) * (r0 + len)); c.stroke(); break; }
        case "streaks": { const y = r1 * H, x = ((r2 + lt * (1.5 + r3 * 2)) % 1.4 - .2) * W, len = u(150 + r3 * 300); c.globalAlpha = .35; c.strokeStyle = o.color || "#ffffff"; c.lineWidth = u(2 + r3 * 3); c.beginPath(); c.moveTo(x, y); c.lineTo(x - len, y); c.stroke(); break; }
        case "fireflies": { const x = r1 * W + Math.sin(lt * (.5 + r3) + i) * u(80), y = r2 * H + Math.cos(lt * (.4 + r2) + i) * u(60), a = Math.max(0, Math.sin(lt * (1.5 + r3) + i * 2)); c.globalAlpha = a; c.fillStyle = o.color || "#fff2a8"; c.shadowColor = o.color || "#fff2a8"; c.shadowBlur = u(14); c.beginPath(); c.arc(x, y, u(4), 0, 7); c.fill(); break; }
        case "leaves": { const x = (r1 * W + lt * u(90) + Math.sin(lt + i) * u(50)) % W, y = ((r2 + lt * (.06 + r3 * .08)) % 1) * H; c.save(); c.translate(x, y); c.rotate(lt * (1 + r3) + i); c.fillStyle = cols[i % 2 ? 0 : 1]; c.beginPath(); c.ellipse(0, 0, u(16), u(7), 0, 0, 7); c.fill(); c.restore(); break; }
      } c.globalAlpha = 1; c.shadowBlur = 0; }
    c.restore();
  };

  // ---------------- kamera ----------------
  // ctx.save() ... ctx.restore() ichida chaqiriladi. kind: push | pull | panL | panR | tilt | orbit | handheld | punch | whip | dolly | still | "style"
  K.camera = (kind = "style", o = {}, c = ctx) => {
    if (kind === "style") kind = S.camera === "dynamic" ? ["push", "orbit", "panR", "pull", "dolly"][Math.floor(rand(o.seed || 1) * 5)] : S.camera;
    const cx = o.x ?? W / 2, cy = o.y ?? K.L.stageY, amt = o.amt ?? 1, q = E.inOut(K.p);
    let z = 1, dx = 0, dy = 0, r = 0;
    switch (kind) {
      case "push": z = 1 + .1 * amt * q; break; case "pull": z = 1.12 - .1 * amt * q; break; case "panL": dx = lerp(60, -60, q) * amt; z = 1.08; break; case "panR": dx = lerp(-60, 60, q) * amt; z = 1.08; break;
      case "tilt": dy = lerp(50, -50, q) * amt; z = 1.08; break; case "orbit": r = lerp(-.025, .025, q) * amt; z = 1.06 + .04 * q; break;
      case "dolly": z = 1 + .14 * amt * E.inOut(seg(0, d)); dx = Math.sin(t * .4) * 20; break;
      case "punch": { const at = o.at ?? d * .4, k = seg(at, at + .12) - seg(at + .12, at + .6); z = 1 + .12 * amt * Math.max(0, k); break; }
      case "whip": { const k = 1 - E.out(seg(0, .35)); dx = k * 900 * (o.dir || 1); break; }
      case "handheld": break; case "still": default: break;
    }
    if (kind === "handheld" || S.camera === "handheld") { dx += (Math.sin(t * 1.3) + Math.sin(t * 2.9) * .5) * 6 * amt; dy += (Math.cos(t * 1.7) + Math.sin(t * 3.7) * .4) * 5 * amt; r += Math.sin(t * .9) * .004 * amt; }
    c.translate(cx + u(dx), cy + u(dy)); c.rotate(r); c.scale(z, z); c.translate(-cx, -cy);
  };
  const cam0 = K.cam;
  if (P.spec) K.cam = (z = 1.06, cx = W / 2, cy = K.L.stageY, c = ctx) => { if (S.camera === "still") return; if (S.camera === "push" || !S.camera) return cam0(z, cx, cy, c); K.camera("style", { x: cx, y: cy, amt: Math.max(.6, (z - 1) / .08) }, c); };

  // ---------------- fon (uslub turi) ----------------
  const bgCols = () => (col.bg && col.bg.length >= 2 ? col.bg : C.sky);
  const BG = {
    glow: (c, o) => { const b = o.colors || bgCols(), g = c.createRadialGradient(W / 2, H * .45, 0, W / 2, H * .45, Math.max(W, H) * .75); g.addColorStop(0, b[b.length - 1]); g.addColorStop(1, b[0]); c.fillStyle = g; c.fillRect(0, 0, W, H); },
    gradient: (c, o) => { const b = o.colors || bgCols(), g = c.createLinearGradient(0, 0, W * .3, H); b.forEach((x, i) => g.addColorStop(i / Math.max(1, b.length - 1), x)); c.fillStyle = g; c.fillRect(0, 0, W, H); },
    solid: (c, o) => { c.fillStyle = (o.colors || bgCols())[1] || bgCols()[0]; c.fillRect(0, 0, W, H); },
    vignette: (c, o) => K.vbg({ colors: [(o.colors || bgCols())[2] || bgCols()[1], (o.colors || bgCols())[0]], vig: .62 }, c),
    grid: (c, o) => { BG.gradient(c, o); c.save(); c.strokeStyle = hexA(col.line || "#ffffff", .07); c.lineWidth = u(1.5); const s = u(80), off = (t * u(14)) % s; for (let x = -s + off; x < W + s; x += s) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = -s + off * .5; y < H + s; y += s) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.restore(); },
    dots: (c, o) => { BG.solid(c, o); c.save(); c.fillStyle = hexA(col.line || "#ffffff", .09); const s = u(46); for (let y = 0; y < H + s; y += s) for (let x = ((y / s) % 2) * s / 2; x < W + s; x += s) { c.beginPath(); c.arc(x, y + (t * u(10)) % s, u(5), 0, 7); c.fill(); } c.restore(); },
    stripes: (c, o) => { BG.solid(c, o); c.save(); c.fillStyle = hexA(col.line || "#ffffff", .06); const s = u(90), off = (t * u(30)) % (s * 2); c.translate(W / 2, H / 2); c.rotate(-.5); for (let x = -Math.max(W, H) * 1.5 + off; x < Math.max(W, H) * 1.5; x += s * 2) c.fillRect(x, -Math.max(W, H) * 1.5, s, Math.max(W, H) * 3); c.restore(); },
    rays: (c, o) => { BG.glow(c, o); c.save(); c.translate(W / 2, H * .45); c.rotate(t * .08); c.fillStyle = hexA(col.line || "#ffffff", .06); const R = Math.max(W, H); for (let i = 0; i < 18; i++) { c.rotate(PI * 2 / 18); c.beginPath(); c.moveTo(0, 0); c.lineTo(R, -R * .09); c.lineTo(R, R * .09); c.closePath(); c.fill(); } c.restore(); },
    paper: (c, o) => { const b = o.colors || bgCols(); c.fillStyle = b[b.length - 1]; c.fillRect(0, 0, W, H); c.save(); for (let i = 0; i < 260; i++) { c.globalAlpha = .04 + rand(i + 1) * .05; c.fillStyle = i % 3 ? b[0] : "#ffffff"; c.beginPath(); c.ellipse(rand(i + 3) * W, rand(i + 7) * H, u(2 + rand(i) * 40), u(1 + rand(i + 9) * 3), rand(i + 2) * PI, 0, 7); c.fill(); } c.restore(); },
    bokeh: (c, o) => { BG.glow(c, o); c.save(); for (let i = 0; i < 28; i++) { const r = u(20 + rand(i * 7) * 80), x = (rand(i) * W + Math.sin(t * .25 + i) * u(40)), y = (rand(i + 50) * H + Math.cos(t * .2 + i) * u(30)); c.globalAlpha = .06 + rand(i + 9) * .1; c.fillStyle = i % 3 ? C.accent : C.gold; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } c.restore(); },
    waves: (c, o) => { const b = o.colors || bgCols(); BG.gradient(c, o); c.save(); for (let k = 0; k < 4; k++) { c.globalAlpha = .12 + k * .04; c.fillStyle = b[k % b.length]; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += u(20)) c.lineTo(x, H * (.55 + k * .1) + Math.sin(x / W * PI * 2 * (1 + k * .3) + t * (.5 + k * .2)) * u(40)); c.lineTo(W, H); c.closePath(); c.fill(); } c.restore(); },
    sky: (c, o) => { const b = o.colors || bgCols(), g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, b[0]); g.addColorStop(.7, b[1] || b[0]); g.addColorStop(1, b[2] || b[1] || b[0]); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.save(); c.fillStyle = "rgba(255,255,255,.18)"; for (let i = 0; i < 6; i++) { const x = ((rand(i) * W + t * u(12 + i * 4)) % (W + u(400))) - u(200), y = rand(i + 9) * H * .5; for (const [dx, dy, r] of [[0, 0, 60], [55, -18, 50], [-55, -10, 45], [100, 6, 38]]) { c.beginPath(); c.arc(x + u(dx), y + u(dy), u(r), 0, 7); c.fill(); } } c.restore(); },
    comic: (c, o) => { BG.rays(c, o); c.save(); c.fillStyle = hexA("#000000", .08); const s = u(22); for (let y = 0; y < H; y += s) for (let x = (y / s % 2) * s / 2; x < W; x += s) { const dd = Math.hypot(x - W / 2, y - H * .45) / Math.max(W, H); c.beginPath(); c.arc(x, y, s * .4 * dd, 0, 7); c.fill(); } c.restore(); }
  };
  K.bgKinds = () => ["pro", ...Object.keys(BG)];
  const bg0 = K.bg;
  // K.bg({type, colors, glow, grid:false}) — uslubdagi fon turi (o.type bilan almashtirish mumkin)
  K.bg = (o = {}, c = ctx) => {
    const type = o.type || S.bg;
    if (type === "pro" || !BG[type]) bg0({ ...o, top: o.top || bgCols()[0], mid: o.mid || bgCols()[1] }, c); else BG[type](c, o);
    if (S.texture > 0) { c.save(); c.globalAlpha = .03 + S.texture * .08; for (let i = 0; i < 220; i++) { c.fillStyle = i % 2 ? "#fff" : "#000"; const s = (1 + rand(i + 3) * 2.2) * U; c.fillRect(rand(i + 11) * W, rand(i + 29) * H, s, s); } c.restore(); }
    if (type !== "pro" && type !== "vignette" && S.vignette > 0) { const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .78); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, `rgba(0,0,0,${S.vignette * .7})`); c.fillStyle = v; c.fillRect(0, 0, W, H); }
  };
  // eski "vbg" ham uslub ranglarini oladi (tone berilmasa)
  const vbg0 = K.vbg; K.vbg = (o = {}, c = ctx) => (!P.spec || o.colors || o.force) ? vbg0(o, c) : K.bg({}, c);   // foydalanuvchi uslubida fon har doim uslubdan

  // ---------------- qahramon ----------------
  // K.hero(x, y, size, {mood, pose, talk, look, start, enter, acc, flip, color, arms}) — uslubdagi qahramon turi:
  // face (dumaloq yuz) | blob (rangli jonzot) | person (yassi odam) | stick (cho'p odam) | none
  const POSE2ARMS = { stand: "down", wave: "wave", point: "point", think: "chin", cheer: "up", shrug: "shrug", hips: "hips", walk: "swing", run: "swing", shock: "up" };
  K.hero = (x, y, size = 520, o = {}, c = ctx) => {
    const kind = o.kind || S.character; if (kind === "none") return;
    const tr = o.start != null ? K.enter(o.enter || "pop", o.start, .5) : {}, mood = o.mood || "neutral";
    const m1 = Array.isArray(mood) ? (mood.filter(m => t >= m[0]).pop() || mood[0])[1] : mood;
    K.apply(tr, x, y, cc => {
      if (kind === "person") { K.icon("person", x, y, size * 1.05, { pose: o.pose || ({ happy: "cheer", laugh: "cheer", shock: "shrug", think: "think", sad: "stand" }[m1] || "stand"), mood: m1 === "sad" || m1 === "cry" ? "sad" : m1 === "shock" ? "shock" : null, color: o.color || C.accent, flip: o.flip }); return; }
      if (kind === "stick") { const pz = o.pose || ({ happy: "cheer", laugh: "cheer", shock: "shock", think: "think", sad: "stand", angry: "point" }[m1] || "stand"); K.stick(x, y + u(size * .5), size, pz, { mood: m1 === "sad" || m1 === "cry" ? "sad" : m1 === "happy" || m1 === "laugh" ? "happy" : "neutral", dir: o.flip ? -1 : 1, color: o.color || col.char, rimColor: col.line }); return; }
      const blob = kind === "blob", arms = o.arms || POSE2ARMS[o.pose] || (m1 === "shock" ? "up" : m1 === "think" ? "chin" : m1 === "happy" || m1 === "laugh" ? "wave" : null);
      if (arms && o.arms !== false) drawArms(cc, x, y, size, arms, blob ? (o.color || col.char || C.accent) : (col.char || "#0b0b0e"), col.line || "#f3d9a8", blob);
      K.mface(x, y, size, { mood, talk: o.talk, look: o.look, acc: o.acc, flip: o.flip, tilt: o.tilt, shake: o.shake, phase: o.phase, still: o.still,
        fill: blob ? (o.color || col.char || C.accent) : col.char, ring: blob ? (col.line || "rgba(0,0,0,.35)") : (o.ring || col.line), eye: col.eye, blob });
    }, c);
  };
  function drawArms(c, x, y, size, kind, fill, line, blob) {
    const r = u(size) / 2, sw = Math.sin(t * 2.2), w = r * .16;
    const arm = (side, a1, a2) => { c.save(); c.translate(x + side * r * .86, y + r * .25); c.rotate(side * a1); c.strokeStyle = blob ? fill : line; c.lineWidth = w; c.lineCap = "round"; c.beginPath(); c.moveTo(0, 0);
      const ex = side * Math.sin(a2) * r * .2; c.quadraticCurveTo(side * r * .25, r * .25, side * r * .1 + ex, r * .55); c.stroke(); c.fillStyle = blob ? fill : line; c.beginPath(); c.arc(side * r * .1 + ex, r * .55, w * .75, 0, 7); c.fill(); c.restore(); };
    const A = { down: [[-.2, 0], [-.2, 0]], wave: [[-.2, 0], [-2.6 + Math.sin(t * 9) * .35, 0]], up: [[-2.5 + sw * .1, 0], [-2.5 - sw * .1, 0]], point: [[-.2, 0], [-1.6, 0]],
      chin: [[-.2, 0], [-2.2, 0]], shrug: [[-1.1, 0], [-1.1, 0]], hips: [[.9, 0], [.9, 0]], swing: [[sw * .6 - .2, 0], [-sw * .6 - .2, 0]] }[kind] || [[-.2, 0], [-.2, 0]];
    arm(-1, A[0][0], A[0][1]); arm(1, A[1][0], A[1][1]);
  }

  // ---------------- tayyor kompozitsiyalar (andozalar uslubga mos) ----------------
  // har sahna boshqacha ko'rinsin: kirish turi, kamera, joylashuv — sahna "seed"idan
  K.vary = (n, salt = 0) => Math.floor(rand(salt * 31 + 7) * n);
};
