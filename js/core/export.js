// MP4 eksport (Turon Gold): har bir shablon o'z chizish dvigatelini beradi (eng) → WebCodecs H.264 → mp4-muxer; audio WAV → ffmpeg birlashtiradi.
import { t } from "../i18n.js";

// Telefonda 2K/4K ko'p qurilmada kodlanmaydi — 720p (tez) va 1080p qoldiriladi; saqlangan 4K loyiha telefonda 1080p bo'lib chiqadi
export const QUALITIES = window.turon?.platform === "mobile" ? { "720p": 720, "1080p": 1080, "4K": 2160 } : { "1080p": 1080, "2K": 1440, "4K": 2160 };
export function exportSize(P) {
  const s = QUALITIES[P.export.quality] || 1080, l = Math.round(s * 16 / 9 / 2) * 2;
  return P.settings.ratio === "9:16" ? { w: s, h: l } : { w: l, h: s };
}
export const FPS_LIST = [24, 25, 30, 50, 60];
// accel: "gpu" — videokarta (NVENC/QuickSync/AMF), "cpu" — protsessor
async function pickConfig(w, h, fps, accel = "gpu", bitrateOverride = null) {
  const level = w * h > 2560 * 1440 ? "avc1.640033" : w * h > 1920 * 1080 ? "avc1.640032" : "avc1.640028";
  const bitrate = bitrateOverride || (w * h > 2560 * 1440 ? 40e6 : w * h > 1920 * 1080 ? 20e6 : 12e6) * (fps > 30 ? 1.5 : 1);
  const order = accel === "cpu" ? ["prefer-software", "no-preference", "prefer-hardware"] : ["prefer-hardware", "no-preference", "prefer-software"];
  for (const hw of order) {
    for (const codec of [level, "avc1.640034", "avc1.4d0034"]) {
      const cfg = { codec, width: w, height: h, bitrate, framerate: fps, hardwareAcceleration: hw, avc: { format: "avc" }, latencyMode: "quality" };
      try { const r = await VideoEncoder.isConfigSupported(cfg); if (r.supported) return { ...r.config, _hw: hw }; } catch {}
    }
  }
  throw new Error(`Bu qurilma ${w}×${h} videoni kodlay olmadi. Pastroq sifatni tanlang.`);
}

// Telefonda ffmpeg yo'q: ovoz ham shu yerda (WebCodecs AudioEncoder, AAC yoki Opus) MP4 ichiga yoziladi.
const MOBILE = () => window.turon?.platform === "mobile";
// WAV o'quvchi: butun ovozni Float32 ga aylantirmaydi (xotira tejaladi) — kerakli bo'lakni o'qiydi
function wavReader(buf) {
  const v = new DataView(buf); let o = 12, fmt = null, data = null;
  while (o + 8 <= v.byteLength) {
    const id = String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3)), sz = v.getUint32(o + 4, true);
    if (id === "fmt ") fmt = { tag: v.getUint16(o + 8, true), ch: v.getUint16(o + 10, true), rate: v.getUint32(o + 12, true), bits: v.getUint16(o + 22, true) };
    if (id === "data") { data = { off: o + 8, len: Math.min(sz, v.byteLength - o - 8) }; break; }
    o += 8 + sz + (sz & 1);
  }
  if (!fmt || !data) throw new Error("Ovoz fayli o'qilmadi.");
  const bps = fmt.bits / 8, ch = Math.min(2, fmt.ch), n = Math.floor(data.len / (bps * fmt.ch));
  const sample = p => fmt.bits === 16 ? v.getInt16(p, true) / 32768 : fmt.bits === 32 && fmt.tag === 3 ? v.getFloat32(p, true) : fmt.bits === 32 ? v.getInt32(p, true) / 2147483648 : (v.getUint8(p) - 128) / 128;
  // [s, s+len) — planar Float32 (avval 1-kanal, keyin 2-kanal)
  const planar = (s, len) => { const out = new Float32Array(len * ch); for (let c = 0; c < ch; c++) for (let i = 0; i < len; i++) out[c * len + i] = sample(data.off + ((s + i) * fmt.ch + c) * bps); return out; };
  return { rate: fmt.rate, ch, n, planar };
}
async function pickAudio(rate, ch) {
  for (const [codec, mux] of [["mp4a.40.2", "aac"], ["opus", "opus"]]) {
    const cfg = { codec, sampleRate: rate, numberOfChannels: ch, bitrate: 192000 };
    try { if ((await AudioEncoder.isConfigSupported(cfg)).supported) return { cfg, mux }; } catch {}
  }
  return null;
}
function decoderSpecificInfo(description) {
  const bytes = description instanceof ArrayBuffer
    ? new Uint8Array(description)
    : ArrayBuffer.isView(description)
      ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength)
      : null;
  if (!bytes?.length || bytes[0] !== 3) return null;
  const parse = (data, start, end, depth = 0) => {
    if (depth > 8) return null;
    for (let p = start; p < end;) {
      const tag = data[p++]; let size = 0, count = 0, byte;
      do {
        if (p >= end || count++ === 4) return null;
        byte = data[p++];
        size = size * 128 + (byte & 0x7f);
      } while (byte & 0x80);
      const stop = p + size;
      if (stop > end) return null;
      if (tag === 5) {
        const payload = data.subarray(p, stop);
        if (payload[0] === 3) return parse(payload, 0, payload.length, depth + 1);
        return payload.length ? payload : null;
      }
      if (tag === 3) {
        if (p + 3 > stop) return null;
        const flags = data[p + 2];
        p += 3;
        if (flags & 0x80) p += 2;
        if (flags & 0x40) { if (p >= stop) return null; p += 1 + data[p]; }
        if (flags & 0x20) p += 2;
      } else if (tag === 4) p += 13;
      if (p > stop) return null;
      const found = parse(data, p, stop, depth + 1);
      if (found) return found;
      p = stop;
    }
    return null;
  };
  return parse(bytes, 0, bytes.length);
}
function normalizeAudioMetadata(meta) {
  const description = meta?.decoderConfig?.description;
  const specific = decoderSpecificInfo(description);
  const first = description instanceof ArrayBuffer
    ? new Uint8Array(description)[0]
    : ArrayBuffer.isView(description)
      ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength)[0]
      : undefined;
  if (first === 3 && !specific) throw new Error("AAC audio decoder ma'lumotini MP4 uchun o'qib bo'lmadi.");
  if (!specific) return meta;
  const copy = specific.slice();
  return { ...meta, decoderConfig: { ...meta.decoderConfig, description: copy.buffer } };
}
// Ovozni video bilan birga, soniyama-soniya kodlaydi (fragmentli MP4 ikkala yo'lni ham navbat bilan kutadi)
function audioFeeder(muxer, wav, au) {
  let err = null, pos = 0;
  const enc = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, normalizeAudioMetadata(meta)), error: e => { err = e; } });
  enc.configure(au.cfg);
  return {
    until(t) {   // t soniyagacha bo'lgan ovozni yuborish
      if (err) throw err;
      const end = Math.min(wav.n, Math.ceil(t * wav.rate));
      while (pos < end) {
        const len = Math.min(wav.rate, end - pos);
        const ad = new AudioData({ format: "f32-planar", sampleRate: wav.rate, numberOfFrames: len, numberOfChannels: wav.ch, timestamp: Math.round(pos * 1e6 / wav.rate), data: wav.planar(pos, len) });
        enc.encode(ad); ad.close(); pos += len;
      }
    },
    async finish() { this.until(Infinity); await enc.flush(); enc.close(); if (err) throw err; },
    abort() { try { enc.close(); } catch {} }
  };
}

// Kompyuter: MP4 bo'laklari main.js ga (export:write) yuboriladi va diskka o'z joyiga yoziladi. backlog() — hali yozilmagan baytlar.
async function diskStream(target) {
  const id = await turon.export.open(target);
  let queued = 0, err = null, chain = Promise.resolve();
  return {
    write(data, position) {
      if (err) throw err;
      const copy = data.slice(); queued += copy.length;   // muxer buferni qayta ishlatadi — nusxa olinadi
      chain = chain.then(() => turon.export.write(id, copy, position)).then(() => { queued -= copy.length; }, e => { err = e; queued -= copy.length; });
    },
    backlog: () => queued,
    async drain() { await chain; if (err) throw err; },
    async close(audio, duration) { await this.drain(); return turon.export.finish(id, audio, { duration }); },   // ffmpeg: vaqtinchalik fayl → tekshiruv → yakuniy nom
    abort() { chain.finally(() => turon.export.abort(id)).catch(() => {}); }
  };
}

// eng: { plan:{total}, draw(canvas,t) (async bo'lishi mumkin), prepare(onStep), audio() → WAV ArrayBuffer }
const yieldUI = () => new Promise(r => { const ch = new MessageChannel(); ch.port1.onmessage = () => r(); ch.port2.postMessage(0); });   // setTimeout'dan tezroq
const abortErr = () => new DOMException("Bekor qilindi", "AbortError");
// Telefonda ovoz butun xotirada yig'iladi — shu uzunlikdan oshsa eksport boshlanmasdan oldin ogohlantiriladi
export const MOBILE_MAX_SECONDS = 20 * 60;
export async function exportVideo(P, { onProgress, signal, eng }) {
  const plan = eng.plan, longMobile = MOBILE() && plan.total > 15 * 60;
  const sizeProject = longMobile ? { ...P, export: { ...P.export, quality: "720p" } } : P;
  const { w, h } = exportSize(sizeProject);
  const requestedFps = FPS_LIST.includes(+P.export?.fps) ? +P.export.fps : 30;
  const fps = longMobile ? Math.min(requestedFps, 30) : requestedFps;
  const check = () => { if (signal?.aborted) throw abortErr(); };
  if (MOBILE() && plan.total > MOBILE_MAX_SECONDS) throw new Error(`Telefonda eng uzuni ${MOBILE_MAX_SECONDS / 60} daqiqa (ovoz xotirada yig'iladi). Videoni qismlarga bo'ling yoki kompyuter versiyasida eksport qiling.`);
  if (longMobile) onProgress("Uzun video: telefon xotirasini tejash uchun 720p, 30 FPS rejimi tanlandi…", 0);
  // kodlovchi bu o'lcham/FPS ni qo'llashini material tayyorlashdan OLDIN tekshiramiz (4K/60 va h.k.)
  const { _hw, ...config } = await pickConfig(w, h, fps, P.export?.accel || "gpu", longMobile ? 2.5e6 : null);
  const target = await turon.export.pick(P.name);
  if (!target) return null;
  check(); onProgress("Materiallar tayyorlanmoqda…", 0);
  await eng.prepare(s => onProgress(s, 0)); check();
  const surf = document.createElement("canvas"); surf.width = w; surf.height = h;
  let wav = null, au = null, enc = null, feed = null, stream = null;
  const onAbort = () => { try { stream?.abort(); } catch {} };
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    if (MOBILE()) {   // telefonda ovoz avval tayyorlanadi va videoning o'ziga yoziladi
      onProgress("Ovoz yig'ilmoqda…", 0);
      const a = await eng.audio(); check();
      if (a) { wav = wavReader(a); au = await pickAudio(wav.rate, wav.ch); if (!au) throw new Error("Bu telefon ovozni MP4 ga yoza olmadi."); }
    }
    // Video xotirada yig'ilmaydi: telefonda fragmentli MP4 faylga, kompyuterda bo'laklar vaqtinchalik faylga yoziladi
    stream = MOBILE() ? await turon.export.openStream(target, plan.total) : await diskStream(target);
    check();
    const muxer = new Mp4Muxer.Muxer({ target: new Mp4Muxer.StreamTarget({ onData: (data, position) => stream.write(data, position), chunked: true, chunkSize: (MOBILE() ? 4 : 8) * 1024 * 1024 }),
      video: { codec: "avc", width: w, height: h, frameRate: fps },
      ...(au ? { audio: { codec: au.mux, sampleRate: wav.rate, numberOfChannels: wav.ch }, firstTimestampBehavior: "offset" } : {}), fastStart: MOBILE() && !turon.export.canPatch ? "fragmented" : false });   // fragmentli MP4'ni Instagram «juda qisqa» deb rad etadi
    feed = au ? audioFeeder(muxer, wav, au) : null;
    let encErr = null;
    enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { encErr = e; } });
    enc.configure(config);
    const total = Math.ceil(plan.total * fps), t0 = performance.now();
    for (let f = 0; f < total; f++) {
      check(); if (encErr) throw encErr;
      await eng.draw(surf, f / fps);
      const vf = new VideoFrame(surf, { timestamp: Math.round(f * 1e6 / fps), duration: Math.round(1e6 / fps), alpha: "discard" });
      try { enc.encode(vf, { keyFrame: f % (fps * 2) === 0 }); } finally { vf.close(); }
      if (feed && f % fps === 0) feed.until((f + fps) / fps);   // ovoz videodan sal oldinda boradi
      while (enc.encodeQueueSize > 16) { check(); await new Promise(r => setTimeout(r, 1)); }
      while (stream.backlog() > 48 * 1024 * 1024) { check(); await new Promise(r => setTimeout(r, 20)); }   // fayl yozilishini kutish (xotira to'lmasin)
      if (f % 10 === 0) {
        const done = (f + 1) / total, el = (performance.now() - t0) / 1000, left = el / done - el, sp = (f + 1) / Math.max(.001, el);
        onProgress(`Kadrlar: ${f + 1}/${total} · ${sp.toFixed(0)} kadr/s · ${Math.max(0, Math.round(left))} s qoldi`, done * 0.85);
        await yieldUI();
      }
    }
    await enc.flush(); enc.close(); enc = null;
    if (encErr) throw encErr;
    check();
    let where = target, extra = {};
    if (MOBILE()) {
      if (feed) { onProgress("Ovoz yakunlanmoqda…", 0.9); await feed.finish(); feed = null; }
      muxer.finalize(); check();
      onProgress("Video saqlanmoqda…", 0.96);
      where = await stream.close(); check();
      extra = { gallery: !!stream.gallery, share: stream.share || null };
    } else {
      muxer.finalize();
      await stream.drain(); check();
      onProgress("Ovoz yig'ilmoqda…", 0.88);
      const audio = await eng.audio(); check();
      onProgress("MP4 saqlanmoqda va tekshirilmoqda…", 0.95);
      extra = { check: await stream.close(audio, plan.total) };   // ffmpeg: vaqtinchalik fayl → tekshiruv → yakuniy nom
      check();
    }
    onProgress("Tayyor", 1);
    try { turon.account?.event("export.mp4"); } catch {}
    return { target: where, w, h, seconds: plan.total, fps, hw: _hw, ...extra };
  } catch (er) {
    try { enc?.close(); } catch {} try { feed?.abort?.(); } catch {} try { stream?.abort(); } catch {}
    if (signal?.aborted) throw abortErr();
    throw er;
  } finally { signal?.removeEventListener("abort", onAbort); surf.width = surf.height = 0; }
}
// Kodlovchi (VideoEncoder/AudioEncoder) xatosimi — xotira/disk xatolari emas
const isEncoderError = er => /EncodingError|OperationError|NotSupportedError/.test(er?.name || "") || /encod|codec|kodla|MediaCodec/i.test(String(er?.message || er));
// Saqlash xatosi sababiga mos xabar
export function exportErrorText(er, P) {
  const msg = String(er?.message || er);
  if (/allocation failed|out of memory|Array buffer/i.test(msg)) return "Xotira yetmadi. Boshqa dasturlarni yopib qayta urinib ko'ring yoki sifatni pasaytiring (1080p).";
  if (/ENOSPC|joy qolmadi/i.test(msg)) return "Diskda joy qolmadi. Joy bo'shating yoki boshqa diskni tanlang. Mavjud fayl o'zgarmadi.";
  if (/EACCES|EPERM|ruxsati yo'q/i.test(msg)) return "Bu papkaga yozish ruxsati yo'q. Boshqa papkani tanlang.";
  if (/EBUSY|boshqa dasturda ochiq/i.test(msg)) return "Fayl boshqa dasturda ochiq. Uni yopib qayta urinib ko'ring.";
  if (/kodlay olmadi/i.test(msg)) return msg;
  return msg.slice(0, 220) + (P?.export?.accel !== "cpu" && !MOBILE() ? " — Protsessor (CPU) afzalligi bilan qayta urinib ko'ring." : "");
}

/* ---------------- Fonda render: o'ng pastki burchakdagi kichik oyna ---------------- */
// Oldin sozlamalar (FPS, GPU/CPU afzalligi) so'raladi, keyin render fonda boradi — dasturda boshqa ishlarni qilaverasiz.
let JOB = null;
export const exportBusy = () => !!JOB;
function askOptions(P, duration) {
  return new Promise(res => {
    const m = document.querySelector("#modal"), card = document.querySelector("#modalCard"), opener = document.activeElement; let o = { fps: +P.export.fps || 30, accel: P.export.accel || "gpu" };
    const longMobile = MOBILE() && duration > 15 * 60;
    try { const s = JSON.parse(localStorage.getItem("tg-export") || "{}"); if (!P.export.fps && s.fps) o.fps = s.fps; if (!P.export.accel && s.accel) o.accel = s.accel; } catch {}
    const QD = { "720p": "Tez · kichik fayl", "1080p": "YouTube uchun", "4K": "Eng tiniq · sekin" }, FD = { 24: "Kino", 30: "Odatiy", 60: "Juda silliq" };
    if (MOBILE() && !QUALITIES[P.export.quality]) P.export.quality = "1080p";
    if (MOBILE() && ![24, 30, 60].includes(o.fps)) o.fps = 30;
    if (longMobile && o.fps > 30) o.fps = 30;
    const paintM = () => { card.innerHTML = `<h3 id="exTitle">${t("Videoni saqlash")}</h3>
      <p class="ex-l">${t("Sifat")}</p><div class="ex-tiles" id="exQ">${Object.keys(QUALITIES).map(q => `<button data-v="${q}" class="${(longMobile ? q === "720p" : P.export.quality === q) ? "on" : ""}"${longMobile && q !== "720p" ? " disabled" : ""}><b>${q}</b><small>${t(QD[q] || "")}</small></button>`).join("")}</div>
      <p class="ex-l">${t("Kadr tezligi")}</p><div class="ex-tiles" id="exFps">${(longMobile ? [24, 30] : [24, 30, 60]).map(f => `<button data-v="${f}" class="${o.fps === f ? "on" : ""}"><b>${f} FPS</b><small>${t(FD[f])}</small></button>`).join("")}</div>
      <p class="faint ex-cap" id="exCap" role="status" aria-live="polite"></p>
      <p class="faint">${longMobile ? t("15 daqiqadan uzun video telefon xotirasini tejash uchun 720p va ko'pi bilan 30 FPS da render qilinadi.") + " " : ""}${t("Telefonda eng uzuni")} ${MOBILE_MAX_SECONDS / 60} ${t("daqiqa")}. ${t("Render tugagach videoni ko'rib, Ulashish orqali Galereyaga saqlang.")}</p>
      <div class="ex-act"><button class="btn gold" id="exGo">${t("Saqlashni boshlash")}</button><button class="btn ghost" id="exNo">${t("Bekor qilish")}</button></div>`; card.classList.add("ex-card"); capCheck(); };
    const paint = () => MOBILE() ? paintM() : paintD();
    const paintD = () => { card.innerHTML = `<h3 id="exTitle">${t("Eksport sozlamalari")}</h3>
      <div class="field"><label id="exFpsL">${t("Kadr tezligi (FPS)")}</label><div class="seg full" id="exFps" role="radiogroup" aria-labelledby="exFpsL">${FPS_LIST.map(f => `<button data-v="${f}" role="radio" aria-checked="${o.fps === f}" class="${o.fps === f ? "on" : ""}">${f}</button>`).join("")}</div>
        <p class="faint">${t("30 — YouTube uchun odatiy. 60 — juda silliq, lekin render 2 baravar uzoqroq.")}</p></div>
      ${MOBILE() ? `<p class="faint">${t("Telefonda eng uzuni")} ${MOBILE_MAX_SECONDS / 60} ${t("daqiqa")}. ${t("Render tugagach videoni ko'rib, Ulashish orqali Galereyaga saqlang.")}</p>` : `<div class="field"><label id="exAccL">${t("Render afzalligi")}</label><div class="seg full" id="exAcc" role="radiogroup" aria-labelledby="exAccL"><button data-v="gpu" role="radio" aria-checked="${o.accel === "gpu"}" class="${o.accel === "gpu" ? "on" : ""}">${t("Videokarta (GPU)")}</button><button data-v="cpu" role="radio" aria-checked="${o.accel === "cpu"}" class="${o.accel === "cpu" ? "on" : ""}">${t("Protsessor (CPU)")}</button></div>
        <p class="faint">${t("Bu afzallik: kodlovchi qo'llamasa, boshqasi tanlanadi. Xato bersa yoki video buzilsa — Protsessorni tanlang.")}</p></div>`}
      <p class="faint" id="exCap" role="status" aria-live="polite"></p>
      <div class="modal-actions"><button class="btn ghost" id="exNo">${t("Bekor qilish")}</button><button class="btn gold" id="exGo">${t("Eksportni boshlash")}</button></div>`; capCheck(); };
    // tanlangan o'lcham/FPS kodlovchida qo'llanishini darhol tekshiramiz (4K/60 va h.k.) — qo'llanmasa boshlash tugmasi o'chiriladi
    let capN = 0; const capCheck = async () => { const my = ++capN, sizeProject = longMobile ? { ...P, export: { ...P.export, quality: "720p" } } : P, { w, h } = exportSize(sizeProject), el = card.querySelector("#exCap"), go = card.querySelector("#exGo"); if (!el || !go || typeof VideoEncoder === "undefined") return;
      try { const c = await pickConfig(w, h, o.fps, o.accel, longMobile ? 2.5e6 : null); if (my !== capN) return; el.textContent = `${w}×${h} · ${o.fps} FPS — ${c._hw === "prefer-software" ? t("protsessor kodlovchisi") : c._hw === "prefer-hardware" ? t("videokarta kodlovchisi") : t("kodlovchi")} ${t("qo'llaydi")}`; go.disabled = false; }
      catch (er) { if (my !== capN) return; el.textContent = String(er.message || er); el.setAttribute("role", "alert"); go.disabled = true; } };
    paint(); m.hidden = false; card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-labelledby", "exTitle");
    setTimeout(() => card.querySelector("#exGo")?.focus(), 0);
    const done = v => { card.classList.remove("ex-card"); m.hidden = true; m.onclick = null; document.removeEventListener("keydown", key, true); try { opener?.focus?.(); } catch {} res(v); };
    const key = e => { if (e.key === "Escape") { e.preventDefault(); done(false); } };
    document.addEventListener("keydown", key, true);
    m.onclick = e => {
      const f = e.target.closest("#exFps button"); if (f) { o.fps = +f.dataset.v; paint(); card.querySelector(`#exFps [data-v="${o.fps}"]`)?.focus(); return; }
      const q = e.target.closest("#exQ button"); if (q) { P.export.quality = q.dataset.v; paint(); return; }
      const a = e.target.closest("#exAcc button"); if (a) { o.accel = a.dataset.v; paint(); card.querySelector(`#exAcc [data-v="${o.accel}"]`)?.focus(); return; }
      if (e.target.closest("#exGo")) { P.export.fps = o.fps; P.export.accel = o.accel; if (longMobile) P.export.quality = "720p"; try { localStorage.setItem("tg-export", JSON.stringify(o)); } catch {} done(true); }
      if (e.target.closest("#exNo") || e.target === m) done(false);
    };
  });
}
// Loyihaning o'zgarmas nusxasi: eksport paytidagi tahrir natijaga qo'shilmaydi
const snapshot = P => { try { return structuredClone(P); } catch { return JSON.parse(JSON.stringify(P)); } };
// eng — shablon dvigateli YOKI nusxadan dvigatel quruvchi funksiya (Ps => eng); after() — tugagach; seo() — "SEO'ga o'tish"
export async function runExport(P, eng, { after, seo, save } = {}) {
  if (JOB) { const tt = document.createElement("div"); tt.className = "toast"; tt.setAttribute("role", "status"); tt.textContent = t("Boshqa video render qilinmoqda — tugashini kuting"); document.body.appendChild(tt); setTimeout(() => tt.remove(), 3000); return; }
  const preview = snapshot(P), previewEng = typeof eng === "function" ? eng(preview) : eng;
  if (!await askOptions(P, previewEng.plan.total)) return;
  save?.();
  const Ps = snapshot(P), E = typeof eng === "function" ? eng(Ps) : eng;
  const ctrl = new AbortController(), dock = document.createElement("div"); dock.className = "render-dock"; dock.setAttribute("role", "region"); dock.setAttribute("aria-label", t("Render"));
  dock.innerHTML = `<div class="rd-head"><b>${t("Render")}: ${String(P.name || "Video").replace(/[<>&]/g, "")}</b><button class="icon-btn sm" data-rd="min" title="${t("Kichraytirish")}" aria-label="${t("Kichraytirish")}">–</button></div>
    <p class="rd-step" role="status" aria-live="polite">${t("Boshlanmoqda…")}</p><div class="progress" role="progressbar" aria-label="${t("Render jarayoni")}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div><div class="rd-act"><button class="btn sm ghost" data-rd="stop">${t("To'xtatish")}</button></div>`;
  if (MOBILE()) {   // telefon: CapCut kabi to'liq ekran — kadr, katta foiz, pastda tugmalar
    dock.classList.add("rd-phone");
    dock.insertAdjacentHTML("afterbegin", `<div class="rd-big"><div class="rd-prev"><canvas width="360" height="360"></canvas><div class="rd-pct">0%</div></div><p class="rd-note">${t("Eksport paytida ekranni o'chirmang")}</p></div>`);
    try { const src = document.querySelector("#cv, #stCanvas, .ed-center canvas, .stage canvas"), c = dock.querySelector(".rd-prev canvas");
      if (src?.width) { const k = Math.min(360 / src.width, 360 / src.height); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k); c.getContext("2d").drawImage(src, 0, 0, c.width, c.height); } else c.remove(); } catch {}
  }
  document.body.appendChild(dock); JOB = { ctrl, dock };
  const step = dock.querySelector(".rd-step"), bar = dock.querySelector(".progress i"), pb = dock.querySelector(".progress");
  const shareText = st => {
    if (st === "shared") return t("Ulashildi ✓");
    if (typeof st === "string" && st.startsWith("downloaded:")) return `${t("MP4 video yuklandi, lekin ulashish oynasi ochilmadi.")} (${st.slice("downloaded:".length)})`;
    if (st === "downloaded") return t("MP4 video yuklab olindi ✓");
    if (st === "cancelled") return t("Ulashish bekor qilindi — video tayyor, qayta ulashishingiz mumkin.");
    if (st === "error") return t("Ulashishda xato — qayta urinib ko'ring.");
    return "";
  };
  dock.onclick = e => { const b = e.target.closest("[data-rd]"); if (!b) return; const k = b.dataset.rd;
    if (k === "stop") { ctrl.abort(); b.disabled = true; step.textContent = t("To'xtatilmoqda…"); }
    if (k === "min") dock.classList.toggle("mini"); if (k === "x") dock.remove();
    if (k === "show" && dock._r) turon.shell.show(dock._r.target); if (k === "seo") { dock.remove(); seo?.(); }
    if (k === "share" && dock._r) {
      const result = turon.export.share?.(dock._r.target);
      if (result?.then) result.then(st => { const m = shareText(st); if (m) step.textContent = m; });
    }
    if (k === "gal" && dock._r) { b.disabled = true; turon.export.saveToGallery?.(dock._r.target).then(ok => { b.disabled = false; step.textContent = ok ? t("Galereyaga saqlandi ✓") : t("Galereyaga saqlab bo'lmadi — fayl ilova ichida. «Ulashish» → «Saqlash» ni tanlang."); }); } };
  try {
    const onProgress = (st, p) => { if (ctrl.signal.aborted) return; step.textContent = t(st); const v = Math.round(Math.min(p, .99) * 100); bar.style.width = v + "%"; pb.setAttribute("aria-valuenow", v); dock.style.setProperty("--p", p); const pc = dock.querySelector(".rd-pct"); if (pc) pc.textContent = v + "%"; };
    let r;
    try { r = await exportVideo(Ps, { signal: ctrl.signal, eng: E, onProgress }); }
    catch (er) {
      // Telefon: apparat kodlovchi yarim yo'lda xato bersa (ko'p Android'da), bir marta dasturiy kodlovchi + 720p/30 bilan qayta uriniladi
      const soft = Ps.export.accel === "cpu" && Ps.export.quality === "720p" && (+Ps.export.fps || 30) <= 30;
      if (!MOBILE() || ctrl.signal.aborted || er?.name === "AbortError" || soft || !isEncoderError(er)) throw er;
      Ps.export = { ...Ps.export, accel: "cpu", quality: "720p", fps: Math.min(30, +Ps.export.fps || 30) };
      onProgress("Kodlovchi xato berdi — 720p, oddiy rejimda qayta urinilmoqda…", 0);
      r = await exportVideo(Ps, { signal: ctrl.signal, eng: E, onProgress });
    }
    if (!r) { dock.remove(); return; }
    if (ctrl.signal.aborted) throw new DOMException("Bekor qilindi", "AbortError");
    dock._r = r; dock.classList.remove("mini"); dock.classList.add("done");
    { const pc = dock.querySelector(".rd-pct"), nt = dock.querySelector(".rd-note"); if (pc) pc.innerHTML = "✓"; if (nt) nt.textContent = t("Video tayyor"); }
    dock.querySelector(".rd-head b").textContent = t("Video tayyor!"); bar.style.width = "100%"; pb.setAttribute("aria-valuenow", 100);
    const pref = r.hw === "prefer-software" ? t("protsessor afzal ko'rilgan") : r.hw === "prefer-hardware" ? t("videokarta afzal ko'rilgan") : t("kodlovchi avtomatik");
    step.textContent = `${r.w}×${r.h} · ${r.fps} FPS · ${pref}` + (r.check?.duration ? ` · ${r.check.duration.toFixed(1)} s` : "");
    if (MOBILE()) {   // iOS brauzeri Galereyaga bevosita yozolmaydi; foydalanuvchi Share varag'idan saqlaydi
      const info = turon.export.info?.(r.target), preview = dock.querySelector(".rd-prev");
      if (preview) {
        const video = document.createElement("video");
        video.className = "rd-preview-video";
        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";
        video.src = r.target;
        preview.replaceChildren(video);
      }
      const size = info?.size ? ` · ${(info.size / 1024 / 1024).toFixed(1)} MB` : "";
      const note = dock.querySelector(".rd-note");
      if (note) note.textContent = `${info?.name || P.name || "Video"} · ${r.seconds.toFixed(1)} s${size}`;
      step.textContent = t("Galereyaga saqlashni bosing, keyin iPhone oynasidan «Videoni saqlash»ni tanlang");
      dock.querySelector(".rd-act").innerHTML = `<button class="btn sm gold" data-rd="share">${t("Galereyaga saqlash")}</button>${seo ? `<button class="btn sm" data-rd="seo">SEO</button>` : ""}<button class="icon-btn sm" data-rd="x" title="${t("Yopish")}" aria-label="${t("Yopish")}">×</button>`;
    } else
    dock.querySelector(".rd-act").innerHTML = `<button class="btn sm ghost" data-rd="show">${t("Papkada ko'rsatish")}</button>${seo ? `<button class="btn sm gold" data-rd="seo">${t("SEO'ga o'tish")}</button>` : ""}<button class="icon-btn sm" data-rd="x" title="${t("Yopish")}" aria-label="${t("Yopish")}">×</button>`;
  } catch (er) {
    if (er?.name === "AbortError") { dock.classList.add("err"); dock.querySelector(".rd-head b").textContent = t("Eksport to'xtatildi"); step.textContent = t("Video saqlanmadi. Mavjud fayl o'zgarmadi."); bar.style.width = "0%"; pb.setAttribute("aria-valuenow", 0); dock.querySelector(".rd-act").innerHTML = `<button class="icon-btn sm" data-rd="x" title="${t("Yopish")}" aria-label="${t("Yopish")}">×</button>`; setTimeout(() => dock.remove(), 6000); }
    else { dock.classList.add("err"); dock.querySelector(".rd-head b").textContent = t("Eksport xatosi"); step.textContent = exportErrorText(er, P); step.setAttribute("role", "alert");
      dock.querySelector(".rd-act").innerHTML = `<button class="icon-btn sm" data-rd="x" title="${t("Yopish")}" aria-label="${t("Yopish")}">×</button>`; }
  } finally { JOB = null; after?.(); }
}
