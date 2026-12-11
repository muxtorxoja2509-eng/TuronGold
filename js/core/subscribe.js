// Obuna tugmasi — barcha shablonlar uchun bitta tizim: ko'rinish, animatsiya, o'lcham, joy, ovoz effekti, matn (video tilida).
// cfg = { style, anim, size(%), x, y (0..1, markaz), sfx, text ("" = video tilidagi "OBUNA BO'LING") }
import { FONT_STACK, backOut, clamp01, ease } from "./gfx.js";
import { VT } from "./vtext.js";
import { esc, icon } from "../ui.js";

export const SUB_STYLES = [["classic", "Qizil"], ["dark", "Qora"], ["gold", "Oltin"], ["white", "Oq"], ["outline", "Ramkali"], ["neon", "Neon"], ["minimal", "Qo'ng'iroq"]];
export const SUB_ANIMS = [["pop", "Sakrab"], ["slide", "Pastdan"], ["side", "Yondan"], ["fade", "Paydo bo'lib"], ["bounce", "Sakrab-sakrab"], ["spin", "Aylanib"], ["zoom", "Kattalashib"]];
export const SUB_SFX = [["", "Yo'q"], ["click_ui", "Sichqoncha"], ["pop_bright", "Pop"], ["ding_bell", "Qo'ng'iroq"], ["click_type", "Klaviatura"], ["whoosh_soft_06", "Shuvillash"]];
export const SUB_DUR = 3.4;          // ekranda turish vaqti (s)
export const SUB_CLICK = 1.3;        // kursor bosadigan lahza (s) — ovoz shu paytda
export const defaultSub = (y = .62) => ({ style: "classic", anim: "pop", size: 100, x: .5, y, sfx: "click_ui", text: "" });
export const subOf = (cfg, y) => ({ ...defaultSub(y), ...(cfg || {}) });

const PAL = {
  classic: { bg: "#ff0033", done: "#3d3d3d", fg: "#fff" }, dark: { bg: "#111318", done: "#2a2d35", fg: "#fff", line: "rgba(255,255,255,.25)" },
  gold: { bg: "#f5c568", done: "#8a6d2e", fg: "#1a1030" }, white: { bg: "#ffffff", done: "#d9d9de", fg: "#e10026" },
  outline: { bg: "rgba(0,0,0,.35)", done: "rgba(0,0,0,.55)", fg: "#fff", line: "#fff" }, neon: { bg: "rgba(10,0,25,.75)", done: "rgba(10,0,25,.85)", fg: "#fff", line: "#ff2bd6", glow: "#ff2bd6" },
  minimal: { bg: "transparent", done: "transparent", fg: "#fff" }
};
function thumb(g, s) { g.beginPath(); g.moveTo(-s * .38, -s * .02); g.lineTo(-s * .18, -s * .02); g.lineTo(-s * .18, s * .36); g.lineTo(-s * .38, s * .36); g.closePath(); g.moveTo(-s * .12, -s * .02); g.lineTo(s * .02, -s * .34); g.quadraticCurveTo(s * .14, -s * .4, s * .14, -s * .22); g.lineTo(s * .1, -s * .08); g.lineTo(s * .34, -s * .08); g.quadraticCurveTo(s * .44, -s * .06, s * .4, s * .06); g.lineTo(s * .32, s * .32); g.quadraticCurveTo(s * .28, s * .38, s * .2, s * .38); g.lineTo(-s * .12, s * .38); g.closePath(); }
function bell(g, s) { g.beginPath(); g.moveTo(-s * .3, s * .18); g.quadraticCurveTo(-s * .26, -s * .3, 0, -s * .32); g.quadraticCurveTo(s * .26, -s * .3, s * .3, s * .18); g.lineTo(s * .36, s * .24); g.lineTo(-s * .36, s * .24); g.closePath(); g.moveTo(s * .08, s * .3); g.arc(0, s * .3, s * .08, 0, Math.PI); g.closePath(); }

// d — tugma chiqqanidan beri soniya. lang — video tili.
export function drawSub(g, W, H, cfg, d, lang) {
  if (d < 0 || d > SUB_DUR) return;
  const c = subOf(cfg), U = Math.min(W, H) / 1080, w = 560 * U * (c.size / 100), h = w * .22, p = PAL[c.style] || PAL.classic;
  const v = VT(lang), txt = (c.text || "").trim() || v.sub, doneTxt = "✓ " + ((c.text || "").trim() ? c.text.trim() : v.subDone);
  const inP = clamp01(d / .45), outA = clamp01((SUB_DUR - d) / .3); let dx = 0, dy = 0, rot = 0, sc = 1, a = outA;
  switch (c.anim) {
    case "slide": dy = (1 - backOut(inP)) * H * .25; a *= clamp01(d / .2); break;
    case "side": dx = (1 - backOut(inP)) * (c.x < .5 ? -W * .45 : W * .45); break;
    case "fade": a *= ease(clamp01(d / .6)); break;
    case "bounce": sc = backOut(inP); dy = -Math.abs(Math.sin(d * 5)) * 22 * U * Math.max(0, 1 - d / 2.2); break;
    case "spin": sc = ease(inP); rot = (1 - ease(inP)) * -Math.PI * 2; break;
    case "zoom": sc = d < .5 ? .2 + 1.05 * ease(clamp01(d / .5)) : 1.05 - .05 * ease(clamp01((d - .5) / .25)); a *= clamp01(d / .25); break;
    default: sc = backOut(inP);
  }
  const cx = c.x * W + dx, cy = c.y * H + dy, clicked = d > SUB_CLICK + .05, lr = h * .42;
  g.save(); g.globalAlpha *= a; g.translate(cx, cy); g.rotate(rot); g.scale(Math.max(.01, sc), Math.max(.01, sc));
  // tugma tanasi
  if (c.style !== "minimal") {
    g.save(); g.shadowColor = p.glow || "rgba(0,0,0,.45)"; g.shadowBlur = p.glow ? h * .5 : h * .35; g.shadowOffsetY = p.glow ? 0 : h * .08;
    g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h / 2); g.fillStyle = clicked ? p.done : p.bg; g.fill(); g.restore();
    if (p.line) { g.lineWidth = Math.max(2, h * .06); g.strokeStyle = p.line; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h / 2); g.stroke(); }
  }
  // layk va qo'ng'iroqcha
  const badge = (px, bg, fg, pr, r2, draw) => { if (pr <= 0) return; g.save(); g.translate(px, 0); g.scale(backOut(pr), backOut(pr)); g.beginPath(); g.arc(0, 0, lr, 0, Math.PI * 2); g.fillStyle = bg; g.fill(); g.rotate(r2 || 0); g.fillStyle = fg; draw(); g.fill(); g.restore(); };
  const ring = clicked ? Math.sin((d - SUB_CLICK) * 30) * Math.max(0, 1 - (d - SUB_CLICK) / .9) * .5 : 0;
  if (c.style === "minimal") badge(-w / 2 + lr, "#fff", "#1a1030", clamp01(d / .35), ring, () => bell(g, lr * 1.7));
  else { badge(-w / 2 - h * .62, d > 1.0 ? "#2f80ff" : "#fff", d > 1.0 ? "#fff" : "#2f80ff", clamp01((d - .2) / .35), 0, () => thumb(g, lr * 1.7)); badge(w / 2 + h * .62, "#fff", "#1a1030", clamp01((d - .35) / .35), ring, () => bell(g, lr * 1.7)); }
  // yozuv
  g.fillStyle = p.fg; g.textAlign = c.style === "minimal" ? "left" : "center"; g.textBaseline = "middle";
  const tt = clicked ? doneTxt : txt; let fs = h * .42; g.font = `900 ${fs}px ${FONT_STACK("Montserrat")}`;
  const maxW = c.style === "minimal" ? w - lr * 2.6 : w - h * .5; while (g.measureText(tt).width > maxW && fs > h * .2) { fs *= .93; g.font = `900 ${fs}px ${FONT_STACK("Montserrat")}`; }
  if (c.style === "minimal") { g.lineWidth = fs * .16; g.strokeStyle = "rgba(0,0,0,.7)"; g.lineJoin = "round"; g.strokeText(tt, -w / 2 + lr * 2.4, h * .02); }
  if (p.glow) { g.shadowColor = p.glow; g.shadowBlur = fs * .6; }
  g.fillText(tt, c.style === "minimal" ? -w / 2 + lr * 2.4 : 0, h * .02); g.shadowBlur = 0;
  // kursor bosadi
  if (d > .55 && d < 2.6) {
    const mp = Math.min(1, (d - .55) / .7), e = 1 - Math.pow(1 - mp, 3), sx = w * .7, sy = h * 2.2, tx = w * .12, ty = h * .1, kx = sx + (tx - sx) * e, ky = sy + (ty - sy) * e, press = d > SUB_CLICK - .1 && d < SUB_CLICK + .15 ? .85 : 1;
    if (d > SUB_CLICK - .05 && d < SUB_CLICK + .4) { g.save(); g.globalAlpha *= 1 - (d - SUB_CLICK + .05) / .45; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(kx, ky, h * (.2 + (d - SUB_CLICK + .05) * 1.4), 0, Math.PI * 2); g.stroke(); g.restore(); }
    g.save(); g.translate(kx, ky); g.scale(press * h / 60, press * h / 60);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 34); g.lineTo(9, 26); g.lineTo(16, 40); g.lineTo(22, 37); g.lineTo(15, 23); g.lineTo(26, 23); g.closePath();
    g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 2.5; g.fill(); g.stroke(); g.restore();
  }
  g.restore();
}
// tugmaning ekrandagi to'rtburchagi (sudrab joylash uchun)
export function subRect(W, H, cfg) { const c = subOf(cfg), U = Math.min(W, H) / 1080, w = 560 * U * (c.size / 100), h = w * .22; return { x: c.x * W - w / 2 - h, y: c.y * H - h / 2, w: w + h * 2, h }; }
// ovoz effektlari: chiqishda (shuvillash) va bosilganda (tanlangan ovoz)
export function subSfx(cfg, t0) { const c = subOf(cfg), out = []; if (c.sfx) out.push({ id: c.sfx, t: t0 + SUB_CLICK }); if (c.anim !== "fade") out.push({ id: "pop_soft", t: t0 + .05 }); return out; }

// Montaj panelidagi sozlamalar (hamma shablonda bir xil). onChange(redraw) — o'zgarganda.
export function subPanelHTML(cfg) {
  const c = subOf(cfg), seg = (k, list) => `<div class="sub-chips">${list.map(([v, l]) => `<button class="chip${c[k] === v ? " on" : ""}" data-subk="${k}" data-subv="${v}">${l}</button>`).join("")}</div>`;
  return `<div class="p-sec"><h4>Ko'rinish</h4>${seg("style", SUB_STYLES)}</div>
    <div class="p-sec"><h4>Animatsiya</h4>${seg("anim", SUB_ANIMS)}</div>
    <div class="p-sec"><h4>Bosilganda ovoz</h4>${seg("sfx", SUB_SFX)}</div>
    <div class="p-sec"><h4>O'lchami</h4><div class="sl-row"><input type="range" min="50" max="180" value="${c.size}" data-subsize><span>${c.size}%</span></div></div>
    <div class="p-sec"><h4>Joylashuvi</h4><div class="sub-pos">${[["tl", .22, .16], ["tc", .5, .16], ["tr", .78, .16], ["ml", .22, .5], ["mc", .5, .5], ["mr", .78, .5], ["bl", .22, .84], ["bc", .5, .84], ["br", .78, .84]].map(([k, x, y]) => `<button data-subxy="${x},${y}" class="${Math.abs(c.x - x) < .04 && Math.abs(c.y - y) < .04 ? "on" : ""}" title="${k}"></button>`).join("")}</div>
      <p class="faint">Yoki ko'rish oynasidagi tugmani sichqoncha bilan surib qo'ying.</p></div>
    <div class="p-sec"><h4>Yozuv <span class="faint">— bo'sh qolsa, video tilida «${esc(VT("uz").sub)}» kabi</span></h4><input class="input" data-subtext value="${esc(c.text)}" placeholder="Avtomatik (video tilida)"></div>`;
}
// panel hodisalari: true qaytarsa — hodisa shu yerda ishlangan
export function subPanelEvent(e, cfg, onChange) {
  const tg = e.target;
  if (e.type === "click") {
    const k = tg.closest("[data-subk]"); if (k) { cfg[k.dataset.subk] = k.dataset.subv; onChange(true); return true; }
    const xy = tg.closest("[data-subxy]"); if (xy) { const [x, y] = xy.dataset.subxy.split(",").map(Number); cfg.x = x; cfg.y = y; onChange(true); return true; }
  }
  if (e.type === "input") {
    if (tg.dataset.subsize !== undefined) { cfg.size = +tg.value; tg.nextElementSibling.textContent = tg.value + "%"; onChange(false); return true; }
    if (tg.dataset.subtext !== undefined) { cfg.text = tg.value; onChange(false); return true; }
  }
  return false;
}
// ko'rish oynasida sudrash: canvas, ko'rinish o'lchami, cfg olish, chizish
export function subDraggable(canvas, getCfg, isVisible, onMove, onEnd) {
  let drag = null;
  const pt = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  const down = e => { const cfg = getCfg(); if (!cfg || !isVisible()) return; const [x, y] = pt(e), R = subRect(1, 1, cfg); const W = canvas.width, H = canvas.height, rr2 = subRect(W, H, cfg);
    if (x * W >= rr2.x && x * W <= rr2.x + rr2.w && y * H >= rr2.y - rr2.h * .3 && y * H <= rr2.y + rr2.h * 1.3) { drag = { ox: x - cfg.x, oy: y - cfg.y }; canvas.setPointerCapture(e.pointerId); e.preventDefault(); canvas.style.cursor = "grabbing"; } };
  const move = e => { const cfg = getCfg(); if (!drag) { if (cfg && isVisible()) { const [x, y] = pt(e), W = canvas.width, H = canvas.height, r = subRect(W, H, cfg); canvas.style.cursor = x * W >= r.x && x * W <= r.x + r.w && y * H >= r.y && y * H <= r.y + r.h ? "grab" : ""; } return; }
    const [x, y] = pt(e); cfg.x = Math.max(.08, Math.min(.92, x - drag.ox)); cfg.y = Math.max(.06, Math.min(.94, y - drag.oy)); onMove(); };
  const up = () => { if (drag) { drag = null; canvas.style.cursor = ""; onEnd(); } };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  return () => { canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerup", up); canvas.removeEventListener("pointercancel", up); };
}
