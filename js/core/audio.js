// Turon Gold audio yordamchilari: fayllarni yuklash, WAV yasash, to'lqin (peaks), ovoz effektlari (FlowCraft studio SFX).
const BUFS = new Map();
export function loadBuffer(url) {
  if (!BUFS.has(url)) {
    const p = fetch(url).then(r => { if (!r.ok) throw new Error("Audio topilmadi"); return r.arrayBuffer(); }).then(b => new OfflineAudioContext(1, 1, 48000).decodeAudioData(b));
    BUFS.set(url, p); p.catch(() => BUFS.delete(url));
  }
  return BUFS.get(url);
}
export async function durationOf(url) { return (await loadBuffer(url)).duration; }

export const SFX_LIST = ["whoosh_soft_06", "whoosh_med_04", "whoosh_med_05", "whoosh_fast_03", "whoosh_air_05", "whoosh_heavy_07", "whoosh_long_09", "riser_reveal", "impact_soft", "impact_hit", "impact_boom", "pop_soft", "pop_mid", "pop_bright", "pop_bubble", "pop_double", "paper_slide", "camera_shutter", "camera_flash", "click_ui", "click_tick", "click_wood", "click_type", "ding_soft", "ding_bell", "glitch_digital", "scribble_marker", "stamp_thud", "zip_up_015", "zip_down_015", "zip_snap_012"];
export const sfxUrl = id => "./assets/story/sfx/" + id + ".wav";
export const sfxBuffer = id => loadBuffer(sfxUrl(id)).catch(() => null);
export function previewSfx(id, vol = .7) { try { const a = new Audio(sfxUrl(id)); a.volume = vol; a.play(); } catch {} }

// AudioContext'ga ovozni vaqt bo'yicha qo'yish (preview va eksport uchun bir xil)
export function scheduler(ctx, t0, out) {
  const now = ctx.currentTime + .03, srcs = [];
  const bus = v => { const g = ctx.createGain(); g.gain.value = v; g.connect(out); return g; };
  const play = (buf, at, off, dur, dest) => { if (!buf) return; let when = now + (at - t0); off = off || 0; dur = dur ?? buf.duration - off; if (when + dur <= now) return; if (when < now) { off += now - when; dur -= now - when; when = now; } const s = ctx.createBufferSource(); s.buffer = buf; s.connect(dest); s.start(when, Math.max(0, off), Math.max(.01, dur)); srcs.push(s); };
  // fon musiqasi: diktor gapirganda pasayadi
  const music = (buf, vol, speech, total) => {
    if (!buf) return; const g = bus(vol), lvl = x => speech.some(s => x >= s[0] - .1 && x <= s[1] + .2) ? vol * .4 : vol;
    g.gain.setValueAtTime(Math.max(1e-4, lvl(t0)), now);
    speech.flat().sort((a, b) => a - b).forEach(m => { if (m > t0) g.gain.setTargetAtTime(Math.max(1e-4, lvl(m + .02)), now + (m - t0), .15); });
    const end = now + (total - t0); g.gain.setTargetAtTime(1e-4, Math.max(now + .05, end - 2), .5);
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(g); s.start(now, t0 % buf.duration); s.stop(end + .1); srcs.push(s);
  };
  return { now, srcs, bus, play, music };
}

export function wavFrom(buf, seconds) {
  const ch = buf.numberOfChannels, rate = buf.sampleRate, n = Math.min(buf.length, Math.ceil(seconds * rate));
  const out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); out.setUint32(4, 36 + n * ch * 2, true); w(8, "WAVE"); w(12, "fmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
  out.setUint16(22, ch, true); out.setUint32(24, rate, true); out.setUint32(28, rate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
  w(36, "data"); out.setUint32(40, n * ch * 2, true);
  const data = [...Array(ch)].map((_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const s = Math.max(-1, Math.min(1, data[c][i])); out.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
  return out.buffer;
}
// Eksport uchun: jadvalni OfflineAudioContext'da yozib WAV qaytarish
export async function renderWav(total, scheduleFn, rate = total > 15 * 60 ? 32000 : 48000) {
  const mobile = window.turon?.platform === "mobile";
  if (mobile) rate = 24000;
  const channels = mobile ? 1 : 2;
  const oc = new OfflineAudioContext(channels, Math.ceil(total * rate) + rate, rate);
  await scheduleFn(oc, 0, oc.destination);
  return wavFrom(await oc.startRendering(), total);
}
export function peaksOf(buf, n = 64, off = 0, dur) {
  const d = buf.getChannelData(0), sr = buf.sampleRate, a = Math.floor(off * sr), b = Math.min(d.length, dur ? a + Math.floor(dur * sr) : d.length);
  const st = Math.max(1, Math.floor((b - a) / n)), out = [];
  for (let i = 0; i < n; i++) { let m = 0; for (let j = a + i * st; j < a + (i + 1) * st && j < b; j++) { const v = Math.abs(d[j]); if (v > m) m = v; } out.push(m); }
  const max = Math.max(...out, 1e-3);
  return out.map(x => x / max);
}
export async function musicPeaks(url) { if (!url) return null; const b = await loadBuffer(url); return { p: peaksOf(b, 400), dur: b.duration }; }
