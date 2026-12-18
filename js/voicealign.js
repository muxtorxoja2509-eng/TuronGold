// Tayyor audioni ssenariy qatorlariga bo'lish.
// 1) FlowCraft usuli: nutqni aniqlash (Vosk) + so'zlarni qatorlarga moslash — har bir gap aniq o'z joyida.
// 2) Til modeli bo'lmasa: foydalanuvchi roziligi bilan yuklab olinadi (bir marta).
// 3) Hech biri ishlamasa: pauzalar bo'yicha taxminiy bo'lish (eski usul) — va bu haqda ogohlantiriladi.
import { $, toast, errorText, confirmBox } from "./ui.js";
import { loadBuffer } from "./core/audio.js";
import { splitAudio } from "./core/voicesplit.js";
// davomiylik faqat metama'lumotdan (butun audio xotiraga ochilmaydi)
const metaDur = url => new Promise(ok => { const a = new Audio(); let done = false; const fin = v => { if (!done) { done = true; ok(v); } }; a.preload = "metadata"; a.onloadedmetadata = () => fin(isFinite(a.duration) ? a.duration : 0); a.onerror = () => fin(0); setTimeout(() => fin(0), 8000); a.src = url; });
// Telefonda ovozni matnga moslash (Gemini orqali, Vosk yo'q): audio ~4 daqiqalik bo'laklarda yuboriladi; chegara faqat telefon xotirasi uchun.
// Chegara ishni BOSHLASHDAN OLDIN tekshiriladi va tushunarli xabar beriladi.
export const MOBILE_ASR_MAX = 30 * 60;
export async function asrLimitError(url) {
  if (window.turon?.platform !== "mobile") return null;
  const d = await metaDur(url);
  return d > MOBILE_ASR_MAX ? `Audio ${Math.round(d / 60)} daqiqa — telefonda ovozni matnga moslash eng ko'pi ${MOBILE_ASR_MAX / 60} daqiqa. Audioni bo'laklarga bo'ling yoki kompyuter versiyasidan foydalaning.` : null;
}

async function downloadModel(lang) {
  const m = $("#modal"), card = $("#modalCard");
  card.innerHTML = `<h3>Nutq modeli yuklanmoqda</h3><p class="muted">Bir marta yuklanadi, keyin internetsiz ishlaydi.</p><div class="progress"><i id="smBar"></i></div>`;
  m.hidden = false; m.onclick = null;
  const off = turon.speech.onProgress(p => { const b = $("#smBar"); if (b) b.style.width = Math.round(p * 100) + "%"; });
  try { await turon.speech.getModel(lang); } finally { off(); m.hidden = true; }
}

// ---- Matnni ovozga moslash (o'zimizning usul): Vosk so'zlari vaqti + ketma-ketlikni solishtirish (DP).
// Gaplar har doim matndagi tartibda qoladi: bir gap ikkinchisidan oldin kela olmaydi, "tog'dan-bog'dan" kesilmaydi.
const normW = w => String(w).toLowerCase().normalize("NFKC").replace(/[ʻʼ’‘`´']/g, "'").replace(/[^\p{L}\p{N}']+/gu, "").replace(/'/g, "");
function lev(a, b) {
  if (a === b) return 0; const m = a.length, n = b.length; if (!m || !n) return m || n;
  let prev = Array.from({ length: n + 1 }, (_, j) => j), cur = new Array(n + 1);
  for (let i = 1; i <= m; i++) { cur[0] = i; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); [prev, cur] = [cur, prev]; }
  return prev[n];
}
const simW = (a, b) => { if (!a || !b) return 0; if (a === b) return 1; const d = lev(a, b); return 1 - d / Math.max(a.length, b.length); };
// matn so'zlari (T) va eshitilgan so'zlar (R) orasidagi eng yaxshi moslik: T[i] ↔ R[j]
function dpMatch(T, R) {
  const n = T.length, m = R.length, W = m + 1, GAP = -.45;
  const S = new Float32Array((n + 1) * W), B = new Uint8Array((n + 1) * W);   // 1 = diag, 2 = up (T o'tkazildi), 3 = left (R o'tkazildi)
  for (let i = 1; i <= n; i++) { S[i * W] = i * GAP; B[i * W] = 2; }
  for (let j = 1; j <= m; j++) { S[j] = j * GAP * .6; B[j] = 3; }
  const band = Math.max(250, Math.round(Math.max(n, m) * .25));   // tezlik: diagonaldan uzoq kataklar hisoblanmaydi
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    if (Math.abs(j - i * m / n) > band) { S[i * W + j] = -1e9; B[i * W + j] = j > i * m / n ? 3 : 2; continue; }
    const sm = simW(T[i - 1], R[j - 1]), d = S[(i - 1) * W + j - 1] + (sm >= .5 ? sm * 2 : -1), u = S[(i - 1) * W + j] + GAP, l = S[i * W + j - 1] + GAP * .6;
    if (d >= u && d >= l) { S[i * W + j] = d; B[i * W + j] = 1; } else if (u >= l) { S[i * W + j] = u; B[i * W + j] = 2; } else { S[i * W + j] = l; B[i * W + j] = 3; }
  }
  const map = new Int32Array(n).fill(-1); let i = n, j = m;
  while (i > 0 && j > 0) { const b = B[i * W + j]; if (b === 1) { if (simW(T[i - 1], R[j - 1]) >= .5) map[i - 1] = j - 1; i--; j--; } else if (b === 2) i--; else j--; }
  return map;
}
// lines → { starts, sure, total }  (Vosk so'zlari bo'lmasa — FlowCraft Align)
export async function alignLines(url, lines, lang) {
  // Birinchi navbatda scriptdagi gaplarning o'zlarini izlaymiz.
  // Buyuk transkriptga tayanib, qatorlar orasida bosqichma-bosqich siljishni
  // oldini oladi (xususan bayroq/davlat nomlari ko'p bo'lgan quizlarda).
  const fc = await turon.speech.align({ url, lines, lang }).catch(() => null);
  if (fc?.starts?.length === lines.length) {
    const total = Number.isFinite(fc.total) ? fc.total : 0;
    const starts = fc.starts.map((v, i) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(0, n) : 0;
    });
    const ends = Array.from({ length: lines.length }, (_, i) => {
      const n = Number(fc.ends?.[i]);
      const fallback = i + 1 < starts.length ? starts[i + 1] : total;
      return Number.isFinite(n) ? Math.max(starts[i] + .2, n) : fallback;
    });
    starts[0] = 0;
    for (let i = 1; i < starts.length; i++) {
      if (starts[i] < starts[i - 1] + .1) starts[i] = starts[i - 1] + .1;
      if (total) starts[i] = Math.min(total - .2, starts[i]);
    }
    const segs = lines.map((_, i) => {
      const off = i === 0 ? 0 : Math.max(0, starts[i] - .06);
      let end = ends[i];
      if (i + 1 < starts.length) end = Math.min(end, starts[i + 1] - .02);
      end = total ? Math.min(total, end) : end;
      return { off, dur: Math.max(.2, end - off) };
    });
    return { starts, ends, segs, sure: Array.from({ length: lines.length }, () => .75), total, lineAlign: true };
  }

  const w = await turon.speech.words({ url, lang });
  if (w?.needModel) return w;
  if (w?.unavailable) return turon.speech.align({ url, lines, lang });
  const R = (w?.words || []).map(x => ({ ...x, n: normW(x.w) })).filter(x => x.n);
  const T = [], owner = [];
  lines.forEach((l, k) => String(l).split(/\s+/).map(normW).filter(Boolean).forEach(t => { T.push(t); owner.push(k); }));
  if (R.length < 3 || !T.length) return turon.speech.align({ url, lines, lang });
  // juda uzun audio uchun xotira chegarasi: bo'laklab emas, bitta DP (≈ 3000×3000 gacha yetadi)
  if (T.length * R.length > 16e6) return turon.speech.align({ url, lines, lang });
  const map = dpMatch(T, R.map(x => x.n)), total = w.total;
  const matched = map.filter(x => x >= 0).length;
  // har so'z uchun vaqt: mos kelganiga aniq, qolganlariga qo'shnilar orasida taqsimlab
  const tw = new Array(T.length).fill(null);
  map.forEach((j, i) => { if (j >= 0) tw[i] = R[j].s; });
  let last = -1;
  for (let i = 0; i <= T.length; i++) {
    if (i < T.length && tw[i] == null) continue;
    const a = last >= 0 ? tw[last] : 0, b = i < T.length ? tw[i] : total, cnt = i - last;
    for (let q = last + 1; q < i; q++) tw[q] = a + (b - a) * (q - last) / cnt;
    last = i;
  }
  const starts = [], sure = [], bounds = lines.map(() => null);
  map.forEach((j, i) => {
    if (j < 0) return;
    const k = owner[i], word = R[j], end = Number.isFinite(word.e) && word.e > word.s ? word.e : word.s + .16;
    if (!bounds[k]) bounds[k] = { start: word.s, end };
    else bounds[k].end = Math.max(bounds[k].end, end);
  });
  lines.forEach((_, k) => {
    const idx = owner.indexOf(k);
    if (idx < 0) { starts.push(starts.at(-1) ?? 0); sure.push(0); return; }
    const words = owner.reduce((n, o, q) => n + (o === k ? 1 : 0), 0), ok = owner.reduce((n, o, q) => n + (o === k && map[q] >= 0 ? 1 : 0), 0);
    starts.push(Math.max(0, tw[idx] - .08)); sure.push(words ? ok / words : 0);
  });
  if (matched < T.length * .25 || sure.some(x => x < .5)) {
    const fc = await turon.speech.align({ url, lines, lang }).catch(() => null);
    if (fc?.starts?.length === lines.length) return fc;
  }
  starts[0] = 0;
  for (let k = 1; k < starts.length; k++) if (starts[k] < starts[k - 1] + .2) starts[k] = Math.min(total - .1, starts[k - 1] + .2);
  const segs = lines.map((_, k) => {
    const matched = bounds[k], next = bounds.slice(k + 1).find(Boolean), off = k === 0 ? 0 : Math.max(0, Math.min(total - .2, (matched?.start ?? starts[k]) - .06));
    let end = matched ? Math.min(total, matched.end + .12) : Math.min(total, starts[k + 1] ?? total);
    if (next && next.start > off + .2) end = Math.min(end, next.start - .02);
    end = Math.min(total, Math.max(off + .2, end));
    return { off, dur: Math.min(total - off, Math.max(.2, end - off)) };
  });
  return { starts, segs, sure, total, mine: true };
}
// Matn yo'q bo'lsa: so'zlarni gaplarga ajratish — gap o'rtasidan emas, eng uzun tabiiy pauzalardan bo'linadi.
// Uzun bo'lak (> ~20 so'z yoki > 8 s) eng katta pauzasidan ikkiga bo'linadi; aniq to'xtash (> .55 s) har doim chegara.
export function segWords(words) {
  if (!words.length) return [];
  const gap = i => words[i].s - words[i - 1].e;           // i-so'zdan oldingi pauza
  let segs = [[0, words.length]];
  // 1) aniq to'xtashlar
  const cuts = []; for (let i = 3; i <= words.length - 3; i++) if (gap(i) > .55) cuts.push(i);
  if (cuts.length) { segs = []; let a = 0; for (const c of cuts) { if (c - a >= 3) { segs.push([a, c]); a = c; } } segs.push([a, words.length]); }
  // 2) uzunlarini eng katta pauzadan bo'lish
  const long = ([a, b]) => b - a > 20 || words[b - 1].e - words[a].s > 8.5;
  for (let guard = 0; guard < 500; guard++) {
    const k = segs.findIndex(long); if (k < 0) break;
    const [a, b] = segs[k]; let best = -1, bg = -1;
    for (let i = a + 4; i <= b - 4; i++) { const g = gap(i) + (i - a >= 6 && b - i >= 6 ? .001 : 0); if (g > bg) { bg = g; best = i; } }
    if (best < 0) break;
    segs.splice(k, 1, [a, best], [best, b]);
  }
  return segs.map(([a, b]) => words.slice(a, b));
}
// matnni gaplarga bo'lish: nuqta/savol/undov va yangi qatorlar bo'yicha
export function splitSentences(text) {
  return String(text).split(/\n+/).flatMap(p => p.replace(/\s+/g, " ").trim().split(/(?<=[.!?…])\s+/u)).map(x => x.trim()).filter(x => x && /[\p{L}\p{N}]/u.test(x));
}

// Qaytaradi: { segs: [{ off, dur }], exact: true|false, note }
export async function cutVoice(url, lines, lang, onStatus) {
  { const lim = await asrLimitError(url); if (lim) throw new Error(lim); }
  onStatus?.("Audio eshitilmoqda va gaplarga bo'linmoqda…");
  try {
    let r = await alignLines(url, lines, lang);
    if (r?.needModel) {
      if (await confirmBox("Nutq modeli kerak", `Audioni gaplarga aniq bo'lish uchun shu til modeli kerak (${r.needModel}, taxminan 40–100 MB). Yuklab olinsinmi?`, "Yuklab olish")) {
        await downloadModel(lang); onStatus?.("Audio eshitilmoqda va gaplarga bo'linmoqda…");
        r = await alignLines(url, lines, lang);
      }
    }
    if (r?.starts?.length === lines.length || r?.segs?.length === lines.length) {
      const segs = r.segs?.length === lines.length
        ? r.segs.map((s, i) => {
          const off = Math.max(0, Math.min(Math.max(0, r.total - .2), Number(s.off) || 0));
          const dur = Math.max(.2, Math.min(r.total - off, Number(s.dur) || .2));
          return { off, dur };
        })
        : r.starts.map((s, i) => {
          const off = Math.max(0, Math.min(Math.max(0, r.total - .2), Number(s) || 0));
          const end = Number.isFinite(r.ends?.[i]) ? r.ends[i] : r.starts[i + 1] ?? r.total;
          return { off, dur: Math.max(.2, Math.min(r.total - off, end - off)) };
        });
      const weak = (r.sure || []).filter(x => x < .5).length;
      return { segs, exact: weak === 0, total: r.total, note: weak ? `${weak} ta gapda ishonch past — ▶ bilan tekshiring` : "" };
    }
    if (r?.unavailable) console.warn(r.unavailable);
  } catch (er) { console.warn("align:", er); toast("Aniq bo'lish ishlamadi: " + errorText(er) + ". Pauzalar bo'yicha bo'linadi.", true); }
  const buf = await loadBuffer(url);
  return { segs: splitAudio(buf, lines, .5), exact: false, total: buf.duration, note: "Pauzalar bo'yicha taxminiy bo'lindi — ▶ bilan tekshiring" };
}

// Tayyor loyiha: audioni tinglab gaplarga bo'lish (FlowCraft "Tayyor loyiha").
// Kalit bo'lsa: Gemini aniq matn yozadi → gaplarga bo'linadi → FlowCraft Align bilan har gap vaqti topiladi.
// Kalit bo'lmasa: Vosk so'zlari vaqti bilan → pauzalar bo'yicha gaplar.
const SENT = /(?<=[.!?…])\s+(?=[\p{Lu}"«“0-9])/u;
async function withModel(fn, lang) {
  let r = await fn();
  if (r?.needModel && await confirmBox("Nutq modeli kerak", `Audioni tinglash uchun shu til modeli kerak (${r.needModel}, taxminan 40–100 MB). Yuklab olinsinmi?`, "Yuklab olish")) { await downloadModel(lang); r = await fn(); }
  return r;
}
// knownText — foydalanuvchi bergan matn (eng aniq). textModelName bo'sh bo'lsa Gemini ishlatilmaydi: faqat kompyuterdagi Vosk.
export async function transcribeVoice(url, lang, textModelName, onStatus, knownText = "") {
  { const lim = await asrLimitError(url); if (lim) throw new Error(lim); }
  let text = String(knownText || "").trim();
  if (text) {
    const sents = splitSentences(text);
    onStatus?.("Ovoz so'zma-so'z o'qilib, matn bilan solishtirilmoqda…");
    const r = await withModel(() => alignLines(url, sents, lang), lang);
    if (r?.starts?.length === sents.length) return { exact: true, total: r.total, noKey: true, fromText: true, sentences: sents.map((t, i) => ({ text: t, off: r.starts[i], dur: Math.max(.2, (r.starts[i + 1] ?? r.total) - r.starts[i]) })) };
    throw new Error(r?.needModel ? "Nutq modeli yuklanmadi" : "Matn ovozga mos kelmadi. Matn aynan shu audioniki ekanini va til to'g'ri tanlanganini tekshiring.");
  }
  if (textModelName) { try { onStatus?.("Gemini ovozni tinglayapti…"); text = await turon.speech.geminiText({ url, lang, model: textModelName }); } catch (er) { console.warn("gemini text:", er); text = ""; } }
  if (text) {
    const sents = text.replace(/\s+/g, " ").split(SENT).map(s => s.trim()).filter(Boolean);
    onStatus?.("Gaplar ovozga moslanmoqda…");
    const r = await withModel(() => alignLines(url, sents, lang), lang);
    if (r?.starts?.length === sents.length) return { exact: true, total: r.total, sentences: sents.map((t, i) => ({ text: t, off: r.starts[i], dur: Math.max(.2, (r.starts[i + 1] ?? r.total) - r.starts[i]) })) };
  }
  onStatus?.("Ovoz o'qilmoqda…");
  const w = await withModel(() => turon.speech.words({ url, lang }), lang);
  if (!w?.words?.length) throw new Error(w?.needModel ? "Nutq modeli yuklanmadi" : w?.unavailable || "Audioda nutq topilmadi");
  const out = segWords(w.words).map(g => ({ words: g.map(x => x.w), s: g[0].s, n: g.length }));
  const sentences = out.map((c, i) => ({ text: c.words.join(" ").replace(/^./, m => m.toUpperCase()), off: i === 0 ? 0 : Math.max(0, c.s - .12), dur: 0 }));
  sentences.forEach((s, i) => { s.dur = Math.max(.2, (sentences[i + 1]?.off ?? w.total) - s.off); });
  return { exact: true, total: w.total, sentences, noKey: true };
}
// "Rasmlar qanchalik tez almashsin": gaplarni kerakli uzunlikkacha birlashtirish
export function pace(sentences, sec) {
  if (!sec) return sentences.map(s => ({ ...s }));
  const out = []; let cur = null;
  sentences.forEach(s => { if (!cur || cur.dur >= sec * .8) { cur = { text: s.text, off: s.off, dur: s.dur }; out.push(cur); } else { cur.text += " " + s.text; cur.dur = s.off + s.dur - cur.off; } });
  return out;
}
