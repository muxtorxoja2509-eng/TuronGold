// Rasm, ovoz, video, niqob va belgilarni QATOR RAQAMIGA emas — obyektning o'ziga bog'lash (audit P1, 2026-12-02).
// Ro'yxat qayta yozilganda (AI, import, tahrir) eski obyekt yangi ro'yxatda NOMI/MATNI bo'yicha topiladi: topilsa ID va
// media saqlanadi, topilmasa yangi obyekt BO'SH boshlanadi (boshqa obyektning rasmi o'tib ketmaydi). Mos kelmagan eski media
// P.detached ga yoziladi (fayllar loyihada qoladi) va foydalanuvchiga natija ko'rsatiladi.
export const norm = s => String(s ?? "").toLowerCase().replace(/[ʻʼ’‘`´]/g, "'").replace(/[«»"“”.,!?:;()\-–—]/g, " ").replace(/\s+/g, " ").trim();
export const newId = () => (globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

// key(x) — solishtirish kaliti; media — ko'chiriladigan maydonlar. Qaytaradi { list, kept, lost, detached }
export function rebind(oldList = [], newList = [], { key, media }) {
  const pool = new Map(), used = new Set();
  for (const o of oldList) { const k = norm(key(o)); if (!k) continue; if (!pool.has(k)) pool.set(k, []); pool.get(k).push(o); }
  const oldIds = new Set(oldList.map(o => o.id).filter(Boolean));
  let kept = 0;
  const list = newList.map(n => {
    const cand = (pool.get(norm(key(n))) || []).find(o => !used.has(o));
    if (cand) {   // o'sha obyekt: eski sozlamalar (fokus, niqob, ovoz va h.k.) saqlanadi, yangi matn ustidan yoziladi
      used.add(cand); kept++; const r = { ...cand, ...n, id: cand.id || n.id || newId() };
      for (const f of media) if (cand[f] != null && cand[f] !== "") r[f] = cand[f];
      return r;
    }
    const r = { ...n, id: n.id && !oldIds.has(n.id) ? n.id : newId() }; for (const f of media) delete r[f];   // yangi obyekt — bo'sh
    return r;
  });
  const detached = oldList.filter(o => !used.has(o) && media.some(f => o[f])).map(o => ({ key: key(o), id: o.id, at: Date.now(), ...Object.fromEntries(media.filter(f => o[f]).map(f => [f, o[f]])) }));
  return { list, kept, lost: detached.length, detached };
}
export function keepDetached(P, detached) { if (detached?.length) P.detached = [...(P.detached || []), ...detached].slice(-300); }
export const rebindMsg = ({ kept, lost }) => lost
  ? `${lost} ta eski rasm/ovoz yangi ro'yxatdagi obyektlarga mos kelmadi — ular boshqa obyektga qo'yilmadi (fayllar loyihada saqlanadi).${kept ? ` ${kept} tasi nomi bo'yicha saqlandi.` : ""}`
  : kept ? `${kept} ta obyektning rasm va ovozi nomi bo'yicha saqlandi.` : "";

// Raqamli ommaviy import: "3.png", "03-ajdar.jpg", "image (3).png" emas (raqam boshida bo'lishi kerak); "3b.png" — 3-savolning 2-rasmi.
// Takrorlangan raqam va chegaradan tashqari raqam JIM qo'yilmaydi — hisobotda ko'rsatiladi.
export function bulkAssign(files, count, { start = 0, second = false } = {}) {
  const parsed = files.map(f => { const base = String(f.name || "").replace(/\.[^.]+$/, "").trim(), m = /^(\d{1,4})(b)?(?=$|[\s._\-()])/i.exec(base); return { f, n: m ? +m[1] : 0, b: !!(m && m[2]) }; });
  const numbered = parsed.some(x => x.n > 0), assign = [], dup = [], out = [], noNum = [], overflow = [];
  if (numbered) {
    const seen = new Map(); for (const x of parsed) if (x.n) { const k = x.n + (x.b ? "b" : ""); seen.set(k, (seen.get(k) || 0) + 1); }
    for (const x of parsed) {
      if (!x.n) { noNum.push(x.f.name); continue; }
      const k = x.n + (x.b ? "b" : "");
      if (seen.get(k) > 1) { dup.push(x.f.name); continue; }
      if (x.n < 1 || x.n > count) { out.push(x.f.name); continue; }
      if (x.b && !second) { out.push(x.f.name); continue; }
      assign.push({ idx: x.n - 1, file: x.f, second: x.b });
    }
  } else {
    let k = start; for (const x of parsed) { if (k >= count) { overflow.push(x.f.name); continue; } assign.push({ idx: k++, file: x.f, second: false }); }
  }
  return { assign, dup, out, noNum, overflow, numbered };
}
export function bulkReport(r, replaced = 0) {
  const parts = [`${r.assign.length} ta fayl qo'yildi`];
  if (replaced) parts.push(`${replaced} tasi mavjud rasm o'rniga`);
  if (r.dup.length) parts.push(`takrorlangan raqam (qo'yilmadi): ${r.dup.slice(0, 6).join(", ")}`);
  if (r.out.length) parts.push(`raqami ro'yxatdan tashqarida: ${r.out.slice(0, 6).join(", ")}`);
  if (r.noNum.length) parts.push(`raqamsiz (qo'yilmadi): ${r.noNum.slice(0, 6).join(", ")}`);
  if (r.overflow.length) parts.push(`sig'madi: ${r.overflow.length} ta`);
  return { text: parts.join(" · "), problem: !!(r.dup.length || r.out.length || r.noNum.length || r.overflow.length) };
}
// Mavjud ishni almashtiradigan importdan OLDIN tasdiq (natija oldindan ko'rsatiladi). Bekor qilinsa — xato, hech narsa o'zgarmaydi.
export function confirmReplace(what, oldCount, newCount, rb) {
  if (!oldCount) return;
  const kept = rb?.kept || 0, lost = rb?.lost || 0;
  const text = `Mavjud ${oldCount} ta ${what} yangi ${newCount} ta bilan almashtiriladi.\n` +
    (kept ? `${kept} tasining rasmi/ovozi nomi bo'yicha saqlanadi.\n` : "") +
    (lost ? `${lost} ta rasm/ovoz yangi ro'yxatga mos kelmadi — boshqa obyektga qo'yilmaydi (fayllar loyihada qoladi).\n` : "") + "Davom etilsinmi?";
  if (typeof window !== "undefined" && typeof window.confirm === "function" && !window.confirm(text)) throw new Error("Bekor qilindi — hech narsa o'zgarmadi.");
}
