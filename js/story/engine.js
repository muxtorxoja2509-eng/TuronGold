// Hikoya videosi dvigateli (Stickman, O'zbek) — FlowCraft montaji asosida.
// Har bir gap — bitta kadr. Harakat (zoom/surilish/silkinish), kadrlararo o'tishlar, bo'limlar orasida eski Turon Gold
// o'tish effektlari, 13 filtr, sozlash (yorqinlik/kontrast/to'yinganlik), overlay (vinyetka, kino polosa, plyonka donasi,
// yorug'lik, chang), 6 xil subtitr, kadrga matn, kanal nomi, logo, musiqa (diktor gapirganda pasayadi), o'tish ovozlari.
import { loadBuffer, sfxUrl as SFXURL } from "../core/audio.js";
import { loadFont, FONTS, FONT_STACK, TRANSITIONS as TR_ALL, CINEMA, drawTransition, drawSticker, drawSubscribe, stickerXf, STICKERS, STK_ANIM as STK_ANIM_ALL } from "../core/gfx.js";
import { drawSub, subOf, subSfx, SUB_DUR } from "../core/subscribe.js";
import { renderAnim, liveAnim, animError } from "../anim/runner.js";
import { styleOf } from "../anim/styles.js";
const newCanvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

export const WIPE = 0.6, CUT = 0.45;
const ASSET = "./assets/story/";
const words = s => String(s || "").trim().split(/\s+/).filter(Boolean);

/* ---------------- tanlovlar (UI ham shulardan foydalanadi) ---------------- */
export const MOTIONS = [["none", "Yo'q"], ["auto", "Avto"], ["smart", "Aqlli (obyektga)"], ["smartOut", "Aqlli ochilish"], ["smartPan", "Aqlli surilish"], ["parallax", "Parallaks 3D"], ["in", "Yaqinlashish"], ["out", "Uzoqlashish"], ["left", "Chapga"], ["right", "O'ngga"], ["up", "Tepaga"], ["down", "Pastga"], ["zoomL", "Zoom chapga"], ["zoomR", "Zoom o'ngga"], ["shake", "Silkinish"]];
export const TRANSITIONS = TR_ALL;
export const FILTERS = [["none", "Asl"], ["warm", "Iliq"], ["cool", "Sovuq"], ["cinema", "Kino"], ["golden", "Oltin soat"], ["night", "Tun moviy"], ["greencine", "Yashil kino"], ["matte", "Mat"], ["vivid", "Yorqin"], ["bw", "Qora-oq"], ["sepia", "Sepiya"], ["vintage", "Vintage"], ["drama", "Dramatik"]];
export const OVERLAYS = [["vignette", "Vinyetka"], ["bars", "Kino polosa"], ["grain", "Plyonka donasi"], ["light", "Yorug'lik"], ["dust", "Chang"]];
export const SUB_STYLES = [["white", "Oq"], ["yellow", "Sariq"], ["bold", "Katta qalin"], ["outline", "Konturli"], ["karaoke", "Karaoke"], ["label", "Yorliq"]];
export const SUB_POS = [["bottom", "Past"], ["middle", "O'rta"], ["top", "Tepa"]];
export const FITS = [["cover", "Kesish"], ["blur", "Xira fon"], ["black", "Qora fon"]];
export const STUDIO_FONTS = FONTS;
export const SFX = ["whoosh_soft_06", "whoosh_med_04", "whoosh_med_05", "whoosh_fast_03", "whoosh_air_05", "whoosh_heavy_07", "whoosh_long_09", "riser_reveal", "impact_soft", "impact_hit", "impact_boom", "pop_soft", "pop_mid", "pop_bright", "pop_bubble", "pop_double", "paper_slide", "camera_shutter", "camera_flash", "click_ui", "click_tick", "click_wood", "click_type", "ding_soft", "ding_bell", "glitch_digital", "scribble_marker", "stamp_thud", "zip_up_015", "zip_down_015", "zip_snap_012"];
export const sfxUrl = SFXURL;

export function defaultStoryLook() {
  return { motion: "auto", trans: "smooth", sceneTrans: "auto", filter: "none", adj: { b: 0, c: 0, s: 0 }, ov: { vignette: false, bars: false, grain: false, light: false, dust: false },
    subs: true, subStyle: "white", subPos: "bottom", subSize: 100, font: "Montserrat", sceneTitle: true, titleCard: false, fit: "cover",
    music: "none", musicUrl: "", musicName: "", vol: { music: 25, voice: 100, sfx: 60 }, whoosh: "whoosh_soft_06", whooshAll: false, chan: "", logo: "", mute: {}, subBtn: { on: false, text: "OBUNA BO'LING", pos: "br", times: [.2, .9] } };
}
// Eski loyihalarni yangi ko'rinishga o'tkazish
export function ensureLook(P) {
  // obyekt joyida to'ldiriladi (almashtirilmaydi) — aks holda montajdagi o'zgarishlar yo'qoladi
  const d = defaultStoryLook(); if (!P.look) P.look = {}; const L = P.look;
  for (const k in d) if (!(k in L)) L[k] = d[k];
  for (const k of ["adj", "ov", "vol"]) { if (!L[k] || typeof L[k] !== "object") L[k] = {}; for (const j in d[k]) if (!(j in L[k])) L[k][j] = d[k][j]; }
  L.mute = L.mute || {}; if (!L.subBtn) L.subBtn = d.subBtn;
  // obuna tugmasi: yangi umumiy tizim (ko'rinish, animatsiya, o'lcham, joy, ovoz)
  if (L.subBtn.x === undefined) { const xy = { tl: [.24, .27], tr: [.76, .27], c: [.5, .47], bl: [.24, .74], br: [.76, .74] }[L.subBtn.pos] || [.76, .74]; Object.assign(L.subBtn, subOf({ x: xy[0], y: xy[1] })); if (/^OBUNA BO.LING$/i.test(L.subBtn.text || "")) L.subBtn.text = ""; }
  if ("kb" in L) { if (L.kb === false) L.motion = "none"; delete L.kb; }
  if (L.wmText && !L.chan) { L.chan = L.wmText; } delete L.wmText;
  if (L.trans && !TRANSITIONS.some(x => x[0] === L.trans)) { L.sceneTrans = L.trans; L.trans = "smooth"; }   // eski: bo'lim o'tishi
  if (L.whoosh && L.whoosh !== "none" && !SFX.includes(L.whoosh)) L.whoosh = "whoosh_soft_06";
  return L;
}

// Bitta tayyor audio aniq kesilganmi (FlowCraft usuli): unda kadr chegaralari = gaplar boshlanishi
export const continuous = P => P.voice?.mode === "single" && !!P.voice.single?.url && (P.scenes || []).every(s => s.lines.every(l => l.clip?.cont && l.clip.url === P.voice.single.url));
export function storyPlan(P) {
  const frames = []; let t = 0;
  if (continuous(P)) {
    const all = P.scenes.flatMap((sc, si) => sc.lines.map((ln, li) => ({ si, li, ln })));
    all.forEach((x, k) => { const s = k === 0 ? 0 : x.ln.clip.off, end = all[k + 1] ? all[k + 1].ln.clip.off : Math.max(x.ln.clip.off + x.ln.clip.dur, P.voice.single.dur || 0); frames.push({ si: x.si, li: x.li, s, end, ln: x.ln, first: x.li === 0, k }); });
    return { frames, total: Math.max(1, frames.length ? frames[frames.length - 1].end : 1), cont: true };
  }
  (P.scenes || []).forEach((sc, si) => sc.lines.forEach((ln, li) => {
    const clip = P.voice?.mode !== "none" ? ln.clip : null;
    const planned = P.aistudio && Number.isFinite(ln.studioSecs) && ln.studioSecs >= .5 ? ln.studioSecs : null;
    const dur = clip?.dur ? clip.dur + 0.15 : planned ?? Math.max(2.2, words(ln.text).length * 0.42);
    frames.push({ si, li, s: t, end: t + dur, ln, first: li === 0, k: frames.length }); t += dur;
  }));
  return { frames, total: Math.max(1, t) };
}
export const frameAt = (plan, t) => { let k = 0; for (let i = 0; i < plan.frames.length; i++) { if (t >= plan.frames[i].s) k = i; else break; } return plan.frames[k]; };

const AUTO_SCENE = CINEMA;
const AUTO_MOTION_OLD = ["in", "out", "left", "zoomR", "right", "zoomL", "up", "down"];
export const FILTER_CSS = {
  none: "", warm: "sepia(.22) saturate(1.2) brightness(1.03)", cool: "saturate(.9) hue-rotate(10deg) brightness(1.02)", cinema: "contrast(1.15) saturate(.92)",
  golden: "sepia(.35) saturate(1.35) brightness(1.06)", night: "brightness(.78) saturate(.75) hue-rotate(15deg)", greencine: "contrast(1.08) saturate(.85) hue-rotate(-14deg)",
  matte: "contrast(.84) brightness(1.08) saturate(.85)", vivid: "saturate(1.45) contrast(1.08)", bw: "grayscale(1) contrast(1.08)", sepia: "sepia(.9)",
  vintage: "sepia(.4) contrast(.9) saturate(.8) brightness(1.05)", drama: "contrast(1.35) saturate(1.1) brightness(.9)"
};
const FILTER_TINT = { warm: ["rgba(255,150,60,.10)", "soft-light"], cool: ["rgba(60,140,255,.14)", "soft-light"], cinema: ["rgba(0,120,140,.16)", "soft-light"], golden: ["rgba(255,170,40,.14)", "soft-light"],
  night: ["rgba(20,40,120,.30)", "multiply"], greencine: ["rgba(40,120,70,.18)", "soft-light"], vintage: ["rgba(200,160,90,.16)", "soft-light"], matte: ["rgba(30,20,40,.10)", "lighten"] };
function filterOf(L) {
  const a = L.adj || {}, f = [FILTER_CSS[L.filter] || ""];
  if (a.b) f.push(`brightness(${1 + a.b / 100})`); if (a.c) f.push(`contrast(${1 + a.c / 100})`); if (a.s) f.push(`saturate(${1 + a.s / 100})`);
  return f.join(" ").trim() || "none";
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

// Harakat: p — kadr ichidagi ulush (0..1)
const AUTO_MOTION = ["smart", "right", "smartOut", "zoomR", "smartPan", "in", "parallax", "left", "smart", "out"];
// Rasmdagi asosiy obyekt (aqlli harakat uchun): kontrast va rang to'yinganligi eng ko'p joy — tokensiz, kompyuterning o'zida
const FOCUS = new WeakMap();
export function focusOf(im) {
  if (FOCUS.has(im)) return FOCUS.get(im);
  let fp = { x: .5, y: .45 };
  try {
    const w = 64, h = Math.max(8, Math.round(64 * im.naturalHeight / im.naturalWidth)), c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, e = new Float32Array(w * h);
    const lum = i => d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
    for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
      const i = (yy * w + xx) * 4, gx = lum(i + 4) - lum(i - 4), gy = lum(i + w * 4) - lum(i - w * 4);
      const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]), sat = mx ? (mx - mn) / mx : 0;
      const cx = xx / w - .5, cy = yy / h - .45, prior = 1 - Math.min(.8, Math.hypot(cx, cy) * 1.1);
      e[yy * w + xx] = (Math.hypot(gx, gy) / 255 * .7 + sat * .3) * prior;
    }
    const sorted = Array.from(e).sort((a, b) => b - a), thr = sorted[Math.floor(sorted.length * .12)] || 0;
    let sx = 0, sy = 0, sw = 0; for (let i = 0; i < e.length; i++) if (e[i] >= thr && e[i] > 0) { sx += (i % w) * e[i]; sy += Math.floor(i / w) * e[i]; sw += e[i]; }
    if (sw) fp = { x: Math.max(.2, Math.min(.8, sx / sw / w)), y: Math.max(.2, Math.min(.8, sy / sw / h)) };
  } catch {}
  FOCUS.set(im, fp); return fp;
}
function motionOf(m, p, k, t) {
  if (m === "auto") m = AUTO_MOTION[k % AUTO_MOTION.length];
  const e = p * p * (3 - 2 * p) * .35 + p * .65;            // yumshoq, lekin to'xtamaydigan
  switch (m) {
    case "in": return { z: 1 + .12 * e, dx: 0, dy: 0 };
    case "out": return { z: 1.12 - .12 * e, dx: 0, dy: 0 };
    case "left": return { z: 1.1, dx: .04 - .08 * e, dy: 0 };
    case "right": return { z: 1.1, dx: -.04 + .08 * e, dy: 0 };
    case "up": return { z: 1.1, dx: 0, dy: .035 - .07 * e };
    case "down": return { z: 1.1, dx: 0, dy: -.035 + .07 * e };
    case "zoomL": return { z: 1.02 + .12 * e, dx: .03 * e, dy: 0 };
    case "zoomR": return { z: 1.02 + .12 * e, dx: -.03 * e, dy: 0 };
    case "shake": return { z: 1.07, dx: Math.sin(t * 23) * .006 + Math.sin(t * 7.1) * .004, dy: Math.cos(t * 19) * .006 };
    default: return { z: 1, dx: 0, dy: 0 };
  }
}
// Animatsion kadrlar: video (Veo bilan jonlantirilgan yoki tayyor mp4)
const VIDS = new Map();
export const LIVE = { playing: false };
function vidOf(url) {
  let v = VIDS.get(url);
  if (!v) { v = document.createElement("video"); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: "auto", src: url }); VIDS.set(url, v); }
  return v;
}
function vidTime(v, l) { const d = v.duration || 0; return d ? l % Math.max(.1, d - .05) : 0; }
// eksportda: kerakli videolarni aynan shu vaqtga qo'yish
export async function seekVideos(plan, t) {
  const f = frameAt(plan, t), list = [f, plan.frames[f.k - 1]].filter(x => x?.ln.video);
  for (const x of list) {
    const v = vidOf(x.ln.video), l = x === f ? t - x.s : x.end - x.s, want = vidTime(v, l);
    try { v.pause(); } catch {}
    if (Math.abs(v.currentTime - want) < .004 && v.readyState >= 2) continue;
    await new Promise(ok => { let done = false; const fin = () => { if (!done) { done = true; v.removeEventListener("seeked", fin); ok(); } }; v.addEventListener("seeked", fin); v.currentTime = want; setTimeout(fin, 1500); });
  }
}
// AI Animatsiya kadrlari (kod qafasda chiziladi): ko'rishda — oxirgi tayyor kadr, eksportda — aynan shu vaqt
const EXP = new Map(); let ANIM_REDRAW = null;
export const setAnimRedraw = fn => { ANIM_REDRAW = fn; };
export function releaseAnimExport() { for (const frame of EXP.values()) frame.bmp.close(); EXP.clear(); }
export async function prepareAnims(P, plan, t, W, H) {
  const f = frameAt(plan, t);
  if (!f) return;
  const prev = plan.frames[f.k - 1], { win } = frameTransition(P, f, prev);
  const list = [f, t - f.s < win ? prev : null].filter(x => x?.ln.anim && !x.ln.useImage);
  const keys = new Set(list.map(x => x.ln.animGlobal ? "global-" + P.id : "k" + x.k));
  for (const [key, frame] of EXP) if (!keys.has(key)) { frame.bmp.close(); EXP.delete(key); }
  for (const x of list) {
    const isGlobal = !!x.ln.animGlobal;
    const d = isGlobal ? plan.total : (x.end - x.s);
    const local = isGlobal ? Math.max(0, Math.min(plan.total, t)) : Math.max(0, Math.min(d, x === f ? t - x.s : d - .001));
    const key = isGlobal ? "global-" + P.id : "k" + x.k;
    const cached = EXP.get(key);
    if (cached?.code === x.ln.anim && cached.t === local && cached.w === W && cached.h === H) continue;
    try {
      const bmp = await renderAnim(key, x.ln.anim, local, d, W, H, styleOf(P), 6000);
      cached?.bmp.close();
      EXP.set(key, { bmp, code: x.ln.anim, t: local, w: W, h: H });
    } catch (error) {
      cached?.bmp.close(); EXP.delete(key);
      if (x.ln.studioVisual) throw new Error(`${x.k + 1}-sahna renderi tugamadi. ${error.message}`);
    }
  }
}
export function pauseVideos() { VIDS.forEach(v => { try { v.pause(); } catch {} }); }
// Kadr rasmi (filtr bilan, matnsiz)
// Rasmning video o'lchamiga moslangan nusxasi (harakat/zoom uchun 1.35× zaxira bilan). Juda katta manbani har kadrda chizish sekin.
const SHRUNK = new WeakMap();
function shrunk(im, W, H) {
  if (im._el || !(im instanceof HTMLImageElement || im instanceof HTMLCanvasElement || (typeof ImageBitmap !== "undefined" && im instanceof ImageBitmap))) return im;
  const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height; if (!iw || !ih) return im;
  const k = Math.max(W / iw, H / ih) * 1.35; if (k >= .85) return im;
  let m = SHRUNK.get(im); if (!m) SHRUNK.set(im, m = {});
  const key = W + "x" + H; if (m[key]) return m[key];
  const c = newCanvas(Math.round(iw * k), Math.round(ih * k)), x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, c.width, c.height);
  return m[key] = c;
}
function drawImage(g, W, H, f, l, P, res, t) {
  const L = P.look;
  let im = res.img(f.ln.image);
  if (f.ln.video) {
    const v = vidOf(f.ln.video), want = vidTime(v, l);
    if (LIVE.playing) { if (v.paused) v.play().catch(() => {}); if (Math.abs(v.currentTime - want) > .35) v.currentTime = want; }
    else if (!LIVE.exporting) { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - want) > .05) v.currentTime = want; }
    if (v.readyState >= 2 && v.videoWidth) im = { naturalWidth: v.videoWidth, naturalHeight: v.videoHeight, _el: v };
  }
  if (f.ln.anim && !f.ln.useImage) {   // AI / HTML animatsiya sahnasi
    const isGlobal = !!f.ln.animGlobal, d = isGlobal ? plan.total : (f.end - f.s), tm = isGlobal ? Math.max(0, Math.min(plan.total, t)) : Math.max(0, Math.min(d, l));
    const key = isGlobal ? "global-" + P.id : "k" + f.k, bmp = LIVE.exporting ? EXP.get(key)?.bmp : liveAnim(key, f.ln.anim, tm, d, W, H, styleOf(P), ANIM_REDRAW);
    g.save(); g.fillStyle = "#0d0a1a"; g.fillRect(0, 0, W, H);
    if (bmp) { g.filter = filterOf(L); g.drawImage(bmp, 0, 0, W, H); g.filter = "none"; }
    else { g.fillStyle = "rgba(255,255,255,.35)"; g.font = `800 ${H * .035}px "Segoe UI", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(animError(key) ? "Sahna kodida xato: " + animError(key).slice(0, 60) : "Animatsiya chizilmoqda…", W / 2, H / 2); }
    g.restore(); return;
  }
  g.save(); g.fillStyle = "#0d0a1a"; g.fillRect(0, 0, W, H);
  if (!im) {
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "#2a1d55"); gr.addColorStop(1, "#120a2a"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(255,255,255,.35)"; g.font = `800 ${H * .04}px "Segoe UI", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(`${f.k + 1}-kadr: rasm qo'yilmagan`, W / 2, H / 2); g.restore(); return;
  }
  const iw = im.naturalWidth, ih = im.naturalHeight, dur = f.end - f.s, p = Math.min(1, Math.max(0, l / dur));
  const src = shrunk(im, W, H);   // katta rasm har kadrda kichraytirilmasin — bir marta video o'lchamiga keltiriladi (telefonda tez)
  if (im._el) {   // video kadr: kamera harakatisiz, butun kadrni to'ldiradi (video o'zi harakatlanadi)
    g.filter = filterOf(L); const s = Math.max(W / iw, H / ih) * 1.01, w = iw * s, h = ih * s; g.drawImage(im._el, (W - w) / 2, (H - h) / 2, w, h); g.filter = "none";
    const tint = FILTER_TINT[L.filter]; if (tint) { g.globalCompositeOperation = tint[1]; g.fillStyle = tint[0]; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; }
    g.restore(); return;
  }
  let mname = f.ln.motion || L.motion; if (mname === "auto") mname = AUTO_MOTION[f.k % AUTO_MOTION.length];
  const mv = motionOf(mname, p, f.k, t), fit = L.fit || "cover", smart = /^smart|parallax/.test(mname);
  g.filter = filterOf(L);
  const cover = Math.max(W / iw, H / ih), contain = Math.min(W / iw, H / ih);
  const mismatch = Math.abs(iw / ih - W / H) > .08;
  if (fit !== "cover" && mismatch) {
    if (fit === "blur") { const s = cover * 1.1; g.filter = filterOf(L) + " blur(" + Math.round(W / 60) + "px) brightness(.6)"; g.drawImage(src, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s); g.filter = filterOf(L); }
    else { g.fillStyle = "#000"; g.fillRect(0, 0, W, H); }
    const s = contain * mv.z, w = iw * s, h = ih * s; g.drawImage(src, (W - w) / 2 + mv.dx * W, (H - h) / 2 + mv.dy * H, w, h);
  } else if (smart) {
    const fp = focusOf(im), e = p * p * (3 - 2 * p) * .4 + p * .6, s0 = cover, w0 = iw * s0, h0 = ih * s0, x0 = (W - w0) / 2, y0 = (H - h0) / 2;
    const Sx = x0 + fp.x * w0, Sy = y0 + fp.y * h0;   // obyektning ekrandagi joyi
    let z, ax, ay;
    if (mname === "smart") { z = 1 + .2 * e; ax = Sx + (W / 2 - Sx) * e * .5; ay = Sy + (H / 2 - Sy) * e * .5; }
    else if (mname === "smartOut") { z = 1.2 - .2 * e; ax = Sx + (W / 2 - Sx) * (1 - e) * .5; ay = Sy + (H / 2 - Sy) * (1 - e) * .5; }
    else if (mname === "smartPan") { z = 1.16; const from = fp.x > .5 ? -1 : 1; ax = Sx + from * W * .06 * (1 - e); ay = Sy; }
    else { z = 1.08 + .06 * e; ax = Sx + Math.sin(p * Math.PI) * W * .02; ay = Sy; }
    const w = w0 * z, h = h0 * z; let x = ax - fp.x * w, y = ay - fp.y * h;
    x = Math.min(0, Math.max(W - w, x)); y = Math.min(0, Math.max(H - h, y));   // chekkada bo'sh joy qolmasin
    if (mname === "parallax") {   // parallaks: fon sekinroq, markaz tezroq — chuqurlik hissi
      g.drawImage(src, x - (p - .5) * W * .02, y, w, h);
      g.save(); g.beginPath(); g.ellipse(Sx, Sy, W * .26, H * .34, 0, 0, Math.PI * 2); g.clip(); g.drawImage(src, x + (p - .5) * W * .025, y - H * .006, w * 1.012, h * 1.012); g.restore();
    } else g.drawImage(src, x, y, w, h);
  } else { const s = cover * mv.z, w = iw * s, h = ih * s; g.drawImage(src, (W - w) / 2 + mv.dx * W, (H - h) / 2 + mv.dy * H, w, h); }
  g.filter = "none";
  const tint = FILTER_TINT[L.filter]; if (tint) { g.globalCompositeOperation = tint[1]; g.fillStyle = tint[0]; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; }
  g.restore();
}

/* ---------------- overlay ---------------- */
let GRAIN = null;
function grain() {
  if (GRAIN) return GRAIN; GRAIN = newCanvas(256, 256); const x = GRAIN.getContext("2d"), d = x.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); return GRAIN;
}
const rnd = s => { const x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); };
function drawOverlays(g, W, H, t, L) {
  const O = L.ov || {};
  if (O.light) { const x = W * (.25 + .5 * (.5 + .5 * Math.sin(t * .35))), gr = g.createRadialGradient(x, H * .1, 0, x, H * .1, W * .7); gr.addColorStop(0, "rgba(255,170,80,.35)"); gr.addColorStop(1, "rgba(255,120,40,0)"); g.save(); g.globalCompositeOperation = "screen"; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore(); }
  if (O.grain) { const gc = grain(), pat = g.createPattern(gc, "repeat"), fr = Math.floor(t * 24); g.save(); g.globalAlpha = .1; g.globalCompositeOperation = "overlay"; g.translate(-(rnd(fr) * 256), -(rnd(fr + 3) * 256)); g.fillStyle = pat; g.fillRect(0, 0, W + 256, H + 256); g.restore(); }
  if (O.dust) { const fr = Math.floor(t * 12), U = Math.min(W, H) / 1080; g.save(); g.fillStyle = "rgba(255,255,255,.55)"; for (let i = 0; i < 26; i++) { const a = rnd(fr * 31 + i), b = rnd(fr * 17 + i * 7), r = (.6 + rnd(i * 3 + fr) * 2.2) * U; if (rnd(i + fr * 5) > .55) { g.globalAlpha = .25 + rnd(i * 9 + fr) * .5; g.beginPath(); g.arc(a * W, b * H, r, 0, 6.283); g.fill(); } } g.restore(); }
  if (O.vignette) { const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) * .6); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.62)"); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  if (O.bars) { const h = H * .1; g.fillStyle = "#000"; g.fillRect(0, 0, W, h); g.fillRect(0, H - h, W, h); }
}

/* ---------------- matnlar ---------------- */
function layoutWords(g, text, width) {
  const ws = words(text), lines = []; let line = [], lw = 0; const sp = g.measureText(" ").width;
  for (const w of ws) { const ww = g.measureText(w).width; if (line.length && lw + sp + ww > width) { lines.push({ ws: line, w: lw }); line = []; lw = 0; } lw += (line.length ? sp : 0) + ww; line.push(w); }
  if (line.length) lines.push({ ws: line, w: lw }); return { lines, sp };
}
function drawSubs(g, W, H, f, l, L) {
  const U = Math.min(W, H) / 1080, st = L.subStyle || "white", big = st === "bold" ? 1.25 : 1, size = 50 * U * (L.subSize / 100) * big;
  g.save(); g.font = `${st === "bold" ? 900 : 800} ${size}px ${FONT_STACK(L.font)}`; g.textBaseline = "middle"; g.textAlign = "left";
  const { lines, sp } = layoutWords(g, f.ln.text, W * (W > H ? .78 : .86)), shown = lines.slice(0, 3), lh = size * 1.22, bh = shown.length * lh;
  const barsH = L.ov?.bars ? H * .1 : 0, pos = L.subPos || "bottom";
  const y0 = pos === "top" ? Math.max(150 * U, barsH + 40 * U) + lh / 2 : pos === "middle" ? H / 2 - bh / 2 + lh / 2 : H - Math.max(80 * U, barsH + 40 * U) - bh + lh / 2;
  const total = words(f.ln.text).length, dur = f.end - f.s, said = st === "karaoke" ? Math.ceil(total * Math.min(1, l / Math.max(.5, dur * .92))) : total;
  let n = 0;
  shown.forEach((ln, i) => {
    const y = y0 + i * lh; let x = W / 2 - ln.w / 2;
    if (st === "label") { const pad = size * .35; rr(g, x - pad, y - lh / 2 + size * .05, ln.w + pad * 2, lh - size * .1, size * .2); g.fillStyle = "rgba(0,0,0,.72)"; g.fill(); }
    ln.ws.forEach(w => {
      n++; const ww = g.measureText(w).width;
      g.lineJoin = "round";
      if (st === "outline") { g.lineWidth = size * .22; g.strokeStyle = "#fff"; g.strokeText(w, x, y); g.fillStyle = "#111"; g.fillText(w, x, y); }
      else {
        if (st !== "label") { g.lineWidth = size * (st === "bold" ? .22 : .16); g.strokeStyle = "rgba(0,0,0,.92)"; g.strokeText(w, x, y); }
        g.fillStyle = st === "yellow" ? "#ffd23f" : st === "karaoke" ? (n <= said ? "#ffd23f" : "#fff") : "#fff"; g.fillText(w, x, y);
      }
      x += ww + sp;
    });
  });
  g.restore();
}
function drawTexts(g, W, H, f, l, P, res) {
  const L = P.look, U = Math.min(W, H) / 1080, top = (L.ov?.bars ? H * .1 : 0);
  // Kanal nomi tepada bo'lsa, bo'lim sarlavhasi ustiga tushmasligi uchun pastroqqa tushiriladi
  let y = top + (L.chan ? 84 * U : 44 * U);
  const hasSceneBanner = L.sceneTitle && f.first && P.scenes[f.si]?.title;
  if (hasSceneBanner && L.titleCard && f.si > 0 && l < 1.6) {   // bo'lim kartochkasi: butun ekran, oq fon, qizil yozuv
    const a = Math.min(1, (1.6 - l) / .4), title = P.scenes[f.si].title, sc = 1 + .04 * Math.min(1, l / 1.6);
    g.save(); g.globalAlpha = Math.max(0, a); g.fillStyle = "#fbfaf7"; g.fillRect(0, 0, W, H);
    g.translate(W / 2, H * .46); g.scale(sc, sc); g.fillStyle = "#c8102e"; g.textAlign = "center"; g.textBaseline = "middle";
    let fs = 150 * U; g.font = `700 ${fs}px ${FONT_STACK("Lora")}`; while (g.measureText(title).width > W * .84 && fs > 50 * U) { fs *= .9; g.font = `700 ${fs}px ${FONT_STACK("Lora")}`; }
    g.fillText(title, 0, 0); g.restore();
  } else if (hasSceneBanner && !L.titleCard && l < 2.6) {
    const a = Math.min(1, l / .3, (2.6 - l) / .4), title = P.scenes[f.si].title;
    g.save(); g.globalAlpha = Math.max(0, a); g.font = `900 ${40 * U}px ${FONT_STACK(L.font)}`;
    const tw = Math.min(W * .82, g.measureText(title).width + 56 * U);
    rr(g, 46 * U, y, tw, 72 * U, 14 * U); g.fillStyle = "rgba(10,6,30,.82)"; g.fill(); g.fillStyle = "#ffd23f"; g.fillRect(46 * U, y, 9 * U, 72 * U);
    g.fillStyle = "#fff"; g.textBaseline = "middle"; g.textAlign = "left"; g.fillText(title, 72 * U, y + 36 * U, tw - 40 * U); g.restore();
    y += 90 * U;
  }
  if (f.ln.caption) {   // kadrga matn (sarlavha va subtitr bilan to'qnashmaydi)
    const a = Math.min(1, l / .35);
    g.save(); g.globalAlpha = a; g.font = `900 ${50 * U}px ${FONT_STACK(L.font)}`; g.textAlign = "center"; g.textBaseline = "middle";
    const cy = L.subPos === "top" ? Math.max(y + 160 * U, H * .32) : L.subPos === "middle" ? y + 48 * U : Math.max(y + 44 * U, top + 145 * U);
    const tw = Math.min(W * .84, g.measureText(f.ln.caption).width + 64 * U);
    rr(g, W / 2 - tw / 2, cy - 42 * U, tw, 84 * U, 16 * U); g.fillStyle = "rgba(255,210,63,.95)"; g.fill();
    g.fillStyle = "#1a1030"; g.fillText(f.ln.caption, W / 2, cy + 2 * U, tw - 36 * U); g.restore();
  }
  if (L.subs && f.ln.text) drawSubs(g, W, H, f, l, L);
  if (L.chan) { g.save(); g.font = `800 ${28 * U}px ${FONT_STACK(L.font)}`; g.textAlign = "left"; g.textBaseline = "top"; g.fillStyle = "rgba(255,255,255,.78)"; g.shadowColor = "rgba(0,0,0,.65)"; g.shadowBlur = 6 * U; g.fillText(L.chan, 34 * U, top + 24 * U); g.restore(); }
  const lg = L.logo ? res.img(L.logo) : null;
  if (lg) { const h = H * .09, w = lg.naturalWidth / lg.naturalHeight * h; g.save(); g.globalAlpha = .92; g.drawImage(lg, W - w - 30 * U, top + 24 * U, w, h); g.restore(); }
}

/* ---------------- kadrlararo o'tish (core/gfx.js) ---------------- */
export const transOf = (P, f) => f.ln.trans || P.look.trans || "smooth";

let A = null, B = null;
function frameTransition(P, f, prev) {
  const L = P.look;
  let tk = transOf(P, f); if (tk.startsWith("g:")) tk = "smooth";
  const sceneChange = prev && f.first && L.sceneTrans !== "none" && L.sceneTrans !== "same";
  const kind = sceneChange ? (L.sceneTrans === "auto" || !TRANSITIONS.some(x => x[0] === L.sceneTrans) ? AUTO_SCENE[f.si % AUTO_SCENE.length] : L.sceneTrans) : tk;
  return { kind, win: sceneChange || CINEMA.includes(kind) ? WIPE : kind === "none" ? 0 : CUT };
}
export function drawStory(c, t, P, plan, res) {
  if (!plan.frames.length) return;
  const g = c.getContext("2d"), W = c.width, H = c.height; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = "none";
  const f = frameAt(plan, t), l = t - f.s, prev = plan.frames[f.k - 1], L = P.look;
  const { kind, win } = frameTransition(P, f, prev);
  if (prev && l < win) {
    if (!A || A.width !== W || A.height !== H) { A = newCanvas(W, H); B = newCanvas(W, H); }
    drawImage(A.getContext("2d"), W, H, prev, prev.end - prev.s, P, res, t);
    drawImage(B.getContext("2d"), W, H, f, l, P, res, t);
    drawTransition(g, W, H, A, B, kind, l / win);
  } else drawImage(g, W, H, f, l, P, res, t);
  drawOverlays(g, W, H, t, L);
  drawStickers(g, W, H, f, l, t);
  drawTexts(g, W, H, f, l, P, res);
  drawSubscribeAt(g, W, H, t, plan, L, P.settings?.lang);
  if (t < .3) { g.fillStyle = `rgba(0,0,0,${1 - t / .3})`; g.fillRect(0, 0, W, H); }
}

/* ---------------- stikerlar (core/gfx.js — o'zimiz chizgan to'plam) ---------------- */
export const STK_POS = [["tl", "Chap tepa"], ["tr", "O'ng tepa"], ["c", "Markaz"], ["bl", "Chap past"], ["br", "O'ng past"]];
export const STK_ANIM = STK_ANIM_ALL;
export { STICKERS };
const POSXY = { tl: [.24, .27], tr: [.76, .27], c: [.5, .47], bl: [.24, .64], br: [.76, .64] };
const backOut = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
function drawStickers(g, W, H, f, l, t) {
  const list = (f.ln.stk || []).filter(s => s.type === "st" || s.type === "sub"); if (!list.length) return;
  const U = Math.min(W, H) / 1080, left = f.end - f.s - l;
  list.forEach(s => {
    const d = l - (s.at ?? .15); if (d < 0) return;
    const [px, py] = POSXY[s.pos] || POSXY.br;
    g.save(); stickerXf(g, s.anim, px * W, py * H, d, left, W);
    try { drawSticker(g, s.type === "sub" ? "sub" : s.id, 300 * U * (s.size || 1), d, s.text); } catch {}
    g.restore();
  });
}
export const subStart = (rel, plan) => Math.max(.3, Math.min(plan.total - SUB_DUR, rel * plan.total));
function drawSubscribeAt(g, W, H, t, plan, L, lang) {
  const sb = L.subBtn; if (!sb || !sb.on || !sb.times || !sb.times.length) return;
  sb.times.forEach(rel => { const d = t - subStart(rel, plan); if (d >= 0 && d <= SUB_DUR) drawSub(g, W, H, sb, d, lang); });
}

/* ---------------- shriftlar (core/gfx.js) ---------------- */
export const loadStudioFont = name => loadFont(FONTS[name] ? name : "Montserrat");
export async function prepareStory(P, res) {
  ensureLook(P);
  await Promise.all([...P.scenes.flatMap(s => s.lines.map(l => res.waitImg(l.image))), P.look.logo ? res.waitImg(P.look.logo) : null]);
  await loadStudioFont(P.look.font); if (P.look.titleCard) await loadFont("Lora");
  // animatsion kadrlar (video) yuklanishini kutish
  await Promise.all(P.scenes.flatMap(s => s.lines.filter(l => l.video).map(l => { const v = vidOf(l.video); return v.readyState >= 2 ? null : new Promise(ok => { v.addEventListener("loadeddata", ok, { once: true }); v.addEventListener("error", ok, { once: true }); setTimeout(ok, 8000); }); })));
  await loadFont("Montserrat");
}

/* ---------------- ovoz (preview va eksport uchun bitta jadval) ---------------- */
export async function scheduleStory(ctx, P, plan, t0, out) {
  const L = ensureLook(P), srcs = [], now = ctx.currentTime + .03;
  const bus = v => { const g = ctx.createGain(); g.gain.value = v; g.connect(out); return g; };
  const vb = bus(L.mute.voice ? 0 : L.vol.voice / 100), sb = bus(L.mute.sfx ? 0 : L.vol.sfx / 100);
  const play = (buf, at, off, dur, dest) => { let when = now + (at - t0); off = off || 0; dur = dur ?? buf.duration - off; if (when + dur <= now) return; if (when < now) { off += now - when; dur -= now - when; when = now; } const s = ctx.createBufferSource(); s.buffer = buf; s.connect(dest); s.start(when, Math.max(0, off), Math.max(.01, dur)); srcs.push(s); };
  const speech = [], wb = L.whoosh && L.whoosh !== "none" ? await loadBuffer(sfxUrl(L.whoosh)).catch(() => null) : null;
  if (plan.cont) {   // butun audio bitta ijroda — gaplar va kadrlar aynan mos
    const b = await loadBuffer(P.voice.single.url).catch(() => null);
    if (b) { play(b, 0, 0, Math.min(b.duration, plan.total), vb); plan.frames.forEach(f => speech.push([f.ln.clip.off, f.ln.clip.off + f.ln.clip.dur - .2])); }
  }
  for (const f of plan.frames) {
    const c = P.voice?.mode !== "none" && !plan.cont ? f.ln.clip : null;
    if (c?.url) { const b = await loadBuffer(c.url).catch(() => null); if (b) { play(b, f.s, c.off || 0, Math.min(c.dur, b.duration - (c.off || 0)), vb); speech.push([f.s, f.s + c.dur]); } }
    if (wb && f.k > 0 && !f.ln.sfx && (f.first || (L.whooshAll && transOf(P, f) !== "none"))) play(wb, f.s - .12, 0, null, sb);
    if (f.ln.sfx && SFX.includes(f.ln.sfx)) { const fb = await loadBuffer(sfxUrl(f.ln.sfx)).catch(() => null); if (fb) play(fb, f.s, 0, null, sb); }
    // AI animatsiya sahnasining ovoz effektlari (sahna ichidagi vaqt bo'yicha)
    if (P.aistudio && Array.isArray(f.ln.animSfx)) for (const e of f.ln.animSfx.slice(0, 8)) { if (!SFX.includes(e.id)) continue; const at = f.s + Math.max(0, Math.min(+e.t || 0, (f.end ?? f.s + 99) - f.s)); const fb = await loadBuffer(sfxUrl(e.id)).catch(() => null); if (fb) play(fb, at, 0, null, sb); }
  }
  // obuna tugmasi ovozlari (chiqish + bosilish)
  if (L.subBtn?.on) for (const rel of L.subBtn.times || []) for (const e of subSfx(L.subBtn, subStart(rel, plan))) { const b = await loadBuffer(sfxUrl(e.id)).catch(() => null); if (b) play(b, e.t, 0, null, sb); }
  let mb = null;
  if (!L.mute.music && L.musicUrl) mb = await loadBuffer(L.musicUrl).catch(() => null);   // musiqa — faqat foydalanuvchining o'z fayli
  if (mb) {
    const mv = L.vol.music / 100, g = bus(mv), lvl = x => speech.some(s => x >= s[0] - .1 && x <= s[1] + .2) ? mv * .45 : mv;
    g.gain.setValueAtTime(Math.max(1e-4, lvl(t0)), now);
    speech.flat().sort((a, b) => a - b).forEach(m => { if (m > t0) g.gain.setTargetAtTime(Math.max(1e-4, lvl(m + .02)), now + (m - t0), .15); });
    const end = now + (plan.total - t0); g.gain.setTargetAtTime(1e-4, Math.max(now + .05, end - 2), .5);
    const s = ctx.createBufferSource(); s.buffer = mb; s.loop = true; s.connect(g); s.start(now, t0 % mb.duration); s.stop(end + .1); srcs.push(s);
  }
  return srcs;
}
