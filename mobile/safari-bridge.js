// Turon Gold — iPhone Safari (PWA / Bosh ekranga qo'shish) ko'prigi.
// App Store / Sideloadly / kompyutersiz to'g'ridan-to'g'ri iPhone Safari'da ishlaydi:
// loyihalar va media IndexedDB'da saqlanadi, tayyor MP4 video Ulashish (Photos / Files / Telegram) orqali yuklanadi.
import { models } from "../js/data.js";

const VERSION = window.TURON_VERSION || "2.1.6";
const PLATFORM = "ios";
const RELEASES = "https://github.com/hamroz-2003/turon-gold-releases/releases";

/* ---------------- yordamchilar ---------------- */
function b64(buf) {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(s) { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
const safeId = id => /^[a-z0-9-]{8,64}$/i.test(id || "") ? id : null;
const safeName = n => String(n).replace(/[^\w.\-]+/g, "_").slice(0, 60);
const uniq = name => { const i = name.lastIndexOf("."), ext = i > 0 ? name.slice(i) : "", base = i > 0 ? name.slice(0, i) : name; return `${base}-${Date.now().toString(36)}${Math.random().toString(16).slice(2, 6)}${ext}`; };
const mp4Name = name => {
  let n = safeName(String(name || "turon-video").replace(/\.[^.]+$/, "")).replace(/[._-]+$/, "");
  return `${n || "turon-video"}.mp4`;
};
const mp4Blob = blob => {
  if (!(blob instanceof Blob) || blob.size < 1000) return null;
  return blob.type === "video/mp4" ? blob : new Blob([blob], { type: "video/mp4" });
};
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const noop = () => () => {};
const mimeOf = url => /\.png(\?|$)/i.test(url) ? "image/png" : /\.webp(\?|$)/i.test(url) ? "image/webp" : "image/jpeg";
const numOf = name => { const m = /^(\d+)(?=[\s._\-)]|$)/.exec(String(name).replace(/\.[^.]+$/, "").trim()); return m ? +m[1] : 0; };
const ACCEPT = { image: "image/*", audio: "audio/*", visual: "image/*,video/*", video: "video/*", music: "audio/*" };

function pickFiles(accept, multiple) {
  return new Promise(ok => {
    const i = document.createElement("input");
    i.type = "file"; i.accept = accept; i.multiple = !!multiple;
    i.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    let done = false;
    const finish = files => { if (done) return; done = true; i.remove(); ok(files); };
    i.onchange = () => finish([...(i.files || [])]);
    i.addEventListener("cancel", () => finish([]));
    window.addEventListener("focus", function f() { window.removeEventListener("focus", f); setTimeout(() => { if (!i.files?.length) finish([]); }, 1500); });
    document.body.appendChild(i); i.click();
  });
}

/* ---------------- IndexedDB: loyihalar + media ---------------- */
let DB_PROM = null;
function db() {
  return DB_PROM ||= new Promise((ok, bad) => {
    const rq = indexedDB.open("turon-safari-v1", 1);
    rq.onupgradeneeded = () => {
      const d = rq.result;
      if (!d.objectStoreNames.contains("projects")) d.createObjectStore("projects", { keyPath: "id" });
      if (!d.objectStoreNames.contains("media")) d.createObjectStore("media", { keyPath: "key" });
    };
    rq.onerror = () => bad(rq.error);
    rq.onsuccess = () => ok(rq.result);
  });
}
async function idbGet(storeName, key) {
  const d = await db();
  return new Promise((ok, bad) => {
    const r = d.transaction(storeName, "readonly").objectStore(storeName).get(key);
    r.onsuccess = () => ok(r.result || null);
    r.onerror = () => bad(r.error);
  });
}
async function idbPut(storeName, val) {
  const d = await db();
  return new Promise((ok, bad) => {
    const tx = d.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(val);
    tx.oncomplete = () => ok();
    tx.onerror = () => bad(tx.error);
  });
}
async function idbAll(storeName) {
  const d = await db();
  return new Promise((ok, bad) => {
    const r = d.transaction(storeName, "readonly").objectStore(storeName).getAll();
    r.onsuccess = () => ok(r.result || []);
    r.onerror = () => bad(r.error);
  });
}
async function idbDel(storeName, key) {
  const d = await db();
  return new Promise((ok, bad) => {
    const tx = d.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => ok();
    tx.onerror = () => bad(tx.error);
  });
}

const keyToBlobUrl = new Map();
const blobUrlToKey = new Map();

async function ensureBlobUrl(key) {
  if (keyToBlobUrl.has(key)) return keyToBlobUrl.get(key);
  const rec = await idbGet("media", key);
  if (!rec?.blob) return null;
  const u = URL.createObjectURL(rec.blob);
  keyToBlobUrl.set(key, u);
  blobUrlToKey.set(u, key);
  return u;
}

async function saveMedia(projectId, name, bytes, mimeHint) {
  const id = safeId(projectId); if (!id) throw new Error("Loyiha topilmadi.");
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const ext = (String(name).match(/\.([a-z0-9]+)$/i)?.[1] || "bin").toLowerCase();
  const mime = mimeHint || ({ png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", wav: "audio/wav", mp3: "audio/mpeg", mp4: "video/mp4", webm: "video/webm" }[ext] || "application/octet-stream");
  const key = `${id}/${uniq(safeName(name))}`;
  const blob = new Blob([u], { type: mime });
  await idbPut("media", { key, projectId: id, blob, mime, created: Date.now() });
  const blobUrl = URL.createObjectURL(blob);
  keyToBlobUrl.set(key, blobUrl);
  blobUrlToKey.set(blobUrl, key);
  return blobUrl;
}

async function dehydrate(obj) {
  let s = JSON.stringify(obj);
  for (const [bUrl, mKey] of blobUrlToKey.entries()) {
    if (s.includes(bUrl)) s = s.split(bUrl).join("tgm://" + mKey);
  }
  return JSON.parse(s);
}

async function hydrate(obj) {
  let s = JSON.stringify(obj);
  const keys = [...new Set([...s.matchAll(/tgm:\/\/([^"\\]+)/g)].map(m => m[1]))];
  for (const k of keys) {
    const bUrl = await ensureBlobUrl(k);
    if (bUrl) s = s.split("tgm://" + k).join(bUrl);
  }
  return JSON.parse(s);
}

async function bytesOf(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("Fayl topilmadi.");
  return new Uint8Array(await r.arrayBuffer());
}

/* ---------------- sozlamalar va API kalitlar ---------------- */
const settings = () => lsGet("tg-settings", {});
const PROVIDERS = {
  gemini: { name: "Gemini", test: k => ["https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": k } }] },
  openai: { name: "OpenAI", test: k => ["https://api.openai.com/v1/models", { headers: { Authorization: "Bearer " + k } }] },
  anthropic: { name: "Claude", test: k => ["https://api.anthropic.com/v1/models?limit=1", { headers: { "x-api-key": k, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" } }] },
  azure: { name: "Microsoft Azure", test: k => { const [region, key] = azureKey(k); return [`https://${region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, { headers: { "Ocp-Apim-Subscription-Key": key } }]; } },
  elevenlabs: { name: "ElevenLabs", test: k => ["https://api.elevenlabs.io/v1/user", { headers: { "xi-api-key": k } }] },
  pixabay: { name: "Pixabay", test: k => ["https://pixabay.com/api/?per_page=3&q=car&key=" + encodeURIComponent(k), {}] },
  pexels: { name: "Pexels", test: k => ["https://api.pexels.com/v1/search?per_page=1&query=car", { headers: { Authorization: k } }] }
};
const azureKey = k => k.includes("|") ? k.split("|") : ["westeurope", k];
const allKeys = () => lsGet("tg-keys", []);
let VAULT = null;
function vault() {
  return VAULT ||= new Promise((ok, bad) => {
    const rq = indexedDB.open("tg-vault", 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore("k");
    rq.onerror = () => bad(rq.error);
    rq.onsuccess = () => {
      const d = rq.result, get = d.transaction("k").objectStore("k").get("aes");
      get.onsuccess = async () => {
        if (get.result) return ok(get.result);
        const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
        const put = d.transaction("k", "readwrite").objectStore("k").put(key, "aes");
        put.onsuccess = () => ok(key); put.onerror = () => bad(put.error);
      };
      get.onerror = () => bad(get.error);
    };
  });
}
async function seal(text) { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await vault(), new TextEncoder().encode(text))); const o = new Uint8Array(12 + ct.length); o.set(iv); o.set(ct, 12); return "e:" + b64(o); }
async function unseal(v) { if (!String(v).startsWith("e:")) return String(v); const u = unb64(v.slice(2)); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: u.subarray(0, 12) }, await vault(), u.subarray(12))); }
(async () => { try { const list = allKeys(); if (!list.some(k => !String(k.secret).startsWith("e:"))) return; for (const k of list) if (!String(k.secret).startsWith("e:")) k.secret = await seal(k.secret); lsSet("tg-keys", list); } catch {} })();
const mask = k => k.length > 10 ? k.slice(0, 4) + "…" + k.slice(-4) : "••••";
const publicKey = k => ({ id: k.id, provider: k.provider, label: k.label, status: k.status || "unknown", checked: k.checked || 0, models: k.models || {} });
async function keysOf(provider) {
  const keys = allKeys().filter(k => k.provider === provider && k.status !== "bad");
  if (!keys.length) throw new Error(`${PROVIDERS[provider]?.name || provider} kaliti kiritilmagan. Sozlamalar → API kalitlar bo'limida qo'shing.`);
  return Promise.all(keys.map(k => unseal(k.secret)));
}
async function withKeys(provider, call) {
  let last = "";
  for (const key of await keysOf(provider)) {
    let r;
    try { r = await call(key); } catch { throw new Error("Internetga ulanib bo'lmadi. Aloqani tekshiring."); }
    if (r.ok) return r;
    const text = await r.text();
    let msg = text; try { const j = JSON.parse(text); msg = j.error?.message || j.message || j.detail?.message || text; } catch {}
    last = `${PROVIDERS[provider].name} xatosi (${r.status}): ${msg}`.slice(0, 400);
    if (![401, 403, 429, 500, 503].includes(r.status)) break;
  }
  throw new Error(last || "Javob kelmadi.");
}

/* ---------------- Gemini & Audio ---------------- */
const GEMINI_FALLBACK = {
  text: ["gemini-3.8-flash", "gemini-flash-latest", "gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-flash-lite-latest"],
  tts: ["gemini-3.8-flash-tts", "gemini-3.1-flash-tts-preview", "gemini-3.8-flash-lite-tts"],
  image: ["gemini-3.1-flash-image", "gemini-3.1-flash-image-preview", "gemini-3-pro-image"]
};
const geminiKind = m => /tts/i.test(m) ? "tts" : /image|banana/i.test(m) ? "image" : "text";
async function gemini(model, body) {
  const chain = [model, ...GEMINI_FALLBACK[geminiKind(model)].filter(x => x !== model)];
  let lastErr = null;
  for (const m of chain) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await withKeys("gemini", key => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
          method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body) }));
        return r.json();
      } catch (e) {
        lastErr = e; const s = String(e.message || e);
        if (/\((404|400)\)/.test(s) && /not found|no longer available|not supported|unsupported/i.test(s)) break;
        if (/\((503|500|429)\)/.test(s)) { if (attempt === 0) { await new Promise(ok => setTimeout(ok, 2000)); continue; } break; }
        throw e;
      }
    }
  }
  throw lastErr || new Error("Gemini javob bermadi.");
}
const textOf = res => (res?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim();
const textModel = () => models(settings()).text;

function wavBytes(int16, rate) {
  const n = int16.length * 2, b = new ArrayBuffer(44 + n), v = new DataView(b);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n, true);
  new Int16Array(b, 44).set(int16); return new Uint8Array(b);
}
// Uzun audio: 16 kHz mono PCM, so'ng ~4 daqiqalik bo'laklarga (pauza joyidan) bo'linadi — har biri Gemini'ga alohida
async function pcm16(url) {
  const data = await bytesOf(url);
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const buf = await ac.decodeAudioData(data.buffer.slice(0)); ac.close?.();
  const rate = 16000, len = Math.ceil(buf.duration * rate);
  const off = new OfflineAudioContext(1, len, rate), src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
  const f = (await off.startRendering()).getChannelData(0), pcm = new Int16Array(f.length);
  for (let i = 0; i < f.length; i++) pcm[i] = Math.max(-32767, Math.min(32767, Math.round(f[i] * 32767)));
  return { pcm, rate, total: buf.duration };
}
function audioChunks({ pcm, rate }, maxSec = 240) {
  const out = [], win = rate * 8, fr = Math.round(rate * .05);
  let a = 0;
  while (a < pcm.length) {
    let b = Math.min(pcm.length, a + maxSec * rate);
    if (b < pcm.length) {   // oxirgi 8 soniya ichidan eng jim joy — so'z o'rtasidan kesilmaydi
      let best = b, low = Infinity;
      for (let p = b - win; p + fr <= b; p += fr) { let e = 0; for (let i = p; i < p + fr; i += 4) e += Math.abs(pcm[i]); if (e < low) { low = e; best = p + (fr >> 1); } }
      b = best;
    }
    out.push({ wav: wavBytes(pcm.subarray(a, b), rate), off: a / rate, dur: (b - a) / rate });
    a = b;
  }
  return out;
}
async function smallWav(url) {
  const data = await bytesOf(url);
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const buf = await ac.decodeAudioData(data.buffer.slice(0)); ac.close?.();
  const rate = 16000, len = Math.ceil(buf.duration * rate);
  const off = new OfflineAudioContext(1, len, rate), src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
  const r = await off.startRendering(), f = r.getChannelData(0), out = new Int16Array(f.length);
  for (let i = 0; i < f.length; i++) out[i] = Math.max(-32767, Math.min(32767, Math.round(f[i] * 32767)));
  if (out.length * 2 > 18 * 1024 * 1024) throw new Error("Audio juda uzun (maks ~9 daqiqa). Bo'laklarga bo'ling.");
  return { wav: wavBytes(out, rate), total: buf.duration };
}
const pcmLevel = pcm => { let s = 0, hi = 0; for (let i = 0; i < pcm.length; i++) { const v = pcm[i] / 32768; s += v * v; if (Math.abs(v) > .02) hi++; } return { rms: Math.sqrt(s / Math.max(1, pcm.length)), voiced: hi / Math.max(1, pcm.length) }; };
function normalize(pcm, target = .085) { const { rms } = pcmLevel(pcm); if (!rms) return pcm; const g = Math.min(4, target / rms), out = new Int16Array(pcm.length); for (let i = 0; i < pcm.length; i++) out[i] = Math.max(-32767, Math.min(32767, Math.round(pcm[i] * g))); return out; }
function cleanSpeech(t) {
  return String(t || "").replace(/https?:\/\/\S+/g, " ").replace(/\[[^\]]*\]|\{[^}]*\}|<[^>]*>/g, " ")
    .replace(/\((?:[^()]*?\b(?:pause|music|sfx|sound|laugh|sigh|whisper|narrator|scene|beat|pauza|musiqa|sahna|kulgi|ovoz)\b[^()]*?)\)/gi, " ")
    .replace(/^\s*(?:diktor|hikoyachi|narrator|speaker|voice ?over|vo|host|boshlovchi|muallif|ovoz|kadr|frame|scene|sahna|line|qator)\s*\d*\s*[:：\-–—]\s*/gim, "")
    .replace(/^\s*(?:\d{1,3}[.)]|[-•*#>]+)\s+/gm, "").replace(/[*_#~`|^\\]+/g, " ")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, " ").replace(/\s*\/\s*/g, " ").replace(/\s+/g, " ").trim();
}
function trimSpeech(pcm, rate) {
  const fr = Math.round(rate * .02), n = Math.floor(pcm.length / fr); if (n < 6) return pcm;
  const rms = new Float32Array(n), zcr = new Float32Array(n);
  for (let f = 0; f < n; f++) { let e = 0, z = 0, prev = 0; for (let i = 0; i < fr; i++) { const v = pcm[f * fr + i] / 32768; e += v * v; if (i && (v >= 0) !== (prev >= 0)) z++; prev = v; } rms[f] = Math.sqrt(e / fr); zcr[f] = z / fr; }
  const sorted = Array.from(rms).sort((x, y) => x - y), p95 = sorted[Math.floor(n * .95)] || 0; if (!p95) return pcm;
  const strong = f => rms[f] > p95 * .14 && zcr[f] < .32;
  let first = 0; while (first < n && !strong(first)) first++;
  let last = n - 1; while (last > first && !strong(last)) last--;
  if (first >= last) return pcm;
  let end = last; for (let k = 1; k <= 10 && last + k < n; k++) { const f = last + k; if (rms[f] > p95 * .06 && zcr[f] < .45) end = f; else break; }
  const startF = Math.max(0, first - 4), endF = Math.min(n, end + 1 + 6);
  const out = pcm.slice(startF * fr, endF * fr), total = out.length;
  const fin = Math.min(total, Math.round(rate * .012)), fout = Math.min(total, Math.round(rate * .09));
  for (let i = 0; i < fin; i++) out[i] = Math.round(out[i] * (i / fin));
  for (let i = 0; i < fout; i++) { const j = total - 1 - i; out[j] = Math.round(out[j] * (i / fout)); }
  const tailFrom = Math.max(0, (end + 1 - startF) * fr);
  for (let i = tailFrom; i < total; i++) if (Math.abs(out[i]) < p95 * 32768 * .05) out[i] = 0;
  return out;
}
function wavPcm(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); let o = 12;
  while (o + 8 <= v.byteLength) { const id = String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3)), sz = v.getUint32(o + 4, true);
    if (id === "data") { const len = Math.min(sz, v.byteLength - o - 8) >> 1, out = new Int16Array(len); for (let i = 0; i < len; i++) out[i] = v.getInt16(o + 8 + i * 2, true); return out; }
    o += 8 + sz + (sz & 1); }
  return null;
}
function ttsPlan(say, tone) {
  const chars = say.replace(/\s+/g, " ").length, expect = Math.max(.8, chars / 13);
  const head = attempt => attempt < 2
    ? `${tone ? "Voice direction: " + tone + ". " : ""}Read the transcript below aloud exactly as written, word for word, in a full clear confident voice${attempt ? ", a bit louder" : ""}, never whispering. Say nothing else.\n\n### TRANSCRIPT\n${say}`
    : `Say exactly this, nothing more:\n${say}`;
  const judge = (dur, rms) => { const extra = dur > expect * 1.6 + 1.5, short = dur < expect * .45 - .3; return { extra, short, off: Math.abs(dur - expect) / expect, score: (extra || short ? 0 : 2) + (rms >= .045 ? 1 : 0) }; };
  return { head, expect, judge };
}
async function azureTts(voice, say) {
  const name = voice.slice(3), lang = name.split("-").slice(0, 2).join("-");
  const esc2 = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const r = await withKeys("azure", k => { const [region, key] = azureKey(k);
    return fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, { method: "POST", headers: { "Ocp-Apim-Subscription-Key": key, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "riff-24khz-16bit-mono-pcm" },
      body: `<speak version="1.0" xml:lang="${lang}"><voice name="${name}">${esc2(say)}</voice></speak>` }); });
  const pcm = wavPcm(new Uint8Array(await r.arrayBuffer()));
  if (!pcm || !pcm.length) throw new Error("Azure ovoz qaytarmadi.");
  return { pcm, rate: 24000 };
}

const EL_MODELS = ["eleven_v4", "eleven_v3"];
const EL_LANG = { uz: "uz", "uz-Cyrl": "uz", kaa: "uz", ru: "ru", en: "en", kk: "kk", ky: "ky", tg: "tg", tk: "tk", de: "de", fr: "fr", pt: "pt", es: "es", tr: "tr", az: "az" };

/* ---------------- litsenziya ---------------- */
const API = "https://xwykzyaowaiiezwutnzn.supabase.co/functions/v1";
const LICENSE_PUBLIC_KEY = "95YQuY5v2gIZVVM4SP37M9mAH0wOLTVlKc3473LndzE=";
const acc = (() => { const s = lsGet("tg-account", {}); if (!s.install_id) s.install_id = (crypto.randomUUID?.() || String(Date.now())) + "-" + Math.random().toString(16).slice(2, 10); if (s.stats === undefined) s.stats = true; if (s.crashConsent === undefined) s.crashConsent = false; lsSet("tg-account", s); return s; })();
const accSave = () => lsSet("tg-account", acc);
let accEvents = {}, accListeners = new Set(), tokCache = { t: null, p: null };
const b64u = s => unb64(String(s).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(s).length + 3) % 4));
async function checkToken(t) {
  const [body, sig] = String(t || "").split("."); if (!body || !sig) return null;
  try {
    const p = JSON.parse(new TextDecoder().decode(b64u(body))); if (!p || p.v !== 1) return null;
    try {
      const key = await crypto.subtle.importKey("raw", unb64(LICENSE_PUBLIC_KEY), { name: "Ed25519" }, false, ["verify"]);
      if (!await crypto.subtle.verify({ name: "Ed25519" }, key, b64u(sig), new TextEncoder().encode(body))) return null;
    } catch (er) { if (er?.name !== "NotSupportedError" && !/Ed25519|not supported/i.test(String(er?.message || er))) return null; }
    return p;
  } catch { return null; }
}
async function tok() { if (tokCache.t !== acc.token) tokCache = { t: acc.token, p: acc.token ? await checkToken(acc.token) : null }; return tokCache.p; }
async function accStatus() {
  const cfg = acc.config || {}, t = await tok(), now = Date.now() / 1000;
  let state = "none";
  if (acc.blocked) state = acc.blocked;
  else if (t) state = t.lexp <= now ? "expired" : t.exp <= now ? "offline_expired" : "active";
  const requireLicense = !!cfg.access && cfg.access.require_license !== false;
  return {
    state, plan: t?.plan || acc.plan || null, expires_at: acc.expires_at || (t ? new Date(t.lexp * 1000).toISOString() : null),
    offline_until: t ? new Date(t.exp * 1000).toISOString() : null, checked: acc.checked || 0,
    require_license: requireLicense, allowed: !requireLicense || state === "active",
    maintenance: cfg.maintenance || { on: false }, must_update: !!cfg.must_update, min_version: cfg.min_version || null, update: cfg.update || null,
    features: cfg.features || null, announcements: cfg.announcements || [], seen: acc.seen || [],
    stats: acc.stats !== false, crashConsent: !!acc.crashConsent, version: VERSION, platform: PLATFORM
  };
}
async function accEmit() { const s = await accStatus(); accListeners.forEach(fn => { try { fn(s); } catch {} }); }
async function accCall(fn, body, method = "POST") {
  const url = method === "GET" ? `${API}/${fn}?${new URLSearchParams(body)}` : `${API}/${fn}`;
  const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), 15000);
  try { const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: method === "POST" ? JSON.stringify(body) : undefined, signal: ctrl.signal }); const j = await r.json().catch(() => ({})); return { status: r.status, ...j }; }
  catch { return { status: 0, ok: false, error: "offline" }; }
  finally { clearTimeout(to); }
}
async function accApply(r) {
  if (r.ok && r.token) { acc.token = r.token; acc.plan = r.plan; acc.expires_at = r.expires_at; acc.blocked = null; if (r.config) acc.config = r.config; }
  else if (["blocked", "revoked", "device_revoked", "expired"].includes(r.error)) { acc.blocked = r.error; acc.token = ""; }
  acc.checked = Date.now(); accSave(); await accEmit();
}
async function accBeat() {
  const ev = acc.stats ? accEvents : {}; accEvents = {};
  if (acc.token) {
    const r = await accCall("heartbeat", { token: acc.token, install_id: acc.install_id, platform: PLATFORM, app_version: VERSION, events: ev });
    if (r.status === 0) { for (const [k, n] of Object.entries(ev)) accEvents[k] = (accEvents[k] || 0) + n; await accEmit(); return; }
    if (r.error === "bad_token") acc.token = "";
    await accApply(r);
  } else {
    const r = await accCall("config", { platform: PLATFORM, v: VERSION }, "GET");
    if (r.ok && r.config) { acc.config = { ...(acc.config || {}), ...r.config }; acc.checked = Date.now(); accSave(); }
    await accEmit();
  }
}

/* ---------------- Safari video ulashish / yuklab olish ---------------- */
const exportedBlobs = new Map();
const downloadBlob = (blob, name) => {
  const u = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = u; a.download = name; a.style.display = "none";
  document.body.appendChild(a); a.click();
  setTimeout(() => a.remove(), 1500);
  return u;
};
function readVideoDuration(blob, expectedDuration) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const u = URL.createObjectURL(blob);
    let done = false;
    const finish = (error, duration) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(u);
      if (error) reject(error);
      else resolve(duration);
    };
    const timer = setTimeout(() => finish(new Error("MP4 davomiyligini tekshirib bo'lmadi.")), 10000);
    video.preload = "metadata";
    const verify = duration => {
      if (!Number.isFinite(duration) || duration <= 1) return false;
      if (Number.isFinite(expectedDuration) && expectedDuration > 0) {
        const tolerance = expectedDuration > 15 * 60 ? 3 : 1.5;
        if (Math.abs(duration - expectedDuration) > tolerance) {
          finish(new Error(`MP4 video to'liq yozilmadi: ${duration.toFixed(1)} / ${expectedDuration.toFixed(1)} s.`));
          return true;
        }
      }
      finish(null, duration);
      return true;
    };
    video.onloadedmetadata = () => {
      const duration = video.duration;
      if (verify(duration)) return;
      if (!Number.isFinite(duration) || duration === Infinity) {
        video.onseeked = () => verify(video.currentTime);
        try { video.currentTime = 1e10; } catch { finish(new Error("MP4 video davomiyligi noto'g'ri.")); }
        return;
      }
      finish(new Error("MP4 video davomiyligi noto'g'ri."));
    };
    video.onerror = () => finish(new Error("MP4 video iPhone brauzerida ochilmadi."));
    video.src = u;
  });
}
async function shareExportedVideo(urlOrName) {
  const entry = exportedBlobs.get(urlOrName) || [...exportedBlobs.values()].pop();
  if (!entry) return "error";
  try {
    const blob = mp4Blob(entry.blob);
    if (!blob) return "error";
    const name = mp4Name(entry.name);
    const file = new File([blob], name, { type: "video/mp4", lastModified: Date.now() });
    if (typeof navigator.share !== "function") {
      downloadBlob(blob, name);
      return "downloaded:share-unavailable";
    }
    const filesSupported = typeof navigator.canShare === "function"
      ? navigator.canShare({ files: [file] })
      : null;
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (er) {
      if (/Abort/i.test(er?.name || er?.message || "")) return "cancelled";
      downloadBlob(blob, name);
      return `downloaded:${er?.name || "share-error"}${filesSupported === false ? ":files-unsupported" : ""}`;
    }
  } catch (er) {
    if (/Abort/i.test(er?.name || er?.message || "")) return "cancelled";
    const fallbackBlob = mp4Blob(entry.blob);
    if (!fallbackBlob) return "error";
    downloadBlob(fallbackBlob, mp4Name(entry.name));
    return `downloaded:${er?.name || "file-error"}`;
  }
}

/* ---------------- window.turon ---------------- */
const SAFARI_FLOW_MSG = "iPhone Safari versiyasida rasmlar «AI API (Gemini / OpenAI)» yoki qo'lda «Prompt & Fayl» orqali yaratiladi (yoki flow.google.com da rasm yuklab, shu yerga qo'ying).";
const openUrl = url => { if (/^https?:\/\//.test(url || "")) window.open(url, "_blank", "noopener"); };

window.turon = {
  platform: "mobile",
  safari: true,
  version: async () => VERSION,
  device: async () => {
    let raw = localStorage.getItem("tg-safari-device");
    if (!raw) { raw = crypto.randomUUID?.() || (Date.now() + "-" + Math.random()); localStorage.setItem("tg-safari-device", raw); }
    const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("turon-safari|" + raw));
    return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, "0")).join("");
  },
  gatePing: async p => {
    if (!/^[KT][0-9A-HJKMNP-TV-Z]{12}$/.test(p?.device || "")) return null;
    try {
      const r = await fetch("https://xwykzyaowaiiezwutnzn.supabase.co/rest/v1/rpc/gate_ping", { method: "POST", headers: { apikey: "sb_publishable_5Y-2rIdjYg_XBOVUQivs5Q_vQKFFsQR", "Content-Type": "application/json" },
        body: JSON.stringify({ p_device: p.device, p_name: String(p.name || "").slice(0, 60), p_telegram: String(p.telegram || "").slice(0, 40), p_platform: "ios", p_version: VERSION }) });
      if (r.status === 404) return { ok: true, unsupported: true }; if (!r.ok) return null;
      const j = await r.json(); return j && typeof j === "object" ? { ok: !!j.ok, blocked: !!j.blocked, reason: String(j.reason || "").slice(0, 300), messages: (Array.isArray(j.messages) ? j.messages : []).slice(0, 10) } : null;
    } catch { return null; }
  },
  gateAck: async p => { try { const r = await fetch("https://xwykzyaowaiiezwutnzn.supabase.co/rest/v1/rpc/gate_ack", { method: "POST", headers: { apikey: "sb_publishable_5Y-2rIdjYg_XBOVUQivs5Q_vQKFFsQR", "Content-Type": "application/json" }, body: JSON.stringify({ p_device: p.device, p_ids: (p.ids || []).slice(0, 20) }) }); return r.ok; } catch { return false; } },
  update: async () => { await accBeat().catch(() => {}); return "Sizda eng yangi Safari versiya: " + VERSION; },
  updates: { state: async () => ({ state: "idle", packaged: false, appVersion: VERSION }), install: async () => false, onChange: noop },
  settings: { get: async () => settings(), set: async patch => { const next = { ...settings(), ...patch }; lsSet("tg-settings", next); return next; } },
  account: {
    status: () => accStatus(),
    activate: async key => {
      const r = await accCall("activate", { key: String(key || "").slice(0, 64), install_id: acc.install_id, platform: PLATFORM, os_version: navigator.userAgent.slice(0, 120), app_version: VERSION });
      if (r.ok) { await accApply(r); return { ok: true, status: await accStatus() }; }
      const MSG = { invalid_key: "Kalit noto'g'ri.", expired: "Bu kalitning muddati tugagan.", blocked: "Bu kalit bloklangan.", revoked: "Bu kalit bekor qilingan.", device_revoked: "Qurilma uzilgan.", device_limit: "Qurilma limiti to'lgan.", rate_limited: "Juda ko'p urinish.", offline: "Internet yo'q." };
      return { ok: false, error: MSG[r.error] || "Server xatosi." };
    },
    logout: async () => { acc.token = ""; acc.plan = null; acc.expires_at = null; acc.blocked = null; accSave(); await accEmit(); return accStatus(); },
    refresh: async () => { await accBeat(); return accStatus(); },
    prefs: async p => { if (typeof p?.stats === "boolean") acc.stats = p.stats; if (typeof p?.crashConsent === "boolean") acc.crashConsent = p.crashConsent; if (p?.seen) acc.seen = [...new Set([...(acc.seen || []), String(p.seen)])].slice(-50); accSave(); await accEmit(); return accStatus(); },
    event: name => { if (/^[a-z0-9_.:-]{1,48}$/.test(String(name))) accEvents[name] = Math.min(1000, (accEvents[name] || 0) + 1); },
    error: () => {},
    onChange: fn => { accListeners.add(fn); return () => accListeners.delete(fn); }
  },
  keys: {
    list: async () => allKeys().map(publicKey),
    add: async (provider, key) => {
      key = String(key || "").trim(); if (key.length < 20) throw new Error("Kalit juda qisqa.");
      const list = allKeys();
      for (const k of list) if (k.provider === provider && await unseal(k.secret).catch(() => "") === key) throw new Error("Bu kalit allaqachon qo'shilgan.");
      const item = { id: crypto.randomUUID?.() || String(Date.now()), provider, label: provider === "azure" && key.includes("|") ? key.split("|")[0] + " · " + mask(key.split("|")[1]) : mask(key), secret: await seal(key), status: "unknown" };
      list.push(item); lsSet("tg-keys", list); return publicKey(item);
    },
    remove: async id => { lsSet("tg-keys", allKeys().filter(k => k.id !== id)); return true; },
    test: async id => {
      const list = allKeys(), k = list.find(x => x.id === id); if (!k) throw new Error("Kalit topilmadi.");
      const pv = PROVIDERS[k.provider]; if (!pv) throw new Error("Noma'lum xizmat.");
      const [url, opts] = pv.test(await unseal(k.secret));
      const r = await fetch(url, opts).catch(() => null);
      k.status = !r ? "offline" : r.ok ? "ok" : "bad"; k.checked = Date.now(); lsSet("tg-keys", list); return publicKey(k);
    },
    testModel: async (id, model) => {
      const list = allKeys(), k = list.find(x => x.id === id); if (!k) throw new Error("Kalit topilmadi.");
      const key = await unseal(k.secret), m = encodeURIComponent(String(model || ""));
      const U = { gemini: [`https://generativelanguage.googleapis.com/v1beta/models/${m}`, { headers: { "x-goog-api-key": key } }], openai: [`https://api.openai.com/v1/models/${m}`, { headers: { Authorization: "Bearer " + key } }], anthropic: [`https://api.anthropic.com/v1/models/${m}`, { headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" } }] }[k.provider];
      if (!U || !model) throw new Error("Tekshirib bo'lmaydi.");
      const r = await fetch(U[0], U[1]).catch(() => null);
      const status = !r ? "offline" : r.ok ? "ok" : r.status === 404 ? "missing" : r.status === 401 || r.status === 403 ? "denied" : "error";
      k.models = { ...(k.models || {}), [model]: { status, checked: Date.now(), code: r?.status || 0 } }; lsSet("tg-keys", list); return publicKey(k);
    }
  },
  ai: {
    generate: (model, body) => gemini(model, body),
    text: async ({ provider, model, prompt, json, schema, temperature = 0.9 }) => {
      if (provider === "openai") {
        const r = await withKeys("openai", key => fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key }, body: JSON.stringify({ model, temperature, messages: [{ role: "user", content: prompt }], ...(json ? { response_format: { type: "json_object" } } : {}) }) }));
        return (await r.json()).choices?.[0]?.message?.content || "";
      }
      if (provider === "anthropic") {
        const r = await withKeys("anthropic", key => fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" }, body: JSON.stringify({ model, max_tokens: 8000, temperature, messages: [{ role: "user", content: prompt + (json ? "\n\nFaqat JSON qaytar." : "") }] }) }));
        return (await r.json()).content?.filter(c => c.type === "text").map(c => c.text).join("") || "";
      }
      return textOf(await gemini(model, { contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature, ...(json ? { responseMimeType: "application/json", ...(schema ? { responseSchema: schema } : {}) } : {}) } }));
    },
    findLogo: async ({ model, url }) => {
      const res = await gemini(model, { contents: [{ parts: [{ inlineData: { mimeType: mimeOf(url), data: b64(await bytesOf(url)) } }, { text: 'Find the main brand logo or emblem in this image. Return JSON {"found":true,"box_2d":[ymin,xmin,ymax,xmax]} 0-1000, or {"found":false}.' }] }], generationConfig: { responseMimeType: "application/json", temperature: 0 } });
      let j = {}; try { j = JSON.parse(textOf(res).match(/\{[\s\S]*\}/)?.[0] || "{}"); } catch {}
      if (!j.found || !Array.isArray(j.box_2d)) return null;
      const [y0, x0, y1, x1] = j.box_2d.map(Number);
      return { cx: (x0 + x1) / 2000, cy: (y0 + y1) / 2000, size: Math.max(.04, Math.max(x1 - x0, y1 - y0) / 1000 * 1.25) };
    },
    describe: async ({ model, url, style }) => {
      const res = await gemini(model, { contents: [{ parts: [{ inlineData: { mimeType: mimeOf(url), data: b64(await bytesOf(url)) } }, { text: "Describe the main character in this picture as a reusable CHARACTER PASSPORT in English, 35-60 words." + (style ? " Visual style: " + style : "") }] }], generationConfig: { temperature: .3 } });
      const text = textOf(res); if (!text) throw new Error("Rasm tasvirlanmadi."); return text.replace(/^["']|["']$/g, "");
    },
    tts: async ({ model, text, voice, style, projectId, name }) => {
      const say = cleanSpeech(text); if (!say) throw new Error("O'qiladigan matn bo'sh.");
      if (String(voice || "").startsWith("az:")) {
        const { pcm: raw, rate } = await azureTts(voice, say), pcm = normalize(trimSpeech(raw, rate));
        return { url: await saveMedia(projectId, safeName(name || "ovoz") + ".wav", wavBytes(pcm, rate), "audio/wav"), duration: pcm.length / rate, whisper: false, extra: false };
      }
      const tone = String(style || "").replace(/[.:\s]+$/, "").slice(0, 120), { head, judge } = ttsPlan(say, tone);
      let best = null, lastErr = null;
      for (let attempt = 0; attempt < 4; attempt++) {
        let res;
        try { res = await gemini(model, { contents: [{ parts: [{ text: head(attempt) }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } }); }
        catch (er) { lastErr = er; if (best) break; if (attempt >= 1) throw er; continue; }
        const part = res?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        if (!part) { if (best) break; continue; }
        const rate = Number(/rate=(\d+)/.exec(part.inlineData.mimeType || "")?.[1] || 24000), raw = unb64(part.inlineData.data);
        const pcm = trimSpeech(new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength >> 1).slice(), rate), lv = pcmLevel(pcm), dur = pcm.length / rate;
        const j = judge(dur, lv.rms);
        if (!best || j.score > best.score || (j.score === best.score && j.off < best.off)) best = { pcm, rate, lv, ...j };
        if (j.score === 3) break;
      }
      if (!best) throw lastErr || new Error("Gemini ovoz qaytarmadi.");
      const pcm = normalize(best.pcm);
      return { url: await saveMedia(projectId, safeName(name || "ovoz") + ".wav", wavBytes(pcm, best.rate), "audio/wav"), duration: pcm.length / best.rate, whisper: best.lv.rms < .045, extra: best.extra };
    },
    elevenVoices: async () => {
      const r = await withKeys("elevenlabs", key => fetch("https://api.elevenlabs.io/v1/voices", { headers: { "xi-api-key": key } }));
      const j = await r.json().catch(() => ({}));
      return (j.voices || []).map(v => ({ id: v.voice_id, name: v.name, info: [v.labels?.gender, v.labels?.age].filter(Boolean).join(" · "), preview: v.preview_url || "" }));
    },
    elevenTts: async ({ voiceId, text, lang, model, projectId, name }) => {
      if (!voiceId) throw new Error("Ovozni tanlang.");
      const list = [...new Set([model, ...EL_MODELS].filter(Boolean))], lc = EL_LANG[lang]; let last;
      for (const m of list) for (const withLang of lc ? [true, false] : [false]) {
        try {
          const r = await withKeys("elevenlabs", key => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, { method: "POST", headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" }, body: JSON.stringify({ text, model_id: m, ...(withLang ? { language_code: lc } : {}) }) }));
          const bytes = new Uint8Array(await r.arrayBuffer()); if (bytes.length < 200) throw new Error("Bo'sh audio.");
          return { url: await saveMedia(projectId, safeName(name || "ovoz") + ".mp3", bytes, "audio/mpeg"), model: m };
        } catch (er) { last = er; if (!/\((400|404|422)\)/.test(er.message || "")) throw er; }
      }
      throw last;
    },
    image: async ({ provider, model, prompt, ratio, projectId, name }) => {
      let data, ext = "png";
      if (provider === "openai") {
        const size = ratio === "9:16" ? "1024x1536" : "1536x1024";
        const r = await withKeys("openai", key => fetch("https://api.openai.com/v1/images/generations", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key }, body: JSON.stringify({ model, prompt, size, n: 1 }) }));
        const j = await r.json(); data = j.data?.[0]?.b64_json;
        if (!data && j.data?.[0]?.url) data = b64(await bytesOf(j.data[0].url));
      } else {
        const res = await gemini(model, { contents: [{ parts: [{ text: prompt + (ratio === "9:16" ? "\nVertical 9:16 composition." : "\nWide 16:9 composition.") }] }],
          generationConfig: { responseModalities: ["IMAGE", "TEXT"], ...(String(model || "").includes("image") ? { imageConfig: { aspectRatio: ratio === "9:16" ? "9:16" : "16:9" } } : {}) } });
        const part = res?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        data = part?.inlineData?.data; if (part?.inlineData?.mimeType?.includes("jpeg")) ext = "jpg";
      }
      if (!data) throw new Error("Rasm yaratilmadi.");
      return { url: await saveMedia(projectId, safeName(name || "ai-rasm") + "." + ext, unb64(data)) };
    },
    video: async ({ model, prompt, imageUrl, ratio, projectId, name }) => {
      const inst = { prompt: String(prompt || "").slice(0, 1800) };
      if (imageUrl) inst.image = { bytesBase64Encoded: b64(await bytesOf(imageUrl)), mimeType: mimeOf(imageUrl) };
      let key = null;
      const r = await withKeys("gemini", k => { key = k; return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:predictLongRunning`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": k }, body: JSON.stringify({ instances: [inst], parameters: { aspectRatio: ratio === "9:16" ? "9:16" : "16:9" } }) }); });
      let op = await r.json(); const t0 = Date.now();
      while (!op.done) {
        if (Date.now() - t0 > 360000) throw new Error("Video juda uzoq tayyorlanmoqda.");
        await new Promise(ok => setTimeout(ok, 8000));
        op = await (await fetch(`https://generativelanguage.googleapis.com/v1beta/${op.name}`, { headers: { "x-goog-api-key": key } })).json();
        if (op.error) throw new Error("Veo xatosi: " + (op.error.message || "noma'lum"));
      }
      const res = op.response || {}, sample = res.generateVideoResponse?.generatedSamples?.[0] || res.generatedVideos?.[0] || res.videos?.[0];
      const uri = sample?.video?.uri || sample?.uri, vb = sample?.video?.bytesBase64Encoded || sample?.bytesBase64Encoded;
      const bytes = vb ? unb64(vb) : uri ? new Uint8Array(await (await fetch(uri, { headers: { "x-goog-api-key": key } })).arrayBuffer()) : null;
      if (!bytes?.length) throw new Error("Veo video qaytarmadi.");
      return { url: await saveMedia(projectId, safeName(name || "video") + ".mp4", bytes, "video/mp4") };
    }
  },
  stock: {
    search: async ({ provider, query, ratio, page = 1 }) => {
      const q = encodeURIComponent(String(query || "").slice(0, 100));
      if (provider === "pexels") {
        const r = await withKeys("pexels", key => fetch(`https://api.pexels.com/v1/search?per_page=24&page=${page}&orientation=${ratio === "9:16" ? "portrait" : "landscape"}&query=${q}`, { headers: { Authorization: key } }));
        return ((await r.json()).photos || []).map(p => ({ thumb: p.src.medium, full: p.src.large2x || p.src.large, by: p.photographer, source: "Pexels" }));
      }
      const r = await withKeys("pixabay", key => fetch(`https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=${q}&image_type=photo&per_page=24&page=${page}&safesearch=true&orientation=${ratio === "9:16" ? "vertical" : "horizontal"}`));
      return ((await r.json()).hits || []).map(h => ({ thumb: h.webformatURL, full: h.largeImageURL, by: h.user, source: "Pixabay" }));
    }
  },
  pin: { open: async query => { openUrl("https://www.pinterest.com/search/pins/?q=" + encodeURIComponent(String(query || ""))); return true; }, onPicked: noop },
  flow: {
    embedded: false,
    open: async () => true, target: async () => true, release: async () => true,
    status: async () => ({ mobile: true, safari: true, unavailable: SAFARI_FLOW_MSG, page: {}, state: {}, browser: null }),
    start: async () => { throw new Error(SAFARI_FLOW_MSG); }, stop: async () => {}, retry: async () => { throw new Error(SAFARI_FLOW_MSG); },
    signIn: async () => { throw new Error(SAFARI_FLOW_MSG); }, signInDone: async () => ({ ok: false }), openWindow: async () => { openUrl("https://flow.google.com/"); },
    onState: noop, onFrameDone: noop, onImageUrl: noop, onImage: noop
  },
  speech: {
    getModel: async () => true, onProgress: noop,
    align: async ({ url, lines }) => {
      try {
        const { wav, total } = await smallWav(url);
        const res = await gemini(textModel(), { contents: [{ parts: [{ inlineData: { mimeType: "audio/wav", data: b64(wav) } },
          { text: `This narration (${total.toFixed(1)} s) reads ${lines.length} script lines in order. For each line return the exact speech start and end timestamps in seconds, excluding the silence after it. Return JSON {"starts":[number, ...],"ends":[number, ...]} with exactly ${lines.length} values in each array.\n` + lines.map((l, i) => `${i + 1}. ${String(l).replace(/\s+/g, " ").trim()}`).join("\n") }] }], generationConfig: { responseMimeType: "application/json", temperature: 0 } });
        const j = JSON.parse(textOf(res).match(/\{[\s\S]*\}/)?.[0] || "{}");
        let starts = (j.starts || []).map(Number).filter(isFinite);
        if (starts.length !== lines.length) return { unavailable: "Gemini vaqtlarni topa olmadi" };
        let ends = (j.ends || []).map(Number);
        if (ends.length !== lines.length || ends.some((e, i) => !isFinite(e) || e <= starts[i])) ends = starts.map((s, i) => starts[i + 1] ?? total);
        starts = starts.map(s => Math.max(0, Math.min(total - .2, s)));
        for (let i = 1; i < starts.length; i++) if (starts[i] <= starts[i - 1]) starts[i] = Math.min(total - .1, starts[i - 1] + .2);
        ends = ends.map((e, i) => Math.max(starts[i] + .2, Math.min(total, e)));
        starts[0] = 0;
        return { starts, ends, sure: starts.map(() => .7), total };
      } catch (er) { return { unavailable: er.message || String(er) }; }
    },
    words: async ({ url }) => {
      try {
        const a = await pcm16(url), words = [];
        for (const c of audioChunks(a)) {   // har bo'lak alohida; vaqtlar umumiy audioga suriladi
          const res = await gemini(textModel(), { contents: [{ parts: [{ inlineData: { mimeType: "audio/wav", data: b64(c.wav) } },
            { text: `Transcribe this narration (${c.dur.toFixed(1)} s) word by word in its original language with timestamps. Return JSON {"words":[{"w":"word","s":start_seconds,"e":end_seconds}, ...]}.` }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0 } });
          const j = JSON.parse(textOf(res).match(/\{[\s\S]*\}/)?.[0] || "{}");
          for (const x of j.words || []) if (x && x.w) { const s = Math.min(c.dur, Math.max(0, +x.s || 0)); words.push({ w: String(x.w), s: c.off + s, e: c.off + Math.min(c.dur, Math.max(s, +x.e || s)) }); }
        }
        for (let i = 1; i < words.length; i++) if (words[i].s < words[i - 1].s) words[i].s = words[i - 1].s;
        return words.length ? { words, total: a.total } : { unavailable: "Audioda nutq topilmadi" };
      } catch (er) { return { unavailable: er.message || String(er) }; }
    },
    geminiText: async ({ url, lang, model }) => {
      const parts = [];
      for (const c of audioChunks(await pcm16(url))) {
        const res = await gemini(model, { contents: [{ parts: [{ inlineData: { mimeType: "audio/wav", data: b64(c.wav) } },
          { text: "Transcribe this narration word for word in its original language (" + (lang || "auto") + "), with correct punctuation and capital letters. Do not translate, do not summarize, do not add anything. Return only the plain transcript text." }] }],
          generationConfig: { temperature: 0 } });
        const t = textOf(res); if (t) parts.push(t);
      }
      const text = parts.join(" ").trim(); if (!text) throw new Error("Gemini matnni eshitmadi."); return text;
    }
  },
  projects: {
    list: async () => {
      const rows = await idbAll("projects"), out = [];
      for (const row of rows) {
        if (!row?.data?.id) continue;
        const p = await hydrate(row.data);
        out.push({ id: p.id, name: p.name, template: p.template, topic: p.topic, cover: (p.questions || []).find(q => q.image)?.image || (p.scenes || []).flatMap(s => s.lines || []).find(l => l.image)?.image || (p.items || []).find(x => x.image)?.image || null, updated: p.updated, step: p.step });
      }
      return out.sort((a, b) => (b.updated || 0) - (a.updated || 0));
    },
    load: async id => {
      id = safeId(id); if (!id) throw new Error("Loyiha topilmadi.");
      const row = await idbGet("projects", id); if (!row?.data) throw new Error("Loyiha topilmadi.");
      return hydrate(row.data);
    },
    save: async project => {
      const id = safeId(project?.id); if (!id) throw new Error("Loyiha ID noto'g'ri.");
      project.updated = Date.now();
      const prev = await idbGet("projects", id);
      const clean = await dehydrate(project);
      await idbPut("projects", { id, data: clean, bak: prev?.data || clean });
      return project.updated;
    },
    restore: async id => {
      id = safeId(id); const row = await idbGet("projects", id);
      if (!row?.bak) throw new Error("Zaxira nusxa yo'q.");
      await idbPut("projects", { id, data: row.bak, bak: row.bak });
      return true;
    },
    remove: async id => {
      id = safeId(id); if (!id) return false;
      await idbDel("projects", id);
      for (const m of await idbAll("media")) if (m.projectId === id) await idbDel("media", m.key);
      return true;
    }
  },
  media: {
    import: async (projectId, kind, multiple) => {
      const files = await pickFiles(ACCEPT[kind] || ACCEPT.image, multiple);
      const out = [];
      for (const f of files) out.push({ url: await saveMedia(projectId, f.name, new Uint8Array(await f.arrayBuffer()), f.type), name: f.name, n: numOf(f.name), t: f.lastModified || 0 });
      return out;
    },
    save: async (projectId, name, buffer) => ({ url: await saveMedia(projectId, name, buffer), name }),
    fromUrl: async (projectId, url) => {
      const r = await fetch(url); if (!r.ok) throw new Error("Rasmni yuklab bo'lmadi.");
      const bytes = new Uint8Array(await r.arrayBuffer()), type = r.headers.get("content-type") || "";
      const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
      return { url: await saveMedia(projectId, "rasm." + ext, bytes, type) };
    },
    folder: async (projectId, kind) => {
      const files = await pickFiles(kind === "visual" ? ACCEPT.visual : ACCEPT.image, true);
      const num = f => { const m = /(\d+)/.exec(f.name); return m ? +m[1] : 1e9; };
      files.sort((a, b) => num(a) - num(b) || a.name.localeCompare(b.name));
      const out = []; for (const f of files.slice(0, 200)) out.push({ url: await saveMedia(projectId, f.name, new Uint8Array(await f.arrayBuffer()), f.type), name: f.name, n: num(f) });
      return out;
    }
  },
  export: {
    canPatch: true,
    pick: async name => safeName(name || "turon-video") + ".mp4",
    info: url => {
      const entry = exportedBlobs.get(url);
      return entry ? { name: entry.name, size: entry.blob.size, duration: entry.duration } : null;
    },
    openStream: async (name, expectedDuration) => {
      let chunks = [];
      const outName = mp4Name(name || "turon-video");
      return {
        write(data, position) {
          if (!Number.isSafeInteger(position) || position < 0) throw new Error("MP4 yozish joyi noto'g'ri.");
          const end = position + data.byteLength;
          if (!Number.isSafeInteger(end)) throw new Error("MP4 fayl hajmi chegaradan oshdi.");
          const next = [];
          let inserted = false;
          for (const part of chunks) {
            const partEnd = part.position + part.data.byteLength;
            if (partEnd <= position || part.position >= end) {
              if (!inserted && part.position >= end) {
                next.push({ position, data: data.slice() });
                inserted = true;
              }
              next.push(part);
              continue;
            }
            if (part.position < position) {
              next.push({ position: part.position, data: part.data.subarray(0, position - part.position) });
            }
            if (!inserted) {
              next.push({ position, data: data.slice() });
              inserted = true;
            }
            if (partEnd > end) {
              next.push({ position: end, data: part.data.subarray(end - part.position) });
            }
          }
          if (!inserted) next.push({ position, data: data.slice() });
          chunks = next.sort((a, b) => a.position - b.position);
        },
        backlog: () => 0,
        async close() {
          const parts = [];
          let cursor = 0;
          for (const chunk of chunks) {
            if (chunk.position !== cursor) throw new Error("MP4 faylida yozilmagan bo'sh joy bor.");
            parts.push(chunk.data);
            cursor += chunk.data.byteLength;
          }
          if (!parts.length) throw new Error("Yakuniy MP4 fayli bo'sh.");
          const blob = new Blob(parts, { type: "video/mp4" });
          if (blob.size < 1000) throw new Error("Yakuniy MP4 fayli to'liq yozilmadi.");
          const signature = new TextDecoder().decode(await blob.slice(4, 8).arrayBuffer());
          if (signature !== "ftyp") throw new Error("Yakuniy fayl haqiqiy MP4 formatida emas.");
          const duration = await readVideoDuration(blob, Number(expectedDuration));
          chunks = [];
          const u = URL.createObjectURL(blob);
          exportedBlobs.set(u, { blob, name: outName, duration });
          return u;
        },
        abort() { chunks = []; }
      };
    },
    saveToGallery: async () => false,
    share: shareExportedVideo
  },
  shell: { open: openUrl, openApp: openUrl, show: async u => shareExportedVideo(u) },
  shareText: async text => { try { if (navigator.share) await navigator.share({ text: String(text || "") }); else await navigator.clipboard.writeText(text); } catch {} }
};

/* ---------------- Safari PWA o'rnatish qo'llanmasi ---------------- */
function showSafariGuideModal() {
  const m = document.getElementById("modal"), c = document.getElementById("modalCard");
  if (!m || !c) return;
  c.className = "modal-card";
  c.innerHTML = `
    <h3>iPhone'ga Safari orqali o'rnatish</h3>
    <p class="muted" style="margin:0 0 12px">App Store va kompyutersiz — <b>Turon Gold</b> telefoningiz bosh ekraniga mustaqil ilova bo'lib tushadi va 7 kunda o'chib ketmaydi:</p>
    <ol style="margin:0;padding-left:18px;display:grid;gap:10px;line-height:1.45">
      <li>Bu sahifani aynan <b>Safari</b> brauzerida oching (Telegram ichidagi oynada emas).</li>
      <li>Pastdagi markaziy <b>Ulashish (Share ⬆️)</b> tugmasini bosing.</li>
      <li>Menyudan pastga surib <b>«Bosh ekranga qo'shish»</b> (<i>Add to Home Screen</i> / <i>На экран «Домой»</i>) ni tanlang.</li>
      <li>Yuqori o'ng burchakdagi <b>«Qo'shish» (Add)</b> tugmasini bosing.</li>
    </ol>
    <div class="box" style="margin-top:14px;padding:12px;font-size:12.5px">
      <b>Eslatma:</b> Tayyor video eksportidan so'ng <b>Ulashish → Videoni saqlash</b> (<i>Save Video</i>) bosilsa, video to'g'ridan-to'g'ri iPhone Galereyasiga tushadi.
    </div>
    <div class="modal-actions">
      <a class="btn ghost" href="./qollanma.html" target="_blank" style="text-decoration:none">To'liq qo'llanma</a>
      <button type="button" class="btn gold" id="sfGuideOk">Tushunarli</button>
    </div>`;
  m.hidden = false;
  c.querySelector("#sfGuideOk").onclick = () => { m.hidden = true; };
}
window.turonSafariGuide = showSafariGuideModal;

function mountSafariBanner() {
  const standalone = window.navigator.standalone === true || window.matchMedia?.("(display-mode: standalone)").matches;
  if (standalone || localStorage.getItem("tg-safari-banner-off") === "1") return;
  if (document.getElementById("sfInstallBanner")) return;
  const bar = document.createElement("div");
  bar.id = "sfInstallBanner";
  bar.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(78px + env(safe-area-inset-bottom));z-index:95;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;border:1px solid var(--accent);background:var(--surface);box-shadow:0 12px 32px rgba(0,0,0,.45)";
  bar.innerHTML = `<div style="flex:1;min-width:0"><b style="display:block;font-size:13px">Safari orqali iPhone'ga o'rnatish</b><small style="color:var(--muted);font-size:11.5px">Ulashish (⬆️) → «Bosh ekranga qo'shish»</small></div>
    <button type="button" class="btn gold sm" id="sfOpenGuide">Qo'llanma</button>
    <button type="button" class="icon-btn sm" id="sfCloseGuide" aria-label="Yopish">✕</button>`;
  document.body.appendChild(bar);
  bar.querySelector("#sfOpenGuide").onclick = showSafariGuideModal;
  bar.querySelector("#sfCloseGuide").onclick = () => { localStorage.setItem("tg-safari-banner-off", "1"); bar.remove(); };
}

/* ---------------- ishga tushish ---------------- */
document.documentElement.classList.add("mobile", "safari-pwa");
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
accEmit().catch(() => {});
accBeat().catch(() => {});
setTimeout(mountSafariBanner, 1200);
setInterval(() => accBeat().catch(() => {}), 15 * 60 * 1000);
