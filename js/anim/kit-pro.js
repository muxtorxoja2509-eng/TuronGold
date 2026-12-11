// AI Animatsiya — "Pro" qatlam (2026-12-01). sandbox-worker.js boshida importScripts bilan yuklanadi (keyin importScripts o'chiriladi).
// Maqsad: AI har sahnani cho'p odam va qutilardan noldan yig'masin — tayyor, puxta chizilgan buyumlar, 9:16/16:9 ga mos joylashuv,
// aniq (xira emas) matn va tayyor harakatlar bilan "Claude Code darajasidagi" sahnalar bir necha qatorda yozilsin.
// Hamma narsa deterministik: bir xil K.t → bir xil kadr. O'lchamlar 1080 asosida (U bilan avtomatik kattalashadi).
"use strict";
self.addPro = function addPro(K, ctx) {
  const { W, H, U, t, d, clamp, lerp, easeOut, back, seg, rand } = K, P = K.pal;
  const portrait = H > W * 1.1;
  // ---------- ranglar (uslubdan + ma'noli ranglar) ----------
  const C = K.C = { accent: P.accent, gold: "#ffc94d", ok: "#3ddc97", bad: "#ff5470", text: "#ffffff", muted: "rgba(225,235,255,.72)", ink: "#0a1020",
    panel: "rgba(255,255,255,.07)", line: "rgba(255,255,255,.16)", glow: P.glow, sky: P.sky };
  // ---------- joylashuv: kadr zonalari (9:16 da sahna o'rtada va katta, 16:9 da keng) ----------
  K.L = portrait
    ? { portrait, cx: W / 2, titleY: H * .15, stageY: H * .47, stageH: H * .46, stageW: W * .92, groundY: H * .66, captionY: H * .82, s: W / 1080 }
    : { portrait, cx: W / 2, titleY: H * .14, stageY: H * .55, stageH: H * .62, stageW: W * .8, groundY: H * .8, captionY: H * .9, s: H / 1080 };
  K.S = (v) => v * U * (portrait ? 1.25 : 1);   // sahna buyumlari o'lchami: tik videoda kattaroq
  // ---------- vaqt yordamchilari ----------
  K.pop = (start = 0, dur = .45) => back(seg(start, start + dur));      // 0 → 1 (biroz sakrab)
  K.fade = (start = 0, dur = .35) => easeOut(seg(start, start + dur));
  K.out = (end = d, dur = .3) => 1 - easeOut(seg(end - dur, end));       // sahna oxirida yo'qolish
  // ---------- fon: chuqur gradient + mayda to'r + suzuvchi yorug' nuqtalar ----------
  K.bg = (o = {}, c = ctx) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, o.top || C.sky[0]); g.addColorStop(.55, o.mid || C.sky[1]); g.addColorStop(1, o.bottom || C.sky[0]);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const rg = c.createRadialGradient(W / 2, H * .45, 0, W / 2, H * .45, Math.max(W, H) * .6); rg.addColorStop(0, hexA(o.glow || C.accent, .22)); rg.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = rg; c.fillRect(0, 0, W, H);
    if (o.grid !== false) { c.save(); c.strokeStyle = "rgba(255,255,255,.045)"; c.lineWidth = 1.2 * U; const step = 90 * U, off = (t * 12 * U) % step;
      for (let x = -step + off; x < W + step; x += step) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
      for (let y = -step + off * .5; y < H + step; y += step) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.restore(); }
    if (o.bokeh !== false) { c.save(); for (let i = 0; i < 26; i++) { const r = (6 + rand(i * 7) * 26) * U, x = (rand(i) * W + Math.sin(t * .3 + i) * 30 * U) % W, y = (rand(i + 50) * H - t * (8 + rand(i) * 18) * U + H * 10) % H;
      c.fillStyle = hexA(i % 3 ? C.accent : C.gold, .05 + rand(i + 9) * .08); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } c.restore(); }
    const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .4, W / 2, H / 2, Math.max(W, H) * .78); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.55)");
    c.fillStyle = v; c.fillRect(0, 0, W, H);
  };
  // ---------- matn: aniq, qalin, o'qiladigan (glow emas — qattiq soya) ----------
  const font = (size, w = 900) => `${w} ${size}px ${K.fontFam || 'Montserrat, "Segoe UI", sans-serif'}`;   // uslub shrifti (kit-motion) bo'lsa o'sha
  const fit = (c, s, size, maxW, w) => { c.font = font(size, w); const m = c.measureText(s).width; return m > maxW ? size * maxW / m : size; };
  K.txt = (s, x, y, size = 64, o = {}, c = ctx) => {
    s = String(s); c.save(); const sz = fit(c, s, size * U, o.maxW || W * .9, o.weight || 900); c.font = font(sz, o.weight || 900);
    c.textAlign = o.align || "center"; c.textBaseline = "middle"; c.globalAlpha = o.alpha ?? 1;
    if (o.shadow !== false) { c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = 10 * U; c.shadowOffsetY = 4 * U; }
    if (o.stroke) { c.lineJoin = "round"; c.lineWidth = sz * .14; c.strokeStyle = o.stroke; c.strokeText(s, x, y); }
    c.fillStyle = o.color || C.text; c.fillText(s, x, y); c.restore(); return sz;
  };
  // Sarlavha: so'zlar ketma-ket "sakrab" chiqadi. o.hi — ajratib ko'rsatiladigan so'zlar (sariq)
  K.headline = (s, o = {}, c = ctx) => {
    const words = String(s).split(/\s+/).filter(Boolean), y = o.y ?? K.L.titleY, st = o.start ?? .05, size0 = (o.size || (portrait ? 86 : 78)) * U;
    c.save(); let size = size0; c.font = font(size); const maxW = o.maxW || W * .88;
    // ikki qatorga bo'lish (kerak bo'lsa)
    let lines = [words.join(" ")]; if (c.measureText(lines[0]).width > maxW && words.length > 1) { let best = 1, bd = 1e9; for (let k = 1; k < words.length; k++) { const a = c.measureText(words.slice(0, k).join(" ")).width, b = c.measureText(words.slice(k).join(" ")).width, m = Math.max(a, b); if (m < bd) { bd = m; best = k; } } lines = [words.slice(0, best).join(" "), words.slice(best).join(" ")]; }
    const widest = Math.max(...lines.map(l => c.measureText(l).width)); if (widest > maxW) size *= maxW / widest; c.font = font(size);
    let wi = 0; const lh = size * 1.12, y0 = y - (lines.length - 1) * lh / 2;
    lines.forEach((ln, li) => { const ws = ln.split(" "), total = c.measureText(ln).width; let x = W / 2 - total / 2;
      ws.forEach(w => { const p = back(seg(st + wi * .09, st + wi * .09 + .4)), ww = c.measureText(w).width, hi = (o.hi || []).some(h => w.toLowerCase().includes(String(h).toLowerCase()));
        if (p > 0) { c.save(); c.translate(x + ww / 2, y0 + li * lh + (1 - Math.min(1, p)) * 40 * U); c.scale(.6 + .4 * Math.min(p, 1.2), .6 + .4 * Math.min(p, 1.2)); c.globalAlpha = clamp(p) * (o.alpha ?? 1);
          c.textAlign = "center"; c.textBaseline = "middle"; c.shadowColor = "rgba(0,0,0,.6)"; c.shadowBlur = 12 * U; c.shadowOffsetY = 5 * U;
          c.fillStyle = hi ? C.gold : (o.color || C.text); c.fillText(w, 0, 0); c.restore(); }
        x += ww + c.measureText(" ").width; wi++; }); });
    c.restore();
  };
  // Yorliq (pill): rangli fon ustida qisqa matn
  K.pill = (s, x, y, o = {}, c = ctx) => {
    const p = o.start != null ? K.pop(o.start) : 1; if (p <= 0) return; s = String(s); c.save(); const size = (o.size || 44) * U; c.font = font(size, 800);
    const w = c.measureText(s).width + size * 1.1, h = size * 1.7; c.translate(x, y); c.scale(Math.min(p, 1.15), Math.min(p, 1.15)); c.globalAlpha = clamp(p);
    c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = 18 * U; c.shadowOffsetY = 6 * U; c.fillStyle = o.bg || C.gold; rr(c, -w / 2, -h / 2, w, h, h / 2); c.fill();
    c.shadowColor = "transparent"; c.fillStyle = o.color || C.ink; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(s, 0, size * .04); c.restore();
  };
  // Katta raqam sanab chiqadi. o.year — minglik ajratgichsiz (1887), o.dec — kasr, o.suffix/prefix
  K.num = (to, o = {}, c = ctx) => {
    const from = o.from ?? 0, st = o.start ?? 0, en = o.end ?? st + Math.min(1.6, d * .6), p = easeOut(seg(st, en)), v = lerp(from, to, p);
    const s = o.year ? String(Math.round(v)) : v.toLocaleString("en-US", { minimumFractionDigits: o.dec || 0, maximumFractionDigits: o.dec || 0 }).replace(/,/g, " ");
    if (seg(st - .01, st) <= 0 && st > 0) return;
    const pop = 1 + (p >= 1 ? .06 * Math.max(0, 1 - (t - en) * 4) : 0);
    c.save(); c.translate(o.x ?? W / 2, o.y ?? K.L.stageY); c.scale(pop, pop);
    K.txt((o.prefix || "") + s + (o.suffix || ""), 0, 0, o.size || 150, { color: o.color || C.text, maxW: o.maxW || W * .9 }, c); c.restore();
  };
  // ---------- harakatlar ----------
  // Markazdan tarqaluvchi halqalar (to'lqin, signal, tosh tashlangan ko'l)
  K.ripple = (x, y, o = {}, c = ctx) => {
    const n = o.n || 4, R = (o.r || 420) * U, sp = o.speed || .55, st = o.start ?? 0; if (t < st) return;
    c.save(); c.lineWidth = (o.width || 5) * U; c.strokeStyle = o.color || C.accent;
    if (o.flat) { c.translate(x, y); c.scale(1, o.flat); c.translate(-x, -y); }
    for (let i = 0; i < n; i++) { const ph = ((t - st) * sp + i / n) % 1, r = R * ph; c.globalAlpha = (1 - ph) * (o.alpha ?? .9); c.beginPath(); c.arc(x, y, Math.max(1, r), o.a0 ?? 0, o.a1 ?? Math.PI * 2); c.stroke(); }
    c.restore();
  };
  // Harakatlanuvchi sinusoida (to'lqin). o.freq — to'lqinlar soni, o.p — chizilish ulushi, o.chirp — chastota oshib boradi
  K.sine = (x, y, w, o = {}, c = ctx) => {
    const amp = (o.amp || 70) * U, f = o.freq || 3, sp = o.speed ?? 1.2, p = o.p ?? easeOut(seg(o.start ?? 0, (o.start ?? 0) + .9)); if (p <= 0) return;
    c.save(); c.lineWidth = (o.width || 7) * U; c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = o.color || C.accent; c.shadowColor = o.color || C.accent; c.shadowBlur = 16 * U;
    c.beginPath(); const N = 140; for (let i = 0; i <= N * p; i++) { const u = i / N, ff = o.chirp ? f * (1 + u * o.chirp) : f, yy = y + Math.sin(u * Math.PI * 2 * ff - t * sp * Math.PI * 2) * amp * (o.decay ? Math.exp(-u * o.decay) : 1); i ? c.lineTo(x + u * w, yy) : c.moveTo(x + u * w, yy); }
    c.stroke(); c.restore();
  };
  // Ma'lumot oqimi: chiziq bo'ylab yuguruvchi nuqtalar/raqamlar (paketlar)
  K.beam = (x1, y1, x2, y2, o = {}, c = ctx) => {
    const p = o.p ?? easeOut(seg(o.start ?? 0, (o.start ?? 0) + .6)); if (p <= 0) return; c.save();
    c.strokeStyle = hexA(o.color || C.accent, .35); c.lineWidth = (o.width || 4) * U; c.setLineDash([14 * U, 12 * U]); c.lineDashOffset = -t * 80 * U;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(lerp(x1, x2, p), lerp(y1, y2, p)); c.stroke(); c.setLineDash([]);
    const n = o.n || 5; for (let i = 0; i < n; i++) { const u = ((t * (o.speed || .6) + i / n) % 1); if (u > p) continue; const px = lerp(x1, x2, u), py = lerp(y1, y2, u);
      if (o.bits) { K.txt(rand(i + Math.floor(t * 2)) > .5 ? "1" : "0", px, py, o.bitSize || 46, { color: o.color || C.gold, shadow: false }, c); }
      else { c.fillStyle = o.color || C.accent; c.shadowColor = o.color || C.accent; c.shadowBlur = 14 * U; c.beginPath(); c.arc(px, py, (o.dot || 9) * U, 0, 7); c.fill(); } }
    c.restore();
  };
  // Kamera: sekin yaqinlashish va siljish (ctx.save() ... ctx.restore() ichida)
  K.cam = (z = 1.06, cx = W / 2, cy = K.L.stageY, c = ctx) => { const k = lerp(1, z, K.ease(K.p)); c.translate(cx, cy); c.scale(k, k); c.translate(-cx, -cy); };
  // Panel (shisha karta)
  K.card = (x, y, w, h, o = {}, c = ctx) => { const p = o.start != null ? K.pop(o.start) : 1; if (p <= 0) return; c.save(); c.translate(x, y); c.scale(Math.min(p, 1.08), Math.min(p, 1.08)); c.globalAlpha = clamp(p);
    c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 30 * U; c.shadowOffsetY = 10 * U; c.fillStyle = o.fill || "rgba(18,28,58,.82)"; rr(c, -w / 2, -h / 2, w, h, (o.r ?? 28) * U); c.fill();
    c.shadowColor = "transparent"; c.strokeStyle = o.line || C.line; c.lineWidth = 2 * U; c.stroke(); c.restore(); };
  // ---------- ikonkalar: puxta chizilgan buyumlar. x,y — markazi, size — balandligi (px, 1080 asosida) ----------
  K.icon = (name, x, y, size = 300, o = {}, c = ctx) => {
    const f = ICONS[name]; if (!f) return false; const p = o.start != null ? K.pop(o.start, o.dur || .5) : 1; if (p <= 0) return true;
    const s = size * U; c.save(); c.translate(x, y + (o.float ? Math.sin(t * 1.6 + (o.phase || 0)) * 8 * U : 0)); if (o.rot) c.rotate(o.rot); c.scale(s * Math.min(p, 1.1) * (o.flip ? -1 : 1), s * Math.min(p, 1.1));
    c.globalAlpha = clamp(p) * (o.alpha ?? 1); f(c, o, s); c.restore(); return true;
  };
  K.icons = () => Object.keys(ICONS);
  const lw = (c, s, px) => { c.lineWidth = px / s * U; };   // chiziq qalinligi px da
  const ICONS = {
    router: (c, o, s) => { // yassi router: korpus, 3 antenna, miltillovchi chiroqlar
      shadow(c, 0, .5, .62, .07);
      for (const [ax, ang] of [[-.36, -.25], [0, 0], [.36, .25]]) { c.save(); c.translate(ax, -.02); c.rotate(ang + Math.sin(t * 1.2 + ax * 5) * .02); grad(c, -.035, -.62, .07, .62, "#3b4a6b", "#1b243a"); rr(c, -.035, -.62, .07, .62, .035); c.fill(); c.restore(); }
      grad(c, -.6, 0, 1.2, .38, "#2c3a5c", "#111a2e"); rr(c, -.6, 0, 1.2, .38, .09); c.fill();
      c.strokeStyle = "rgba(255,255,255,.18)"; lw(c, s, 2); c.beginPath(); c.moveTo(-.52, .03); c.lineTo(.52, .03); c.stroke();
      for (let i = 0; i < 5; i++) { const on = Math.sin(t * (3 + i) + i * 2) > -.2 || i === 0; c.fillStyle = on ? (i === 0 ? C.ok : C.accent) : "rgba(255,255,255,.12)"; if (on) { c.shadowColor = c.fillStyle; c.shadowBlur = 10 * U; } c.beginPath(); c.arc(-.36 + i * .18, .2, .028, 0, 7); c.fill(); c.shadowBlur = 0; }
      if (o.waves !== false) { c.save(); c.strokeStyle = C.accent; for (let i = 0; i < 3; i++) { const ph = (t * .8 + i / 3) % 1; c.globalAlpha = (1 - ph) * .9; lw(c, s, 6); c.beginPath(); c.arc(0, -.68, .12 + ph * .55, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); } c.restore(); }
    },
    phone: (c, o, s) => { // smartfon: ramka, ekran, holat qatori
      shadow(c, 0, .52, .32, .05);
      grad(c, -.27, -.5, .54, 1, "#2a3247", "#0d111c"); rr(c, -.27, -.5, .54, 1, .07); c.fill();
      const sg = c.createLinearGradient(0, -.46, 0, .46); sg.addColorStop(0, o.screen1 || "#1e5bd8"); sg.addColorStop(1, o.screen2 || "#0b2a6e"); c.fillStyle = sg; rr(c, -.245, -.465, .49, .93, .05); c.fill();
      c.fillStyle = "#0d111c"; rr(c, -.07, -.455, .14, .035, .017); c.fill();
      wifiGlyph(c, .15, -.39, .07, o.bars ?? 3);
      const sc = o.show || "app";
      if (sc === "play") { c.fillStyle = "rgba(255,255,255,.9)"; c.beginPath(); c.moveTo(-.07, -.1); c.lineTo(.1, 0); c.lineTo(-.07, .1); c.fill(); c.strokeStyle = "rgba(255,255,255,.5)"; lw(c, s, 3); c.beginPath(); c.arc(0, 0, .16, 0, 7); c.stroke();
        c.fillStyle = "rgba(255,255,255,.25)"; rr(c, -.2, .3, .4, .025, .012); c.fill(); c.fillStyle = C.gold; rr(c, -.2, .3, .4 * ((t * .3) % 1), .025, .012); c.fill(); }
      else if (sc === "load") { c.strokeStyle = "rgba(255,255,255,.9)"; lw(c, s, 6); c.lineCap = "round"; c.beginPath(); c.arc(0, 0, .1, t * 6, t * 6 + 4.2); c.stroke(); }
      else if (sc === "bits") { for (let r = 0; r < 7; r++) for (let k = 0; k < 4; k++) { c.fillStyle = hexA(C.gold, .4 + .6 * rand(r * 5 + k + Math.floor(t * 4))); c.font = font(.075); c.textAlign = "center"; c.fillText(rand(r * 9 + k + Math.floor(t * 3)) > .5 ? "1" : "0", -.15 + k * .1, -.25 + r * .1); } }
      else { for (let i = 0; i < 4; i++) { c.fillStyle = "rgba(255,255,255," + (i ? .18 : .32) + ")"; rr(c, -.2, -.28 + i * .15, .4, .11, .025); c.fill(); } }
    },
    laptop: (c, o, s) => { shadow(c, 0, .36, .7, .06); grad(c, -.55, -.42, 1.1, .7, "#2a3247", "#0d111c"); rr(c, -.55, -.42, 1.1, .7, .04); c.fill();
      const sg = c.createLinearGradient(0, -.38, 0, .24); sg.addColorStop(0, "#1e5bd8"); sg.addColorStop(1, "#0b2a6e"); c.fillStyle = sg; rr(c, -.51, -.38, 1.02, .62, .02); c.fill();
      grad(c, -.68, .28, 1.36, .08, "#5b6785", "#2a3247"); c.beginPath(); c.moveTo(-.62, .28); c.lineTo(.62, .28); c.lineTo(.7, .36); c.lineTo(-.7, .36); c.closePath(); c.fill(); wifiGlyph(c, .4, -.3, .08, 3); },
    wifi: (c, o, s) => { const lit = o.level ?? 3; c.lineCap = "round"; for (let i = 0; i < 3; i++) { const on = i < lit; c.strokeStyle = on ? (o.color || C.accent) : "rgba(255,255,255,.15)"; if (on) { c.shadowColor = c.strokeStyle; c.shadowBlur = 18 * U; } lw(c, s, Math.max(8, s * .09)); c.beginPath(); c.arc(0, .32, .22 + i * .2, Math.PI * 1.25, Math.PI * 1.75); c.stroke(); c.shadowBlur = 0; }
      c.fillStyle = o.color || C.accent; c.beginPath(); c.arc(0, .3, .07, 0, 7); c.fill(); },
    wall: (c, o, s) => { // g'isht devor (tik)
      const w = .5, h = 1; c.save(); rr(c, -w / 2, -h / 2, w, h, .02); c.clip(); c.fillStyle = "#5a2b22"; c.fillRect(-w / 2, -h / 2, w, h);
      const bh = .1, bw = .22; for (let r = 0; r < 11; r++) for (let k = -1; k < 3; k++) { const bx = -w / 2 + k * bw + (r % 2 ? bw / 2 : 0), by = -h / 2 + r * bh; const v = rand(r * 7 + k * 3); c.fillStyle = `rgb(${150 + v * 40},${70 + v * 22},${52 + v * 14})`; rr(c, bx + .008, by + .008, bw - .016, bh - .016, .01); c.fill(); }
      const sg = c.createLinearGradient(-w / 2, 0, w / 2, 0); sg.addColorStop(0, "rgba(0,0,0,.35)"); sg.addColorStop(.5, "rgba(0,0,0,0)"); sg.addColorStop(1, "rgba(0,0,0,.45)"); c.fillStyle = sg; c.fillRect(-w / 2, -h / 2, w, h); c.restore(); },
    microwave: (c, o, s) => { shadow(c, 0, .33, .62, .05); grad(c, -.6, -.32, 1.2, .64, "#e8ecf3", "#9aa4b8"); rr(c, -.6, -.32, 1.2, .64, .06); c.fill();
      c.fillStyle = "#151b2b"; rr(c, -.52, -.24, .76, .48, .04); c.fill(); if (o.on) { const gl = c.createRadialGradient(-.14, 0, 0, -.14, 0, .4); gl.addColorStop(0, "rgba(255,200,90,.85)"); gl.addColorStop(1, "rgba(255,140,40,.05)"); c.fillStyle = gl; rr(c, -.52, -.24, .76, .48, .04); c.fill(); c.save(); c.translate(-.14, .12); c.scale(1, .3); c.strokeStyle = "rgba(255,255,255,.5)"; lw(c, s, 3); c.beginPath(); c.arc(0, 0, .22, t * 3, t * 3 + 5); c.stroke(); c.restore(); }
      c.fillStyle = "#2b3247"; rr(c, .3, -.24, .22, .48, .03); c.fill(); for (let i = 0; i < 3; i++) { c.fillStyle = i === 0 ? (o.on ? C.ok : "#56607a") : "#56607a"; c.beginPath(); c.arc(.41, -.13 + i * .12, .035, 0, 7); c.fill(); } },
    truck: (c, o, s) => { const rot = t * (o.speed ?? 6); shadow(c, 0, .26, .75, .05);
      grad(c, -.75, -.42, 1.05, .56, "#f2f4f8", "#b6bfd0"); rr(c, -.75, -.42, 1.05, .56, .04); c.fill(); c.fillStyle = o.color || C.accent; c.fillRect(-.75, -.12, 1.05, .07);
      grad(c, .32, -.32, .42, .46, o.color || C.accent, "#1a3f9a"); c.beginPath(); c.moveTo(.32, -.32); c.lineTo(.6, -.32); c.lineTo(.74, -.08); c.lineTo(.74, .14); c.lineTo(.32, .14); c.closePath(); c.fill();
      c.fillStyle = "#cfe6ff"; c.beginPath(); c.moveTo(.4, -.26); c.lineTo(.58, -.26); c.lineTo(.67, -.1); c.lineTo(.4, -.1); c.closePath(); c.fill();
      for (const wx of [-.52, -.2, .55]) wheel(c, wx, .18, .11, rot); },
    car: (c, o, s) => { const rot = t * (o.speed ?? 10); shadow(c, 0, .2, .6, .05); grad(c, -.6, -.12, 1.2, .28, o.color || "#ff5470", "#a8243f"); rr(c, -.6, -.12, 1.2, .28, .1); c.fill();
      c.fillStyle = o.color || "#ff5470"; c.beginPath(); c.moveTo(-.34, -.12); c.quadraticCurveTo(-.2, -.4, .05, -.4); c.quadraticCurveTo(.3, -.4, .38, -.12); c.closePath(); c.fill();
      c.fillStyle = "#cfe6ff"; c.beginPath(); c.moveTo(-.26, -.13); c.quadraticCurveTo(-.16, -.34, .0, -.34); c.lineTo(0, -.13); c.closePath(); c.fill(); c.beginPath(); c.moveTo(.05, -.13); c.lineTo(.05, -.34); c.quadraticCurveTo(.24, -.34, .3, -.13); c.closePath(); c.fill();
      c.fillStyle = "#ffe08a"; c.beginPath(); c.arc(.56, -.02, .04, 0, 7); c.fill(); for (const wx of [-.36, .36]) wheel(c, wx, .15, .11, rot); },
    house: (c, o, s) => { shadow(c, 0, .5, .7, .06); grad(c, -.5, -.1, 1, .6, "#f3efe6", "#c9c2b3"); c.fillRect(-.5, -.1, 1, .6);
      c.fillStyle = "#c84b3c"; c.beginPath(); c.moveTo(-.62, -.06); c.lineTo(0, -.55); c.lineTo(.62, -.06); c.closePath(); c.fill();
      c.fillStyle = "#6b4228"; rr(c, -.1, .16, .2, .34, .02); c.fill(); for (const wx of [-.34, .2]) { c.fillStyle = o.lit === false ? "#3a4a6a" : "#ffd36b"; rr(c, wx, .02, .16, .14, .015); c.fill(); } },
    earth: (c, o, s) => { const gl = c.createRadialGradient(0, 0, .4, 0, 0, .7); gl.addColorStop(0, hexA(C.accent, .5)); gl.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = gl; c.beginPath(); c.arc(0, 0, .7, 0, 7); c.fill();
      c.save(); c.beginPath(); c.arc(0, 0, .5, 0, 7); c.clip(); const og = c.createRadialGradient(-.15, -.15, .05, 0, 0, .55); og.addColorStop(0, "#4aa3ff"); og.addColorStop(1, "#0b3d91"); c.fillStyle = og; c.fillRect(-.5, -.5, 1, 1);
      c.fillStyle = "#3ddc97"; const sh = (t * .08) % 1.6; for (const [bx, by, br] of [[-.3, -.15, .18], [-.05, .2, .14], [.25, -.1, .16], [.5, .25, .12], [-.6, .3, .14], [.9, -.2, .15]]) { c.beginPath(); c.ellipse(bx + sh - .8, by, br, br * .7, .4, 0, 7); c.fill(); c.beginPath(); c.ellipse(bx + sh + .8, by, br, br * .7, .4, 0, 7); c.fill(); }
      const sd = c.createLinearGradient(-.5, 0, .5, 0); sd.addColorStop(0, "rgba(255,255,255,.12)"); sd.addColorStop(1, "rgba(0,0,30,.45)"); c.fillStyle = sd; c.fillRect(-.5, -.5, 1, 1); c.restore(); },
    tower: (c, o, s) => { c.strokeStyle = "#cfd8ea"; lw(c, s, 5); c.beginPath(); c.moveTo(-.22, .5); c.lineTo(0, -.45); c.lineTo(.22, .5); c.stroke(); for (let i = 0; i < 5; i++) { const y = .5 - i * .19, hw = .22 - i * .045; c.beginPath(); c.moveTo(-hw, y); c.lineTo(hw - .045, y - .19); c.moveTo(hw, y); c.lineTo(-hw + .045, y - .19); c.stroke(); }
      c.fillStyle = C.bad; c.shadowColor = C.bad; c.shadowBlur = 14 * U * (Math.sin(t * 4) > 0 ? 1 : 0); c.beginPath(); c.arc(0, -.48, .04, 0, 7); c.fill(); },
    person: (c, o, s) => { // yassi (flat) qahramon: kapyushonli, ifodali
      const pose = o.pose || "stand", sw = Math.sin(t * 2.2) * .05, skin = o.skin || "#f1c7a3", top = o.color || C.accent;
      shadow(c, 0, .5, .26, .04);
      c.fillStyle = "#1d2433"; rr(c, -.13, .12, .11, .38, .05); c.fill(); rr(c, .02, .12, .11, .38, .05); c.fill();
      const arm = (side, a) => { c.save(); c.translate(side * .17, -.12); c.rotate(a); c.fillStyle = top; rr(c, -.045, 0, .09, .3, .045); c.fill(); c.fillStyle = skin; c.beginPath(); c.arc(0, .31, .05, 0, 7); c.fill(); c.restore(); };
      const A = { stand: [.15 + sw, -.15 - sw], wave: [.15, -2.6 + Math.sin(t * 8) * .35], point: [.15, -1.5], think: [.15, -2.4], cheer: [2.6 + sw, -2.6 - sw], shrug: [1.1, -1.1] }[pose] || [.15, -.15];
      arm(-1, A[0]); arm(1, A[1]);
      grad(c, -.2, -.2, .4, .4, top, shade(top)); rr(c, -.2, -.2, .4, .4, .12); c.fill();
      c.fillStyle = skin; c.beginPath(); c.arc(0, -.36, .15, 0, 7); c.fill();
      c.fillStyle = o.hair || "#2b1d14"; c.beginPath(); c.arc(0, -.4, .155, Math.PI * 1.05, Math.PI * 1.95); c.fill();
      const blink = (t * 1.1 % 3) < .1; c.fillStyle = "#1a1a1a"; if (blink) { c.fillRect(-.07, -.36, .04, .008); c.fillRect(.03, -.36, .04, .008); } else { c.beginPath(); c.arc(-.05, -.36, .018, 0, 7); c.arc(.05, -.36, .018, 0, 7); c.fill(); }
      c.strokeStyle = "#7a3b2a"; lw(c, s, 3); c.beginPath(); if (o.mood === "sad") c.arc(0, -.26, .04, Math.PI * 1.15, Math.PI * 1.85); else if (o.mood === "shock") { c.arc(0, -.29, .022, 0, 7); } else c.arc(0, -.31, .045, .2, Math.PI - .2); c.stroke(); },
    table: (c, o, s) => { shadow(c, 0, .5, .6, .04); grad(c, -.6, -.06, 1.2, .1, "#a5734a", "#6e4527"); rr(c, -.6, -.06, 1.2, .1, .02); c.fill(); c.fillStyle = "#5c3a22"; c.fillRect(-.52, .04, .07, .46); c.fillRect(.45, .04, .07, .46); },
    chip: (c, o, s) => { c.fillStyle = "#9aa4b8"; for (let i = 0; i < 6; i++) { const p = -.3 + i * .12; c.fillRect(p - .015, -.5, .03, .12); c.fillRect(p - .015, .38, .03, .12); c.fillRect(-.5, p - .015, .12, .03); c.fillRect(.38, p - .015, .12, .03); }
      grad(c, -.38, -.38, .76, .76, "#2c3a5c", "#111a2e"); rr(c, -.38, -.38, .76, .76, .06); c.fill(); c.strokeStyle = hexA(C.accent, .7); lw(c, s, 3); rr(c, -.24, -.24, .48, .48, .04); c.stroke(); },
    signal: (c, o, s) => { const lit = o.level ?? 4; for (let i = 0; i < 4; i++) { c.fillStyle = i < lit ? (o.color || C.ok) : "rgba(255,255,255,.15)"; rr(c, -.42 + i * .23, .4 - (i + 1) * .2, .16, (i + 1) * .2, .03); c.fill(); } },
    bolt: (c) => { c.fillStyle = C.gold; c.shadowColor = C.gold; c.shadowBlur = 20 * U; c.beginPath(); c.moveTo(.08, -.5); c.lineTo(-.25, .06); c.lineTo(-.02, .06); c.lineTo(-.1, .5); c.lineTo(.25, -.08); c.lineTo(.02, -.08); c.closePath(); c.fill(); },
    check: (c, o, s) => { c.fillStyle = C.ok; c.beginPath(); c.arc(0, 0, .5, 0, 7); c.fill(); c.strokeStyle = "#fff"; lw(c, s, Math.max(6, s * .1)); c.lineCap = "round"; c.lineJoin = "round"; const p = easeOut(seg((o.start ?? 0) + .15, (o.start ?? 0) + .5)); c.beginPath(); c.moveTo(-.22, 0); c.lineTo(-.06, .16); if (p > .4) c.lineTo(lerp(-.06, .24, (p - .4) / .6), lerp(.16, -.16, (p - .4) / .6)); c.stroke(); },
    cross: (c, o, s) => { c.fillStyle = C.bad; c.beginPath(); c.arc(0, 0, .5, 0, 7); c.fill(); c.strokeStyle = "#fff"; lw(c, s, Math.max(6, s * .1)); c.lineCap = "round"; c.beginPath(); c.moveTo(-.18, -.18); c.lineTo(.18, .18); c.moveTo(.18, -.18); c.lineTo(-.18, .18); c.stroke(); },
    question: (c) => { c.fillStyle = C.gold; c.shadowColor = C.gold; c.shadowBlur = 16 * U; c.font = font(1, 900); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("?", 0, .04); },
    stone: (c) => { grad(c, -.3, -.2, .6, .4, "#9aa4b8", "#4a5268"); c.beginPath(); c.ellipse(0, 0, .3, .22, .3, 0, 7); c.fill(); }
  };
  function wheel(c, x, y, r, rot) { c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = "#151b2b"; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.fillStyle = "#9aa4b8"; c.beginPath(); c.arc(0, 0, r * .45, 0, 7); c.fill(); c.fillStyle = "#151b2b"; c.fillRect(-r * .08, -r * .45, r * .16, r * .9); c.restore(); }
  function wifiGlyph(c, x, y, r, bars) { c.save(); c.translate(x, y); c.lineCap = "round"; for (let i = 0; i < 3; i++) { c.strokeStyle = i < bars ? "#fff" : "rgba(255,255,255,.25)"; c.lineWidth = r * .22; c.beginPath(); c.arc(0, r * .55, r * (.35 + i * .32), Math.PI * 1.25, Math.PI * 1.75); c.stroke(); } c.restore(); }
  function shadow(c, x, y, rx, ry) { c.save(); c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); c.restore(); }
  function grad(c, x, y, w, h, a, b) { const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
  function shade(hex) { try { const n = parseInt(hex.slice(1), 16); return `rgb(${(n >> 16 & 255) * .62 | 0},${(n >> 8 & 255) * .62 | 0},${(n & 255) * .62 | 0})`; } catch { return "#222"; } }
  function hexA(hex, a) { if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex; const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
  K.alpha = hexA;

  // =====================================================================================
  // SAHNA ANDOZALARI (internetsiz): K.tpl(nomi, parametrlar) — butun kadrni o'zi chizadi.
  // Avtomatik reja (anim/autoplan.js) har gap uchun andoza va parametrlarni tanlaydi; AI kerak emas.
  // Umumiy parametrlar: title (2–4 so'z), hi (sariq so'zlar), icon/icon2 (buyum nomi), v (variant 0..3), color.
  // =====================================================================================
  const u = v => v * U, L = K.L, CX = W / 2;
  const PROP_ALIAS = { coin: "coin", money: "money", book: "book", rocket: "rocket", heart: "heart", bulb: "bulb", clock: "clock", cloud: "cloud", plane: "plane", tree: "tree", mountain: "mountain", flag: "flag", building: "building", globe: "globe" };
  // buyum: avval pro ikonka, bo'lmasa eski prop (prop pastki nuqtadan chiziladi — markazga moslanadi)
  const obj = (name, x, y, size, o = {}) => { if (name && K.icon(name, x, y, size, o)) return; const pn = PROP_ALIAS[name] || (K.props?.includes(name) ? name : null); if (pn) K.prop(pn, x, y + u(size) * .5, size, o); else K.icon("bolt", x, y, size * .6, o); };
  const accentOf = p => p.color === "bad" ? C.bad : p.color === "ok" ? C.ok : p.color === "gold" ? C.gold : C.accent;
  const T = {};
  // 1) Kirish / umumiy: katta buyum + to'lqinlar + sarlavha + yorliq
  T.hook = p => { const ac = accentOf(p); K.bg({ glow: ac }); ctx.save(); K.cam(1.1);
    K.ripple(CX, L.stageY, { r: 760, n: 5, speed: .4, color: ac, width: 4, start: .3 });
    obj(p.icon || "earth", CX, L.stageY, p.size || 460, { start: .1, float: true });
    if (p.icon2) obj(p.icon2, CX + u(300), L.stageY + u(260), 200, { start: .8, float: true, phase: 2 });
    ctx.restore(); K.headline(p.title, { hi: p.hi, start: .05 }); if (p.label) K.pill(p.label, CX, L.titleY + u(150), { start: 1.2, bg: ac, color: "#06122b" }); };
  // 2) Buyumga e'tibor (har xil joylashuv varianti)
  T.focus = p => { const ac = accentOf(p), v = (p.v || 0) % 3; K.bg({ glow: ac }); ctx.save(); K.cam(1.07);
    if (v === 0) { K.ripple(CX, L.stageY, { r: 600, n: 4, speed: .45, color: ac, start: .4 }); obj(p.icon, CX, L.stageY + u(40), p.size || 480, { start: .1, float: true }); }
    else if (v === 1) { obj(p.icon, CX - u(220), L.stageY + u(60), 380, { start: .1 }); obj(p.icon2 || "check", CX + u(240), L.stageY - u(80), 220, { start: .7, float: true }); K.beam(CX - u(40), L.stageY, CX + u(140), L.stageY - u(60), { start: .5, color: ac }); }
    else { K.card(CX, L.stageY + u(20), W * .78, u(640), { start: 0 }); obj(p.icon, CX, L.stageY - u(40), 360, { start: .2 }); if (p.label) K.txt(p.label, CX, L.stageY + u(230), 54, { color: ac, alpha: K.fade(.6) }); }
    ctx.restore(); K.headline(p.title, { hi: p.hi, start: .05 }); };
  // 3) Katta raqam (birligi bilan)
  T.number = p => { const ac = accentOf(p); K.bg({ glow: ac });
    K.ripple(CX, L.stageY - u(60), { r: 520, n: 3, speed: .35, color: ac, width: 3, start: .2 });
    K.num(p.value, { from: p.from ?? 0, dec: p.dec || 0, y: L.stageY - u(60), start: .3, end: Math.min(d * .7, 2.2), size: p.size || 190, color: ac, prefix: p.prefix || "", suffix: "" });
    if (p.unit) K.txt(p.unit, CX, L.stageY + u(90), 70, { color: C.text, alpha: K.fade(.6) });
    if (p.icon) obj(p.icon, CX, L.stageY + u(360), 260, { start: .9, float: true });
    K.headline(p.title, { hi: p.hi, start: .05 }); };
  // 4) Yil / tarix
  T.year = p => { K.bg({ top: "#120c08", mid: "#3a2614", glow: C.gold });
    K.pill(p.year + (p.suffix ?? "-yil"), CX, L.titleY - u(20), { start: .1, size: 56 });
    K.num(+p.year, { from: +p.year - 120, year: true, y: L.titleY + u(130), start: .2, end: 1.5, size: 140 });
    if (p.title) K.txt(p.title, CX, L.titleY + u(260), 50, { color: C.muted, alpha: K.fade(1) });
    obj("person", CX - u(200), L.stageY + u(240), 520, { start: .3, pose: "point", color: "#6b4a2b", hair: "#cfcfcf" });
    obj(p.icon || "book", CX + u(220), L.stageY + u(200), 280, { start: .8, float: true }); };
  // 5) Foiz (o'sish yoki pasayish) — ustun kamayadi/ko'payadi
  T.percent = p => { const down = p.value < 0, ac = down ? C.bad : C.ok; K.bg({ glow: ac });
    K.num(p.value, { y: L.stageY - u(330), start: .3, end: 1.8, size: 180, color: ac, prefix: p.value > 0 ? "+" : "", suffix: "%" });
    const bw = W * .7, bx = CX - bw / 2, by = L.stageY - u(120), q = K.easeOut(K.seg(.3, 1.8)), full = down ? 1 - q * Math.min(1, Math.abs(p.value) / 100) : .35 + q * .65 * Math.min(1, p.value / 100);
    ctx.save(); ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.beginPath(); ctx.roundRect(bx, by, bw, u(60), u(30)); ctx.fill(); ctx.fillStyle = ac; ctx.shadowColor = ac; ctx.shadowBlur = u(18); ctx.beginPath(); ctx.roundRect(bx, by, Math.max(u(60), bw * full), u(60), u(30)); ctx.fill(); ctx.restore();
    if (p.icon) obj(p.icon, CX, L.stageY + u(260), 320, { start: .6 }); if (p.label) K.pill(p.label, CX, L.stageY + u(480), { start: 1.4, bg: ac, color: "#06122b" });
    K.headline(p.title, { hi: p.hi, start: .05 }); };
  // 6) Solishtirish: A va B kartochkalari, VS belgisi
  T.compare = p => { K.bg(); const cw = W * .42, ch = u(560), y = L.stageY + u(40);
    [[CX - W * .23, p.a || {}, C.accent, .2], [CX + W * .23, p.b || {}, C.gold, .7]].forEach(([x, it, col, st]) => { K.card(x, y, cw, ch, { start: st, line: K.alpha(col, .6) });
      if (K.t > st) { obj(it.icon || "check", x, y - u(110), 220, { start: st + .1 }); if (it.value != null) K.txt(it.value, x, y + u(100), 84, { color: col, alpha: K.fade(st + .3), maxW: cw * .9 }); if (it.label) K.txt(it.label, x, y + u(190), 40, { color: C.muted, alpha: K.fade(st + .4), maxW: cw * .9 }); } });
    const vp = K.pop(1.1); if (vp > 0) { ctx.save(); ctx.translate(CX, y); ctx.scale(Math.min(vp, 1.1), Math.min(vp, 1.1)); ctx.fillStyle = C.bad; ctx.beginPath(); ctx.arc(0, 0, u(62), 0, 7); ctx.fill(); ctx.restore(); K.txt("VS", CX, y, 54, { alpha: K.clamp(vp) }); }
    K.headline(p.title, { hi: p.hi, start: .05 }); };
  // 7) Jarayon: A → (to'siq) → B
  T.process = p => { const ac = accentOf(p); K.bg({ glow: ac }); const y = L.stageY + u(80);
    obj(p.icon || "router", W * .16, y, 230, { start: 0 }); K.beam(W * .26, y, p.mid ? W * .42 : W * .74, y, { start: .3, n: 5, speed: .9, color: ac, bits: !!p.bits });
    if (p.mid) { obj(p.mid, CX, y, 380, { start: .5 }); K.beam(W * .58, y, W * .74, y, { start: 1, n: p.weak ? 2 : 5, speed: p.weak ? .4 : .9, color: p.weak ? K.alpha(ac, .5) : ac, dot: p.weak ? 6 : 9 }); }
    obj(p.icon2 || "phone", W * .84, y, 260, { start: .8, float: true });
    if (p.label) K.pill(p.label, CX, y + u(330), { start: 1.4, bg: ac, color: "#06122b" }); K.headline(p.title, { hi: p.hi, start: .05 }); };
  // 8) Ko'p narsa markazga ulanadi (qurilmalar, odamlar)
  T.network = p => { K.bg(); const cy = L.stageY + u(40), n = p.n || 10;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + .3, R = u(300 + (i % 2) * 70), x = CX + Math.cos(a) * R, y = cy + Math.sin(a) * R * 1.1;
      K.beam(x, y, CX, cy, { start: .3 + i * .07, n: 3, speed: .7 + (i % 3) * .2, color: i % 3 ? C.accent : C.gold, dot: 7 });
      obj(p.items?.[i % p.items.length] || (i % 3 ? "phone" : "laptop"), x, y, 120, { start: .2 + i * .07, float: true, phase: i }); }
    obj(p.icon || "router", CX, cy + u(20), 220, { start: 0, waves: false }); if (p.ask) K.icon("question", CX, L.stageY - u(420), 170, { start: 1.6, float: true });
    K.headline(p.title, { hi: p.hi, start: .05 }); };
  // 9) Ro'yxat: 3 band belgilar bilan
  T.list = p => { K.bg(); const items = (p.items || []).slice(0, 4); items.forEach((it, i) => { const y = L.stageY - u(200) + i * u(170), st = .4 + i * .45;
      K.card(CX, y, W * .84, u(130), { start: st }); if (K.t > st) { K.icon(p.bad ? "cross" : "check", CX - W * .34, y, 80, { start: st + .1 }); K.txt(it, CX - W * .27, y, 46, { align: "left", alpha: K.fade(st + .15), maxW: W * .66 }); } });
    K.headline(p.title, { hi: p.hi, start: .05 }); };
  // 10) Savol: o'ylayotgan qahramon + savol belgilari
  T.question = p => { K.bg({ glow: C.gold }); obj("person", CX - u(130), L.stageY + u(200), 560, { start: 0, pose: "think" });
    K.icon("question", CX + u(220), L.stageY - u(160), 230, { start: .4, float: true }); K.icon("question", CX + u(60), L.stageY - u(330), 140, { start: .8, float: true, phase: 2 });
    if (p.icon) obj(p.icon, CX + u(260), L.stageY + u(200), 220, { start: .6, float: true }); K.headline(p.title, { hi: p.hi, start: .05 }); };
  // 11) Ogohlantirish / salbiy
  T.warning = p => { K.bg({ glow: C.bad }); ctx.save(); K.shake(K.seg(.6, .9) < 1 && K.t > .6 ? 3 : 0); obj(p.icon || "wall", CX, L.stageY + u(60), 400, { start: .1 }); ctx.restore();
    K.icon("cross", CX + u(230), L.stageY - u(200), 150, { start: .7 }); if (p.label) K.pill(p.label, CX, L.stageY + u(380), { start: 1, bg: C.bad, color: "#fff" }); K.headline(p.title, { hi: p.hi, start: .05 }); };
  // 12) Yechim / ijobiy
  T.success = p => { K.bg({ glow: C.ok }); K.ripple(CX, L.stageY, { r: 600, n: 4, speed: .45, color: C.ok, start: .3 });
    obj(p.icon || "house", CX, L.stageY + u(40), 420, { start: .1 }); K.icon("check", CX + u(230), L.stageY - u(220), 150, { start: .8 });
    for (let i = 0; i < 18; i++) { const q = K.seg(.8, 2.2); if (q > 0 && q < 1) { ctx.save(); ctx.fillStyle = [C.gold, C.ok, C.accent][i % 3]; ctx.translate(CX + Math.cos(i * 2.4) * u(420) * q, L.stageY - u(200) + Math.sin(i * 1.7) * u(200) * q + u(400) * q * q); ctx.rotate(q * 8 + i); ctx.fillRect(-u(8), -u(4), u(16), u(8)); ctx.restore(); } }
    K.headline(p.title, { hi: p.hi, start: .05 }); };
  // 13) To'lqin / chastota (ilm-fan)
  T.wave = p => { const ac = accentOf(p); K.bg({ glow: ac }); K.sine(W * .06, L.stageY - u(150), W * .88, { start: .2, amp: 80, freq: p.freq || 3, speed: 1.2, color: ac, width: 7 });
    if (p.freq2) K.sine(W * .06, L.stageY + u(120), W * .88, { start: .9, amp: 80, freq: p.freq2, speed: 2, color: C.gold, width: 7 });
    if (p.icon) obj(p.icon, CX, L.stageY + u(400), 240, { start: .5 }); K.headline(p.title, { hi: p.hi, start: .05 }); };
  // 14) Chaqiriq (izoh, obuna)
  T.cta = p => { K.bg({ glow: C.gold }); obj("person", CX - u(160), L.stageY + u(200), 560, { start: 0, pose: "wave" });
    obj(p.icon || "phone", CX + u(230), L.stageY + u(120), 260, { start: .3, float: true });
    K.pill(p.label || "Izohda yozing", CX, L.stageY + u(510), { start: .9, size: 56 }); K.headline(p.title, { hi: p.hi, start: .05 }); };
  // =====================================================================================
  // QAHRAMON VA HIKOYA ELEMENTLARI (2026-12-03): ifodali qahramon (K.mface → uslubda K.hero), yozuvlar, belgilar, surat, harf, fikr buluti.
  // Ranglar, fon va qahramon turi foydalanuvchi uslubidan olinadi (kit-motion.js); bu yerdagi ranglar — uslub berilmaganda standart.
  // =====================================================================================
  const INK = "#0b0b0e", CREAM = "#f3d9a8", WHITE = "#f4f1ea", YEL = "#f5c84c";
  const TONES = { blue: ["#5d7a98", "#16212d"], green: ["#6f8a5a", "#182114"], warm: ["#a37c54", "#24180d"], dark: ["#323a4a", "#05070a"],
    red: ["#8f4c4c", "#1c0b0b"], night: ["#2b3852", "#04060b"], gray: ["#80868f", "#191b1f"], purple: ["#6b5a8f", "#130f1e"] };
  K.vbg = (o = {}, c = ctx) => {
    const tn = TONES[o.tone] || o.colors || TONES.blue, cx = o.x ?? W / 2, cy = o.y ?? H * .45, R = Math.max(W, H) * .78;
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, tn[0]); g.addColorStop(1, tn[1]); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.save(); c.globalAlpha = .05; for (let i = 0; i < 180; i++) { c.fillStyle = i % 2 ? "#fff" : "#000"; const s = (1 + rand(i + 3) * 2) * U; c.fillRect(rand(i + 11) * W, rand(i + 29) * H, s, s); } c.restore();   // mayda don (qog'oz hissi)
    const v = c.createRadialGradient(cx, cy, Math.min(W, H) * .28, cx, cy, R); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, `rgba(0,0,0,${o.vig ?? .62})`); c.fillStyle = v; c.fillRect(0, 0, W, H);
  };
  // KATTA sariq yozuv (harflar orasi ochiq), pastdan sirg'alib chiqadi
  const setLS = (c, px) => { try { c.letterSpacing = px + "px"; } catch {} };
  K.caps = (s, x, y, o = {}, c = ctx) => {
    const st = o.start ?? .15, p = easeOut(seg(st, st + .45)); if (p <= 0) return; s = String(s).toUpperCase();
    c.save(); let size = (o.size || 50) * U; c.font = font(size, 800); setLS(c, size * .12);
    const mw = o.maxW || W * .86, m = c.measureText(s).width; if (m > mw) { size *= mw / m; c.font = font(size, 800); setLS(c, size * .12); }
    c.globalAlpha = p * (o.alpha ?? 1); c.textAlign = o.align || "center"; c.textBaseline = "middle";
    c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = 14 * U; c.shadowOffsetY = 3 * U; c.fillStyle = o.color || YEL;
    c.fillText(s, x + (o.align ? 0 : size * .06), y + (1 - p) * 22 * U); c.restore();
  };
  K.capsTop = (s, o = {}) => K.caps(s, W / 2, K.L.titleY, o);
  const heart = (c, x, y, r, col) => { c.save(); c.translate(x, y); c.fillStyle = col; c.beginPath(); c.moveTo(0, r * .9); c.bezierCurveTo(-r * 1.6, -r * .2, -r * .6, -r * 1.3, 0, -r * .45); c.bezierCurveTo(r * .6, -r * 1.3, r * 1.6, -r * .2, 0, r * .9); c.fill(); c.restore(); };
  const drop = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y - r * 1.6); c.quadraticCurveTo(x + r * 1.1, y - r * .1, x, y + r); c.quadraticCurveTo(x - r * 1.1, y - r * .1, x, y - r * 1.6); c.fill(); };
  const lumOf = h => { const n = parseInt(String(h).slice(1), 16); return isNaN(n) ? 0 : ((n >> 16 & 255) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255; };
  const moodAt = m => { if (!Array.isArray(m)) return [m || "neutral", -99]; let cur = m[0] || [0, "neutral"]; for (const it of m) if (t >= it[0]) cur = it; return [cur[1], cur[0]]; };
  K.moods = () => ["neutral", "happy", "laugh", "sad", "cry", "worried", "angry", "shock", "think", "smirk", "sleepy", "love"];
  // Qahramon: x,y — markazi, size — diametri (1080 asosida). o.mood — nom yoki [[soniya, nom], ...] (sahna ichida almashadi)
  K.mface = (x, y, size = 520, o = {}, c = ctx) => {
    const p = o.start != null ? K.pop(o.start, .5) : 1; if (p <= 0) return;
    const [mood, since] = moodAt(o.mood), ph = o.phase || 0, k = t - since, sq = k >= 0 && k < .35 ? 1 + Math.sin(k / .35 * Math.PI) * .07 : 1;
    const r = size / 2 * U, bob = o.still ? 0 : Math.sin(t * 1.6 + ph) * 7 * U, br = o.still ? 1 : 1 + Math.sin(t * 2.1 + ph) * .012, kk = r * Math.min(p, 1.1) * br;
    c.save(); c.translate(x + (o.shake ? Math.sin(t * 57) * o.shake * U : 0), y + bob); if (o.tilt) c.rotate(o.tilt); c.scale(kk * sq * (o.flip ? -1 : 1), kk / sq); c.globalAlpha = clamp(p) * (o.alpha ?? 1);
    const ring = o.ring || CREAM, BODY = /^#[0-9a-f]{6}$/i.test(o.fill || "") ? o.fill : INK, FE = o.eye || (lumOf(BODY) < .45 ? WHITE : "#17171b");   // yuz chiziqlari tana rangiga qarama-qarshi
    const body = () => { c.beginPath(); if (!o.blob) { c.arc(0, 0, 1, 0, 7); return; } for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, rr2 = 1 + Math.sin(a * 3 + t * 2 + ph) * .035 + Math.sin(a * 2 - t * 1.3) * .03; const yy = Math.sin(a) * rr2 * (a > 0 && a < Math.PI ? 1.06 : .96); i ? c.lineTo(Math.cos(a) * rr2, yy) : c.moveTo(rr2, 0); } c.closePath(); };
    c.shadowColor = hexA(/^#[0-9a-f]{6}$/i.test(ring) ? ring : "#000000", .55); c.shadowBlur = 46 * U; c.fillStyle = BODY; body(); c.fill(); c.shadowBlur = 0;
    const hg = c.createRadialGradient(-.35, -.42, .05, 0, 0, 1); hg.addColorStop(0, BODY === INK ? "#2a2a31" : K.mixHex ? K.mixHex(BODY, "#ffffff", .25) : BODY); hg.addColorStop(1, BODY === INK ? "#060608" : K.mixHex ? K.mixHex(BODY, "#000000", .3) : BODY); c.fillStyle = hg; body(); c.fill();
    if (o.ring !== false) { c.lineWidth = o.ringW || (o.blob ? .035 : .05); c.strokeStyle = ring; c.save(); c.scale(.975, .975); body(); c.restore(); c.stroke(); }
    const lk = o.look || [0, 0], ex = lk[0] * .08, ey = lk[1] * .07, blink = !o.noBlink && ((t + ph * .77) % 3.4) < .12;
    c.lineCap = "round"; c.lineJoin = "round";
    // ko'zlar
    for (const sx of [-1, 1]) { const X = sx * .32 + ex, Y = -.08 + ey; c.fillStyle = FE; c.strokeStyle = FE; c.lineWidth = .06;
      if (blink || mood === "sleepy") { c.beginPath(); c.moveTo(X - .09, Y + .03); c.lineTo(X + .09, Y + .03); c.stroke(); continue; }
      if (mood === "laugh") { c.beginPath(); c.arc(X, Y + .06, .09, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); continue; }
      if (mood === "love") { heart(c, X, Y, .11, "#ff5c7a"); continue; }
      const big = mood === "shock" ? 1.32 : 1; c.beginPath(); c.ellipse(X, Y, .085 * big, .115 * big, 0, 0, 7); c.fill();
      if (mood === "shock") { c.fillStyle = BODY; c.beginPath(); c.arc(X + ex * .4, Y + ey * .4, .035, 0, 7); c.fill(); }
      const cut = mood === "angry" ? -sx : ["sad", "cry", "worried"].includes(mood) ? sx : 0;   // qovoq: ko'zning yuqori qismi qiya kesiladi
      if (cut) { c.fillStyle = BODY; c.beginPath(); c.moveTo(X - .16, Y - .2); c.lineTo(X + .16, Y - .2); c.lineTo(X + cut * .16, Y - .02); c.closePath(); c.fill(); }
    }
    // qoshlar
    for (const sx of [-1, 1]) { let a = 0, dy = 0, show = true;
      switch (mood) { case "angry": a = .45; dy = .05; break; case "sad": case "cry": case "worried": a = -.42; break; case "shock": dy = -.1; break;
        case "think": if (sx > 0) { dy = -.09; a = -.12; } else a = .15; break; case "smirk": if (sx > 0) dy = -.08; else a = .1; break;
        case "happy": case "laugh": case "love": dy = -.05; break; default: show = false; }
      if (!show) continue; c.save(); c.translate(sx * .32 + ex * .6, -.34 + ey * .5 + dy); c.rotate(a * -sx); c.strokeStyle = FE; c.lineWidth = .055; c.beginPath(); c.moveTo(-.1, 0); c.lineTo(.1, 0); c.stroke(); c.restore(); }
    // og'iz
    const mY = .37, mx = ex * .5; c.strokeStyle = FE; c.fillStyle = FE; c.lineWidth = .055; c.beginPath();
    if (o.talk && !["shock", "laugh", "cry"].includes(mood)) { const open = Math.abs(Math.sin(t * 11 + ph)) * (Math.sin(t * 2.3 + ph) > -.55 ? 1 : .15); c.ellipse(mx, mY, .14, .025 + open * .12, 0, 0, 7); c.fill(); }
    else switch (mood) {
      case "happy": case "love": c.arc(mx, mY - .13, .2, .35, Math.PI - .35); c.stroke(); break;
      case "laugh": c.arc(mx, mY - .07, .2, 0, Math.PI); c.closePath(); c.fill(); break;
      case "sad": case "cry": c.arc(mx, mY + .15, .16, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); break;
      case "worried": c.moveTo(mx - .16, mY); for (let i = 1; i <= 10; i++) { const q = i / 10; c.lineTo(mx - .16 + q * .32, mY + Math.sin(q * Math.PI * 3 + t * 5) * .028); } c.stroke(); break;
      case "angry": c.moveTo(mx - .12, mY + .03); c.lineTo(mx + .12, mY + .03); c.stroke(); break;
      case "shock": c.ellipse(mx, mY + .03, .075, .1 + Math.sin(t * 5) * .008, 0, 0, 7); c.stroke(); break;
      case "think": c.moveTo(mx, mY); c.lineTo(mx + .16, mY - .03); c.stroke(); break;
      case "smirk": c.moveTo(mx - .12, mY + .02); c.quadraticCurveTo(mx + .06, mY + .04, mx + .17, mY - .06); c.stroke(); break;
      case "sleepy": c.ellipse(mx, mY, .04, .05, 0, 0, 7); c.stroke(); break;
      default: c.moveTo(mx - .12, mY); c.lineTo(mx + .12, mY); c.stroke();
    }
    // qo'shimchalar: ko'z yoshi, ter tomchisi
    if (mood === "cry") for (const sx of [-1, 1]) for (let j = 0; j < 2; j++) { const q = (t * .9 + j * .5 + (sx > 0 ? .25 : 0)) % 1; c.globalAlpha = clamp(p) * (1 - q); drop(c, sx * .32 + ex, .06 + q * .55, .045, "#7cc4ff"); }
    c.globalAlpha = clamp(p) * (o.alpha ?? 1);
    if (mood === "worried") { const q = (t * .35) % 1; drop(c, .7, -.55 + q * .25, .07, "#9fd6ff"); }
    // aksessuarlar — qahramonlarni ajratish uchun
    for (const a of [].concat(o.acc || [])) {
      c.strokeStyle = FE; c.fillStyle = FE; c.lineWidth = .04;
      if (a === "glasses") { c.strokeStyle = "#d9d4c8"; for (const sx of [-1, 1]) { c.beginPath(); c.arc(sx * .32 + ex, -.08 + ey, .17, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(-.15 + ex, -.1 + ey); c.quadraticCurveTo(ex, -.16 + ey, .15 + ex, -.1 + ey); c.stroke(); }
      else if (a === "bow") { c.fillStyle = o.accColor || "#ff5c7a"; c.save(); c.translate(.55, -.78); c.rotate(.4); c.beginPath(); c.moveTo(0, 0); c.lineTo(-.24, -.14); c.lineTo(-.24, .14); c.closePath(); c.moveTo(0, 0); c.lineTo(.24, -.14); c.lineTo(.24, .14); c.closePath(); c.fill(); c.beginPath(); c.arc(0, 0, .06, 0, 7); c.fill(); c.restore(); }
      else if (a === "cap") { c.fillStyle = o.accColor || "#3a8dde"; c.beginPath(); c.arc(0, -.55, .62, Math.PI * 1.08, Math.PI * 1.92); c.closePath(); c.fill(); c.beginPath(); c.ellipse(.42, -.72, .38, .07, -.25, 0, 7); c.fill(); }
      else if (a === "hair") { c.strokeStyle = BODY; c.lineWidth = .07; for (const hx of [-.12, 0, .12]) { c.beginPath(); c.moveTo(hx, -.96); c.quadraticCurveTo(hx + .06, -1.12, hx + .14, -1.14); c.stroke(); } }
      else if (a === "mustache") { c.fillStyle = "#d9d4c8"; for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(mx + sx * .1, mY - .1, .11, .045, sx * .25, 0, 7); c.fill(); } }
      else if (a === "beard") { c.strokeStyle = "#d9d4c8"; c.lineWidth = .045; c.beginPath(); c.arc(0, .05, .78, Math.PI * .18, Math.PI * .82); c.stroke(); }
    }
    c.restore();
  };
  // Kichik belgilar: "!", "?", "...", "anger", "heart", "zz", "sweat", "spark" (x,y atrofida hayrat chiziqlari)
  K.emote = (kind, x, y, size = 140, o = {}, c = ctx) => {
    const st = o.start ?? 0, p = K.pop(st, .4); if (p <= 0) return; const s = size * U, b = Math.sin(t * 3 + (o.phase || 0)) * 6 * U;
    c.save(); c.globalAlpha = clamp(p) * (o.alpha ?? 1); c.lineCap = "round";
    if (kind === "spark") { c.strokeStyle = o.color || YEL; c.lineWidth = Math.max(3, s * .025); const n = 12, q = easeOut(seg(st, st + .35));
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + .13, r0 = s * (.55 + q * .08), r1 = r0 + s * .12 * (1 - seg(st + .5, st + 1.2) * .6); c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.stroke(); } c.restore(); return; }
    c.translate(x, y + b); c.scale(Math.min(p, 1.15), Math.min(p, 1.15));
    if (kind === "!" || kind === "?") { c.font = font(s, 900); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = o.color || YEL; c.shadowColor = "rgba(0,0,0,.5)"; c.shadowBlur = 10 * U; c.fillText(kind, 0, 0); }
    else if (kind === "...") { for (let i = 0; i < 3; i++) { if (t < st + i * .25) break; c.fillStyle = o.color || WHITE; c.beginPath(); c.arc((i - 1) * s * .3, 0, s * .09, 0, 7); c.fill(); } }
    else if (kind === "anger") { c.strokeStyle = o.color || "#ff5c5c"; c.lineWidth = s * .1; for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); c.beginPath(); c.moveTo(s * .12, -s * .32); c.quadraticCurveTo(s * .12, -s * .12, s * .32, -s * .12); c.stroke(); c.restore(); } }
    else if (kind === "heart") heart(c, 0, 0, s * .32, o.color || "#ff5c7a");
    else if (kind === "zz") { c.font = font(s * .45, 900); c.fillStyle = o.color || WHITE; c.textAlign = "center"; for (let i = 0; i < 3; i++) { const q = (t * .5 + i / 3) % 1; c.globalAlpha = clamp(p) * Math.sin(q * Math.PI); c.fillText("z", i * s * .22, -q * s * .9); } }
    else if (kind === "sweat") drop(c, 0, 0, s * .2, o.color || "#9fd6ff");
    c.restore();
  };
  // Eski qog'oz surat (sinf surati): o.people — boshlar soni, o.caption — qo'lyozma imzo, o.highlight — qizil halqa bilan belgilanadigan bosh
  K.photo = (x, y, w, h, o = {}, c = ctx) => {
    const p = o.start != null ? K.pop(o.start, .5) : 1; if (p <= 0) return; w = u(w); h = u(h);
    c.save(); c.translate(x, y); c.rotate((o.rot ?? -.04) + Math.sin(t * .8) * .006); c.scale(Math.min(p, 1.06), Math.min(p, 1.06)); c.globalAlpha = clamp(p);
    c.shadowColor = "rgba(0,0,0,.5)"; c.shadowBlur = u(30); c.shadowOffsetY = u(12); c.fillStyle = o.paper || "#ece4d0"; c.fillRect(-w / 2, -h / 2, w, h); c.shadowColor = "transparent";
    const pad = w * .055, capH = o.caption ? h * .17 : 0, ix = -w / 2 + pad, iy = -h / 2 + pad, iw = w - pad * 2, ih = h - pad * 2 - capH;
    const g = c.createLinearGradient(0, iy, 0, iy + ih); g.addColorStop(0, o.c1 || "#5a7560"); g.addColorStop(1, o.c2 || "#2d3d30"); c.fillStyle = g; c.fillRect(ix, iy, iw, ih);
    if (o.board !== false) { c.fillStyle = "rgba(20,40,28,.85)"; c.fillRect(ix + iw * .2, iy + ih * .08, iw * .6, ih * .18); }
    const n = o.people ?? 10, rows = n > 6 ? 2 : 1, per = Math.ceil(n / rows), cols = ["#c0392b", "#2e86de", "#27ae60", "#8e44ad", "#d35400", "#16a085", "#7f8c8d", "#f1c40f"];
    for (let r = 0; r < rows; r++) for (let kx = 0; kx < per && r * per + kx < n; kx++) { const idx = r * per + kx, px = ix + iw * (kx + .5) / per, py = iy + ih * (.42 + r * .3), hr = Math.min(iw / per * .2, ih * .085);
      c.fillStyle = cols[idx % cols.length]; c.beginPath(); c.ellipse(px, py + hr * 2, hr * 1.2, hr * .95, 0, Math.PI, 0); c.fill();
      c.fillStyle = "#121214"; c.beginPath(); c.arc(px, py, hr, 0, 7); c.fill();
      if (idx === o.highlight) { const q = easeOut(seg((o.start ?? 0) + .8, (o.start ?? 0) + 1.5)); if (q > 0) { c.strokeStyle = "#ff4d4d"; c.lineWidth = u(5); c.beginPath(); c.arc(px, py + hr * .4, hr * 2.1, -Math.PI / 2, -Math.PI / 2 + q * Math.PI * 2); c.stroke(); } } }
    c.fillStyle = "rgba(130,95,40,.14)"; c.fillRect(ix, iy, iw, ih);
    if (o.caption) { c.fillStyle = "#2b2b2b"; c.font = `600 ${h * .08}px "Segoe Print", "Comic Sans MS", cursive`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(o.caption), 0, h / 2 - pad * .6 - capH / 2); }
    c.fillStyle = "rgba(255,255,235,.55)"; c.save(); c.translate(0, -h / 2); c.rotate(.03); c.fillRect(-w * .12, -h * .03, w * .24, h * .06); c.restore();
    c.restore();
  };
  // Katta yorug' harf yoki raqam
  K.glyph = (ch, x, y, size = 420, o = {}, c = ctx) => {
    const p = o.start != null ? K.pop(o.start, .55) : 1; if (p <= 0) return; const col = o.color || "#3aa0ff", s = size * U;
    c.save(); c.translate(x, y + Math.sin(t * 1.4) * 6 * U); c.rotate(Math.sin(t * 1.1) * .03 + (o.rot || 0)); c.scale(Math.min(p, 1.1), Math.min(p, 1.1)); c.globalAlpha = clamp(p);
    c.font = font(s, 900); c.textAlign = "center"; c.textBaseline = "middle"; c.shadowColor = col; c.shadowBlur = 40 * U; c.fillStyle = col; c.fillText(String(ch), 0, 0);
    c.shadowBlur = 0; c.fillStyle = "rgba(255,255,255,.2)"; c.fillText(String(ch), -s * .015, -s * .015); c.restore();
  };
  // Fikr buluti (dumi tx,ty tomonga); ichini chaqiruvchi o'zi chizadi
  K.thought = (x, y, w, h, o = {}, c = ctx) => {
    const p = o.start != null ? K.pop(o.start, .5) : 1; if (p <= 0) return; w = u(w); h = u(h); c.save(); c.globalAlpha = clamp(p) * .95; c.fillStyle = o.fill || "#f4f1ea";
    c.shadowColor = "rgba(0,0,0,.35)"; c.shadowBlur = u(20);
    if (o.tx != null) for (let i = 0; i < 3; i++) { const q = (i + 1) / 4, bx = lerp(o.tx, x, q * .7), by = lerp(o.ty, y, q * .7); if (p > q * .6) { c.beginPath(); c.arc(bx, by, u(14 + i * 12), 0, 7); c.fill(); } }
    c.translate(x, y); c.scale(Math.min(p, 1.05), Math.min(p, 1.05)); c.beginPath(); c.ellipse(0, 0, w * .42, h * .36, 0, 0, 7); c.fill();
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rx = w * .4, ry = h * .34; c.beginPath(); c.arc(Math.cos(a) * rx, Math.sin(a) * ry, Math.min(w, h) * (.16 + rand(i + 4) * .05), 0, 7); c.fill(); }
    c.restore();
  };
  // ---- shu uslub andozalari ----
  const moodTone = { happy: "warm", laugh: "warm", love: "warm", sad: "night", cry: "night", angry: "red", shock: "dark", worried: "blue", think: "green", smirk: "gray", sleepy: "night", neutral: "blue" };
  const mOf = p => Array.isArray(p.mood) ? (p.mood[p.mood.length - 1] || [])[1] || "neutral" : p.mood || "neutral";
  const FS = () => portrait ? 600 : 520;
  T.face = p => { const m = mOf(p); K.vbg({ tone: p.tone || moodTone[m] }); ctx.save(); K.cam(p.zoom || 1.08, CX, L.stageY);
    const fy = L.stageY + u(portrait ? 40 : 0);
    if (p.icon) obj(p.icon, CX + u(portrait ? 260 : 400), fy + u(190), 230, { start: .7, float: true });
    K.hero(CX, fy, FS(), { mood: p.mood, start: 0, talk: p.talk, look: p.look, acc: p.acc, ring: p.ring });
    if (p.emote) K.emote(p.emote, CX + u(260), fy - u(280), 150, { start: .5 });
    ctx.restore(); if (p.label) K.caps(p.label, CX, fy - u(FS() / 2 + 120), { start: .3 }); };
  T.duo = p => { const a = p.a || {}, b = p.b || {}; K.vbg({ tone: p.tone || "blue" }); ctx.save(); K.cam(1.05);
    const fy = L.stageY + u(60), dx = u(portrait ? 250 : 300), sz = portrait ? 420 : 400, who = p.talk || (K.p < .5 ? "a" : "b");
    K.hero(CX - dx, fy, sz, { mood: a.mood || "neutral", look: [1, 0], start: 0, talk: who === "a", acc: a.acc, ring: a.ring });
    const bs = sz * (b.small ? .78 : 1); K.hero(CX + dx, fy + u(b.small ? 50 : 0), bs, { mood: b.mood || "neutral", look: [-1, 0], start: .25, talk: who === "b", acc: b.acc, ring: b.ring, phase: 1.7 });
    ctx.restore(); if (p.label) K.caps(p.label, CX, fy - u(sz / 2 + 140), { start: .3 });
    if (a.name) K.caps(a.name, CX - dx, fy + u(sz / 2 + 70), { start: .5, size: 34, color: WHITE }); if (b.name) K.caps(b.name, CX + dx, fy + u(sz / 2 + 70), { start: .7, size: 34, color: WHITE }); };
  T.thought = p => { K.vbg({ tone: p.tone || "green" }); ctx.save(); K.cam(1.06);
    const fx = CX - u(portrait ? 150 : 260), fy = L.stageY + u(portrait ? 250 : 90), sz = portrait ? 440 : 380, bx = CX + u(portrait ? 130 : 250), by = L.stageY - u(portrait ? 250 : 160);
    K.hero(fx, fy, sz, { mood: p.mood || "think", look: [.8, -.8], start: 0, acc: p.acc });
    K.thought(bx, by, portrait ? 580 : 520, portrait ? 400 : 340, { tx: fx + u(130), ty: fy - u(240), start: .4 });
    if (p.icon) obj(p.icon, bx, by, 210, { start: .9, float: true }); else if (p.text) K.caps(p.text, bx, by, { start: .9, color: "#1b1b1f", size: 46, maxW: u(430) }); else K.emote("?", bx, by, 200, { start: .9, color: "#1b1b1f" });
    ctx.restore(); if (p.label) K.capsTop(p.label, { start: .3 }); };
  T.reveal = p => { K.vbg({ tone: p.tone || "dark" }); const hit = p.at ?? .5, fy = L.stageY + u(portrait ? 220 : 120), sz = portrait ? 460 : 360; ctx.save(); if (K.t > hit && K.t < hit + .3) K.shake(6);
    K.caps(p.label || p.title || "", CX, L.stageY - u(portrait ? 210 : 260), { start: hit, size: 92, color: p.color === "bad" ? "#ff6b6b" : YEL });
    K.hero(CX, fy, sz, { mood: [[0, p.before || "neutral"], [hit, p.mood || "shock"]], start: 0, shake: K.t > hit && K.t < hit + .4 ? 4 : 0 });
    K.emote("spark", CX, fy, sz, { start: hit }); ctx.restore(); };
  T.photo = p => { K.vbg({ tone: p.tone || "warm" }); ctx.save(); K.cam(1.12, CX, L.stageY - u(60));
    const pw = portrait ? 820 : 760; K.photo(CX, L.stageY - u(90), pw, pw * .72, { start: .1, people: p.people ?? 10, caption: p.caption, highlight: p.highlight, rot: -.035 });
    ctx.restore(); K.hero(CX + u(portrait ? 270 : 480), L.stageY + u(portrait ? 430 : 180), portrait ? 300 : 280, { mood: p.mood || "smirk", look: [-.7, -.8], start: .6, acc: p.acc });
    if (p.label) K.capsTop(p.label, { start: .3 }); };
  T.letter = p => { K.vbg({ tone: p.tone || "green" }); ctx.save(); K.cam(1.06); K.glyph(p.char || "A", CX, L.stageY - u(40), portrait ? 620 : 560, { start: .1, color: p.color || "#3aa0ff" });
    K.hero(CX + u(portrait ? 260 : 400), L.stageY + u(portrait ? 390 : 170), 260, { mood: p.mood || "think", look: [-.8, -.8], start: .5, acc: p.acc }); ctx.restore();
    if (p.label) K.capsTop(p.label, { start: .3 }); };
  const MIN_TPL = new Set(["face", "duo", "thought", "reveal", "photo", "letter"]);
  // Andozalar tik (9:16) kadr uchun chizilgan. Yotiq (16:9) kadrda sahna qismi markazga nisbatan kichraytiriladi,
  // fon va sarlavha esa to'liq o'lchamda (o'z joyida) chiziladi — bitta andoza ikkala formatga mos.
  K.tpl = (name, p = {}) => {
    const f = T[name] || T.focus; if (portrait || MIN_TPL.has(name)) return f(p);   // yuz andozalari ikkala formatga o'zi moslangan
    const bg = K.bg, hl = K.headline, vb = K.vbg, ct = K.capsTop, flat = fn => (...a) => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); fn(...a); ctx.restore(); };
    K.bg = flat(bg); K.headline = flat(hl); K.vbg = flat(vb); K.capsTop = flat(ct);
    const k = Math.min(.72, (L.captionY - L.titleY - u(90)) / u(1000));
    ctx.save(); ctx.translate(CX, L.stageY); ctx.scale(k, k); ctx.translate(-CX, -L.stageY);
    try { f(p); } finally { ctx.restore(); K.bg = bg; K.headline = hl; K.vbg = vb; K.capsTop = ct; }
  };
  K.tpls = () => Object.keys(T);
};
