// AI Animatsiya: qafas (sandbox-worker) bilan ishlash. Kod qafasda ishlaydi, bu yerga faqat tayyor kadr (ImageBitmap) keladi.
// Cheksiz takrorlanadigan yoki juda sekin kod — vaqt o'tsa qafas o'chirilib qayta yaratiladi.
import { isHtmlAnim, extractHtmlParts, renderSvgDomFrame } from "./html-scene.js";

const URL_W = "./js/anim/sandbox-worker.js";
export const ANIM_STYLES = [["dusk", "Kechki shafaq"], ["midnight", "Tungi ko'k"], ["golden", "Oltin soat"], ["neon", "Neon tun"], ["story", "Ertak"], ["blueprint", "Chizma"]];
let W = null, reqN = 0;
const loaded = new Map();      // id -> kod (qafasga yuklangan)
const htmlCache = new Map();   // id -> ajratilgan HTML qismlari
const waits = new Map();       // req -> {ok, bad, timer}
const live = new Map();        // id -> { bmp, t, w, h, busy, want }
const errors = new Map();      // id -> xato matni
function worker() {
  if (W) return W;
  W = new Worker(URL_W);
  W.onmessage = e => { const m = e.data, w = waits.get(m.req); if (m.type === "loaded") return;
    if (!w) { m.bmp?.close?.(); return; } clearTimeout(w.timer); waits.delete(m.req);
    if (m.type === "frame") { errors.delete(m.id); w.ok(m.bmp); } else { errors.set(m.id, m.error); w.bad(new Error(m.error)); } };
  W.onerror = e => { e.preventDefault?.(); };
  return W;
}
function reset() { try { W?.terminate(); } catch {} W = null; loaded.clear(); waits.forEach(w => { clearTimeout(w.timer); w.bad(new Error("Sahna juda sekin ishladi yoki cheksiz takrorlandi")); }); waits.clear(); }
function ensure(id, code) {
  if (loaded.get(id) === code) return htmlCache.get(id) || null;
  if (isHtmlAnim(code)) {
    const parts = extractHtmlParts(code);
    htmlCache.set(id, parts);
    if (parts.hasJs) {
      worker().postMessage({ type: "load_html", id, payload: { scripts: parts.scripts, canvasIds: parts.canvasIds, styles: parts.styles, bg: parts.bg } });
    }
    loaded.set(id, code);
    return parts;
  }
  htmlCache.delete(id);
  worker().postMessage({ type: "load", id, code });
  loaded.set(id, code);
  return null;
}
// bitta kadr: id — sahna, code — AI yoki HTML kodi, t — sahna ichidagi soniya, d — sahna davomiyligi
export function renderAnim(id, code, t, d, w, h, style, timeout = 3000) {
  let parts;
  try { parts = ensure(id, code); }
  catch (er) { errors.set(id, String(er?.message || er)); return Promise.reject(er); }
  if (parts && !parts.hasJs) {
    return renderSvgDomFrame(parts, t, d, w, h).then(bmp => { errors.delete(id); return bmp; }).catch(er => { errors.set(id, String(er?.message || er)); throw er; });
  }
  return new Promise((ok, bad) => { const req = ++reqN, timer = setTimeout(() => { waits.delete(req); errors.set(id, "Sahna juda sekin ishladi yoki cheksiz takrorlandi"); reset(); bad(new Error(errors.get(id))); }, timeout);
    waits.set(req, { ok, bad, timer }); worker().postMessage({ type: "render", req, id, t, d, w, h, style, seed: hash(id) }); });
}
export const animError = id => errors.get(id) || "";
// ko'rish oynasi uchun: oxirgi tayyor kadrni darhol qaytaradi, yangisini fonda so'raydi (tayyor bo'lsa onReady)
export function liveAnim(id, code, t, d, w, h, style, onReady) {
  let L = live.get(id); if (!L) live.set(id, L = { bmp: null, t: -1, busy: false, want: null, code: "" });
  if (L.code !== code) { L.code = code; L.t = -1; }
  const need = Math.abs(L.t - t) > 1 / 60 || L.w !== w || L.h !== h;
  if (need) { L.want = { t, d, w, h, style }; if (!L.busy) pump(id, code, L, onReady); }
  return L.bmp;
}
function pump(id, code, L, onReady) {
  const q = L.want; if (!q) return; L.want = null; L.busy = true;
  renderAnim(id, code, q.t, q.d, q.w, q.h, q.style).then(bmp => { L.bmp?.close?.(); L.bmp = bmp; L.t = q.t; L.w = q.w; L.h = q.h; onReady?.(); })
    .catch(() => {}).finally(() => { L.busy = false; if (L.want) pump(id, code, L, onReady); });
}
export function dropAnim(id) { const L = live.get(id); L?.bmp?.close?.(); live.delete(id); loaded.delete(id); htmlCache.delete(id); try { W?.postMessage({ type: "drop", id }); } catch {} }
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 100000; return h || 1; };
// kodni tez tekshirish: 3 ta vaqtda chizib ko'radi
export async function testAnim(id, code, d, style) {
  for (const t of [0, d * .5, Math.max(0, d - .05)]) { const b = await renderAnim(id, code, t, d, 480, 270, style); b.close(); }
  return true;
}
