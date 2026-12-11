// Muqova matnini satrlarga bo'lish (audit 3, 2026-12-02). measure(text, fontSize) → piksel kenglik.
// Avval shrift kichraytiriladi (startFs → minFs); keyin ham sig'masa uzun so'z defis bilan bo'linadi, satrlar maxLines dan
// oshsa oxiri "…" bilan qisqartiriladi va natijada fits:false qaytadi — foydalanuvchiga xabar ko'rsatish uchun.
export function fitCoverText(measure, text, maxW, { maxLines = 3, hardMax = 4, startFs = 150, minFs = 60, step = 6 } = {}) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { lines: [], fs: startFs, fits: true };
  const wrap = fs => { const out = []; let cur = ""; for (const w of words) { const t = cur ? cur + " " + w : w; if (measure(t, fs) <= maxW || !cur) cur = t; else { out.push(cur); cur = w; } } if (cur) out.push(cur); return out; };
  let fs = startFs, lines = wrap(fs);
  const bad = (ls, f) => ls.length > maxLines || ls.some(l => measure(l, f) > maxW);
  while (bad(lines, fs) && fs > minFs) { fs = Math.max(minFs, fs - step); lines = wrap(fs); }
  if (!bad(lines, fs)) return { lines, fs, fits: true };
  // eng kichik shriftda ham sig'madi: uzun so'zlarni bo'lamiz, satrlarni cheklaymiz
  lines = lines.flatMap(l => { if (measure(l, fs) <= maxW) return [l]; const out = []; let cur = ""; for (const ch of l) { if (cur && measure(cur + ch + "-", fs) > maxW) { out.push(cur + "-"); cur = ch; } else cur += ch; } if (cur) out.push(cur); return out; });
  let cut = false;
  if (lines.length > hardMax) { lines = lines.slice(0, hardMax); let last = lines[hardMax - 1]; while (last.length > 1 && measure(last + "…", fs) > maxW) last = last.slice(0, -1); lines[hardMax - 1] = last.replace(/[\s-]+$/, "") + "…"; cut = true; }
  return { lines, fs, fits: false, cut };
}
