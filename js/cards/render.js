// Turon Gold "Kartochkalar lentasi" dvigateli: tik kartochkalar chapga uzluksiz suriladi, faol kartochka ajralib turadi.
// Ko'rinishlar: "levels" (Darajalar — rasm + rangli nishon + pastda oq izoh paneli), "evo" (Evolyutsiya — tepada yil/nom paneli + pastda buyum surati).
import { rr, fitText, wrapLines, FONT_STACK, ease, backOut, clamp01 } from "../core/gfx.js";
import { drawSub, subOf, subSfx } from "../core/subscribe.js";
import { VT } from "../core/vtext.js";
import { loadBuffer, sfxBuffer, scheduler } from "../core/audio.js";

export const SKINS = {
  levels: { name: "Darajalar", vis: 4.4, desc: "Rasm + nishon + izoh paneli" },
  evo: { name: "Evolyutsiya", vis: 3.2, desc: "Yil + nom + buyum surati" }
};
export const ACCENTS = { red: ["#e5262b", "Qizil"], gold: ["#f0a81c", "Oltin"], violet: ["#7c5cff", "Binafsha"], green: ["#19c58a", "Yashil"], blue: ["#2f7cf6", "Ko'k"], pink: ["#ec3c8b", "Pushti"] };
export function defaultCardsLook(skin = "levels") {
  return { accent: skin === "evo" ? "green" : "red", vis: SKINS[skin]?.vis || 4, musicUrl: "", musicName: "", vol: { music: 25, sfx: 50, voice: 100 }, sfx: true,
    voice: false, voiceName: "Charon", chan: "", titleOn: true, outro: true, numbers: false, glow: true, sub: subOf(null, .62), outroText: "" };
}
const titleOf = P => P.title || P.name;

// Vaqt rejasi: har kartochka — max(standart vaqt, diktor ovozi + 0.7 s)
export function cardsPlan(P) {
  const L = P.look, per = +P.settings.per || 4, intro = L.titleOn ? 3 : 0;
  let t = intro;
  const items = P.items.map((x, i) => { const v = L.voice && x.voice?.url ? x.voice.dur || 0 : 0, d = Math.max(per, v ? v + .8 : 0); const it = { i, x, s: t, d }; t += d; return it; });
  const endS = t, outroS = endS + .4;
  return { intro, items, endS, outroS, total: Math.max(1, outroS + (L.outro ? 4 : 0)), ev: items.map(it => ({ id: "whoosh_soft_06", t: it.s })) };
}
// lenta siljishi (kartochka birligida): faol kartochka markazga yaqin turadi, chekkalarda to'xtaydi
function scrollAt(plan, t, vis) {
  const n = plan.items.length, A = (vis - 1) / 2, maxO = Math.max(0, n - vis);
  if (!n) return 0;
  const mids = plan.items.map(it => ({ t: it.s + it.d / 2, o: Math.max(0, Math.min(maxO, it.i - A)) }));
  if (t <= mids[0].t) return mids[0].o;
  for (let k = 1; k < mids.length; k++) if (t <= mids[k].t) { const a = mids[k - 1], b = mids[k], p = (t - a.t) / (b.t - a.t); return a.o + (b.o - a.o) * p; }
  return mids.at(-1).o;
}
function activeAt(plan, t) { const its = plan.items; for (let i = its.length - 1; i >= 0; i--) if (t >= its[i].s) return i; return -1; }

function cover(g, im, x, y, w, h, zoom = 1) {
  const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, s = Math.max(w / iw, h / ih) * zoom;
  g.drawImage(im, x + (w - iw * s) / 2, y + (h - ih * s) / 2, iw * s, ih * s);
}
function hexPath(g, cx, cy, r) { g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; g[k ? "lineTo" : "moveTo"](cx + r * Math.cos(a), cy + r * Math.sin(a)); } g.closePath(); }
function placeholder(g, x, y, w, h, i, dark) {
  const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, dark ? "#1d2230" : "#3a2f6b"); gr.addColorStop(1, dark ? "#0b0d12" : "#7c5cff"); g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = "rgba(255,255,255,.18)"; g.font = `900 ${w * .42}px ${FONT_STACK("Montserrat")}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(i + 1), x + w / 2, y + h * .5);
}
// matnni berilgan qatorlar soniga sig'dirish (shriftni kichraytirib)
function fitLines(g, text, maxW, size, minSize, lines, weight, family = "Montserrat") {
  let s = size; for (; s > minSize; s *= .92) { g.font = `${weight} ${s}px ${FONT_STACK(family)}`; const ls = wrapLines(g, text, maxW, 99); if (ls.length <= lines) return { s, ls }; }
  g.font = `${weight} ${minSize}px ${FONT_STACK(family)}`; let ls = wrapLines(g, text, maxW, 99); if (ls.length > lines) { ls = ls.slice(0, lines); ls[lines - 1] = ls[lines - 1].replace(/\s*\S*$/, "") + "…"; } return { s: minSize, ls };
}

// bitta qatorni kenglikka sig'dirish (uzun so'z ham chiqib ketmaydi)
function fitW(g, text, maxW, size, min, weight, family = "Montserrat") {
  let s = size; for (; s > min; s *= .93) { g.font = `${weight} ${s}px ${FONT_STACK(family)}`; if (g.measureText(text).width <= maxW) break; }
  return Math.max(min, s);
}
// "4-daraja" → katta "4" + kichik "DARAJA"; "10 000 m" → "10 000" + "M"
function badgeParts(b) {
  const s = String(b).trim(), m = /^([\d.,%+×x\- ]*\d[\d.,%+×x]*)\s*[-–—]?\s*(.*)$/i.exec(s);
  return m && m[2] ? [m[1].trim(), m[2].trim()] : [s, ""];
}
// olti burchakli nishon: kartochka faollashganda sakrab chiqadi, keyin sekin "nafas oladi" va yaltiraydi
function drawHex(g, cx, cy, r, badge, acc, U, act, ap, t) {
  const pop = act ? backOut(clamp01(ap / .45)) : 1, breathe = act ? 1 + .035 * Math.sin(ap * 3.2) : 1, tilt = act ? .06 * Math.sin(ap * 2.1) * clamp01(ap / .45) : 0;
  g.save(); g.translate(cx, cy); g.rotate(tilt); g.scale(pop * breathe, pop * breathe);
  g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 16 * U; g.shadowOffsetY = 5 * U;
  hexPath(g, 0, 0, r); g.fillStyle = acc; g.fill(); g.shadowColor = "transparent";
  if (act) { g.save(); hexPath(g, 0, 0, r); g.clip(); const sx = -r * 2 + ((ap * 1.1) % 2.2) * r * 2; const gl = g.createLinearGradient(sx - r * .5, -r, sx + r * .5, r); gl.addColorStop(0, "rgba(255,255,255,0)"); gl.addColorStop(.5, "rgba(255,255,255,.35)"); gl.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gl; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); }
  g.lineWidth = 4 * U; g.strokeStyle = "rgba(255,255,255,.92)"; hexPath(g, 0, 0, r); g.stroke();
  const [big, small] = badgeParts(badge), inner = r * 1.3;   // olti burchak ichidagi xavfsiz kenglik
  g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
  const bs = fitW(g, big, small ? inner : inner * .95, (small ? .78 : .5) * r, .16 * r, 900);
  if (small) {
    const ss = fitW(g, small.toUpperCase(), inner * .92, r * .26, r * .1, 800);
    g.font = `900 ${bs}px ${FONT_STACK("Montserrat")}`; g.fillText(big, 0, -ss * .55);
    g.font = `800 ${ss}px ${FONT_STACK("Montserrat")}`; g.fillText(small.toUpperCase(), 0, bs * .42);
  } else { g.font = `900 ${bs}px ${FONT_STACK("Montserrat")}`; g.fillText(big, 0, 2 * U); }
  g.restore();
}

function drawLevel(g, x, y, w, h, it, res, L, U, act, ap, acc) {
  const capH = h * .22, r = it.x.badge ? Math.min(w * .19, h * .085) : 0, bandH = r ? r * 2 + h * .03 : 0;   // nishon uchun tepada alohida joy — rasm yuzini yopmaydi
  const im = res.img(it.x.image), imgY = y + bandH, imgH = h - capH - bandH;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (bandH) { g.fillStyle = "#f7f5f2"; g.fillRect(x, y, w, bandH); }
  g.save(); g.beginPath(); g.rect(x, imgY, w, imgH); g.clip();
  if (im) cover(g, im, x, imgY, w, imgH, 1 + (act ? .04 * ease(clamp01(ap / 3)) : 0)); else placeholder(g, x, imgY, w, imgH, it.i, false);
  g.restore();
  // izoh paneli
  g.fillStyle = "#f7f5f2"; g.fillRect(x, imgY + imgH, w, capH);
  const pad = w * .07, t = fitLines(g, it.x.title || "", w - pad * 2, 40 * U, 20 * U, 2, 900), d = it.x.desc ? fitLines(g, it.x.desc, w - pad * 2, 22 * U, 14 * U, 3, 600, "Inter") : null;
  const tot = t.ls.length * t.s * 1.08 + (d ? 8 * U + d.ls.length * d.s * 1.28 : 0);
  let ty = imgY + imgH + Math.max(capH * .08, (capH - tot) / 2);
  g.fillStyle = "#16121f"; g.textAlign = "center"; g.textBaseline = "top"; g.font = `900 ${t.s}px ${FONT_STACK("Montserrat")}`;
  t.ls.forEach(l => { g.fillText(l, x + w / 2, ty); ty += t.s * 1.08; });
  if (d) { g.fillStyle = "#5a5566"; g.font = `600 ${d.s}px ${FONT_STACK("Inter")}`; ty += 8 * U; d.ls.forEach(l => { if (ty + d.s < y + h - 4 * U) g.fillText(l, x + w / 2, ty); ty += d.s * 1.28; }); }
  // nishon (olti burchak)
  g.restore();
  // nishon kartochka chegarasidan tashqarida chizilmaydi, lekin rasmga tegmaydi (tepadagi o'z joyida)
  if (it.x.badge) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); drawHex(g, x + w / 2, y + bandH / 2 + h * .004, r, it.x.badge, acc, U, act, ap); g.restore(); }
}
function drawEvo(g, x, y, w, h, it, res, L, U, act, ap, acc) {
  const im = res.img(it.x.image), headH = h * .2;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = "#0c0e12"; g.fillRect(x, y, w, h);
  if (im) cover(g, im, x, y + headH, w, h - headH, 1 + (act ? .05 * ease(clamp01(ap / 3)) : 0)); else placeholder(g, x, y + headH, w, h - headH, it.i, true);
  const vg = g.createLinearGradient(0, y + headH, 0, y + headH + h * .12); vg.addColorStop(0, "rgba(0,0,0,.55)"); vg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = vg; g.fillRect(x, y + headH, w, h * .12);
  g.fillStyle = "#1a1d23"; g.fillRect(x, y, w, headH);
  const cx = x + w / 2, pad = w * .08;
  if (it.x.badge) { const sc = act ? backOut(clamp01(ap / .4)) : 1; g.save(); g.translate(cx, y + headH * .24); g.scale(sc, sc); g.font = `900 ${30 * U}px ${FONT_STACK("Montserrat")}`; const bw = g.measureText(it.x.badge).width + 34 * U, bh = 44 * U;
    rr(g, -bw / 2, -bh / 2, bw, bh, bh / 2); g.fillStyle = acc; g.fill(); g.fillStyle = "#06120d"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(it.x.badge, 0, 1 * U); g.restore(); }
  const t = fitLines(g, it.x.title || "", w - pad * 2, 40 * U, 20 * U, 1, 900); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `900 ${t.s}px ${FONT_STACK("Montserrat")}`; g.fillText(t.ls[0], cx, y + headH * .58);
  if (it.x.desc) { const d = fitLines(g, it.x.desc, w - pad * 2, 20 * U, 13 * U, 1, 500, "Inter"); g.fillStyle = "#a3a8b4"; g.font = `500 ${d.s}px ${FONT_STACK("Inter")}`; g.fillText(d.ls[0], cx, y + headH * .82); }
  g.restore();
}

export function drawCards(c, t, P, plan, res) {
  const g = c.getContext("2d"), W = c.width, H = c.height, U = Math.min(W, H) / 1080, L = P.look, skin = P.skin === "evo" ? "evo" : "levels", acc = (ACCENTS[L.accent] || ACCENTS.red)[0];
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = "none";
  g.fillStyle = skin === "evo" ? "#05060a" : "#111015"; g.fillRect(0, 0, W, H);
  const n = plan.items.length; if (!n) return;
  const vis = Math.max(2, +L.vis || SKINS[skin].vis), cw = W / vis, gap = Math.max(2, 5 * U), off = scrollAt(plan, t, vis), act = t >= plan.intro && t < plan.endS ? activeAt(plan, t) : -1;
  const first = Math.max(0, Math.floor(off) - 1), last = Math.min(n - 1, Math.ceil(off + vis) + 1);
  for (let i = first; i <= last; i++) {
    const it = plan.items[i], x = (i - off) * cw, isAct = i === act, ap = isAct ? t - it.s : 99;
    // kartochka paydo bo'lishi: hali navbati kelmagan, lekin ekranda turganlar biroz xira
    (skin === "evo" ? drawEvo : drawLevel)(g, x + gap / 2, 0, cw - gap, H, it, res, L, U, isAct, ap, acc);
    if (L.glow && act >= 0 && !isAct) { g.fillStyle = `rgba(0,0,0,${i > act ? .38 : .22})`; g.fillRect(x + gap / 2, 0, cw - gap, H); }
    if (L.numbers) { g.save(); g.font = `900 ${26 * U}px ${FONT_STACK("Montserrat")}`; const s = String(i + 1), bw = g.measureText(s).width + 22 * U; rr(g, x + gap / 2 + 10 * U, skin === "evo" ? H * .2 + 10 * U : 12 * U, bw, 38 * U, 10 * U); g.fillStyle = "rgba(0,0,0,.6)"; g.fill(); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s, x + gap / 2 + 10 * U + bw / 2, (skin === "evo" ? H * .2 + 10 * U : 12 * U) + 19 * U); g.restore(); }
    if (L.glow && isAct) { g.save(); g.strokeStyle = acc; g.lineWidth = 6 * U; g.shadowColor = acc; g.shadowBlur = 24 * U; g.strokeRect(x + gap / 2 + 3 * U, 3 * U, cw - gap - 6 * U, H - 6 * U); g.restore(); }
  }
  if (L.chan) { g.save(); g.font = `800 ${24 * U}px ${FONT_STACK("Montserrat")}`; const tw = g.measureText(L.chan).width + 28 * U; rr(g, W - tw - 20 * U, H - 56 * U, tw, 38 * U, 19 * U); g.fillStyle = "rgba(0,0,0,.55)"; g.fill(); g.fillStyle = "rgba(255,255,255,.85)"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(L.chan, W - tw / 2 - 20 * U, H - 37 * U); g.restore(); }
  // kirish: sarlavha
  if (t < plan.intro) { const p = clamp01(t / .5) * clamp01((plan.intro - t) / .5); g.save(); g.globalAlpha = p; g.fillStyle = "rgba(5,4,10,.72)"; g.fillRect(0, 0, W, H);
    const bw = W * .78, bh = H * .34, bx = (W - bw) / 2, by = (H - bh) / 2, sc = backOut(clamp01(t / .55)); g.translate(W / 2, H / 2); g.scale(sc, sc); g.translate(-W / 2, -H / 2);
    rr(g, bx, by, bw, bh, 28 * U); g.fillStyle = acc; g.fill(); fitText(g, titleOf(P), bx + 40 * U, by + 20 * U, bw - 80 * U, bh - 40 * U, { max: 96 * U, min: 36 * U, color: "#fff", stroke: .1, lines: 3 }); g.restore(); }
  // oxiri: obuna
  if (t >= plan.outroS && L.outro) { const d = t - plan.outroS; g.save(); g.fillStyle = `rgba(0,0,0,${clamp01(d / .5) * .6})`; g.fillRect(0, 0, W, H);
    g.globalAlpha = clamp01(d / .5); fitText(g, L.outroText || VT(P.settings?.lang).wowC, W * .1, H * .18, W * .8, H * .22, { max: 74 * U, min: 34 * U, color: "#fff", stroke: .14, lines: 2 });
    g.globalAlpha = 1; drawSub(g, W, H, L.sub, d - .5, P.settings?.lang); g.restore(); }
  if (t < .25) { g.fillStyle = `rgba(0,0,0,${1 - t / .25})`; g.fillRect(0, 0, W, H); }
}
export async function prepareCards(P, res) { await Promise.all(P.items.map(x => res.waitImg(x.image))); }
export async function scheduleCards(ctx, P, plan, t0, out) {
  const L = P.look, S = scheduler(ctx, t0, out), sb = S.bus(L.sfx ? L.vol.sfx / 100 : 0), speech = [];
  if (L.sfx) { const b = await sfxBuffer("whoosh_soft_06"); plan.ev.forEach(e => S.play(b, e.t, 0, null, sb));
    if (L.outro) for (const e of subSfx(L.sub, plan.outroS + .5)) S.play(await sfxBuffer(e.id), e.t, 0, null, sb); }
  if (L.voice) { const vb = S.bus((L.vol.voice ?? 100) / 100);
    for (const it of plan.items) { const v = it.x.voice; if (!v?.url) continue; const buf = await loadBuffer(v.url).catch(() => null); if (!buf) continue; const at = it.s + .3; S.play(buf, at, 0, null, vb); speech.push([at, at + buf.duration]); } }
  if (L.musicUrl) S.music(await loadBuffer(L.musicUrl).catch(() => null), L.vol.music / 100, speech, plan.total);
  return S.srcs;
}
// YouTube taymkodlari (har kartochka)
export function chapters(P, plan) {
  const f = s => { s = Math.floor(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  return ["0:00 " + (titleOf(P) || "Kirish"), ...plan.items.map(it => `${f(it.s)} ${[it.x.badge, it.x.title].filter(Boolean).join(" — ")}`)].join("\n");
}
