// Bitta umumiy ovoz yozuvini qatorlarga avtomatik bo'lish (har qanday tilda ishlaydi).
// Usul: ovoz balandligi bo'yicha jimlik joylari topiladi, keyin qatorlar uzunligiga (harflar soniga) qarab
// eng mos jimliklar tanlanadi (dinamik dasturlash). Natija: har bir qator uchun {off, dur} soniyalarda.
export function splitAudio(buf, lines, sens = 0.5) {
  const N = lines.length;
  if (!N) return [];
  const sr = buf.sampleRate, ch = buf.numberOfChannels, len = buf.length;
  const hop = Math.round(sr * 0.01), frames = Math.floor(len / hop);
  const data = [...Array(ch)].map((_, c) => buf.getChannelData(c));
  const db = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let s = 0; const a = f * hop;
    for (let i = a; i < a + hop; i++) { let v = 0; for (let c = 0; c < ch; c++) v += data[c][i]; v /= ch; s += v * v; }
    db[f] = 10 * Math.log10(s / hop + 1e-12);
  }
  const sorted = [...db].sort((a, b) => a - b);
  const floor = sorted[Math.floor(frames * 0.1)], peak = sorted[Math.floor(frames * 0.97)];
  const run = (thrDb, minSil) => {
    const thr = floor + thrDb, silent = f => db[f] < thr || db[f] < peak - 38;
    let first = 0, last = frames - 1;
    while (first < frames && silent(first)) first++;
    while (last > first && silent(last)) last--;
    const gaps = [];
    for (let f = first; f <= last;) {
      if (silent(f)) { const s = f; while (f <= last && silent(f)) f++; const l = (f - s) * 0.01; if (l >= minSil) gaps.push({ a: s * 0.01, b: f * 0.01, len: l }); }
      else f++;
    }
    return { start: first * 0.01, end: (last + 1) * 0.01, gaps };
  };
  // Sezgirlik: yuqori — kichik pauzalarni ham ajratadi
  let r = null;
  for (const [thr, minSil] of [[6 + (1 - sens) * 10, 0.22], [8 + (1 - sens) * 10, 0.16], [12, 0.12], [16, 0.08]]) {
    r = run(thr, minSil);
    if (r.gaps.length >= N - 1) break;
  }
  const { start, end } = r, span = Math.max(0.1, end - start);
  const w = lines.map(l => String(l).replace(/\s+/g, " ").trim().length + 8), W = w.reduce((a, b) => a + b, 0);
  const expect = []; let acc = 0;
  for (let k = 0; k < N - 1; k++) { acc += w[k]; expect.push(start + span * acc / W); }
  let cuts = [];
  if (N > 1 && r.gaps.length >= N - 1) {
    const G = r.gaps, maxLen = Math.max(...G.map(g => g.len));
    const cost = (k, g) => { const mid = (G[g].a + G[g].b) / 2, d = (mid - expect[k]) / span; return d * d * 40 - (G[g].len / maxLen) * 0.6; };
    const K = N - 1, dp = [...Array(K)].map(() => new Float64Array(G.length).fill(Infinity)), from = [...Array(K)].map(() => new Int32Array(G.length).fill(-1));
    for (let g = 0; g < G.length; g++) dp[0][g] = cost(0, g);
    for (let k = 1; k < K; k++) {
      let best = Infinity, bi = -1;
      for (let g = k; g < G.length; g++) {
        if (dp[k - 1][g - 1] < best) { best = dp[k - 1][g - 1]; bi = g - 1; }
        if (bi >= 0) { dp[k][g] = best + cost(k, g); from[k][g] = bi; }
      }
    }
    let g = -1, bv = Infinity;
    for (let i = 0; i < G.length; i++) if (dp[K - 1][i] < bv) { bv = dp[K - 1][i]; g = i; }
    for (let k = K - 1; k >= 0 && g >= 0; k--) { cuts.unshift(G[g]); g = from[k][g]; }
  }
  if (cuts.length !== N - 1) cuts = expect.map(e => ({ a: e - 0.05, b: e + 0.05, len: 0.1 })); // pauza topilmasa — uzunlikka qarab
  const pad = 0.14, segs = [];
  for (let i = 0; i < N; i++) {
    const a = i === 0 ? start : cuts[i - 1].b, b = i === N - 1 ? end : cuts[i].a;
    const off = Math.max(0, a - pad), dur = Math.max(0.2, Math.min(buf.duration, b + pad) - off);
    segs.push({ off, dur });
  }
  return segs;
}
