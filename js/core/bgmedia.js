// Fon media: rasm yoki video (video aylanib takrorlanadi, eksportda aniq vaqtga suriladi). Monster va Quiz ishlatadi.
// o'z fonim (rasm yoki video) — eksportda video aniq vaqtga suriladi
export function bgMedia(res) {
  const cache = {};
  res.media = (url, kind) => {
    if (!url) return null;
    if (kind !== "video") return res.img(url);
    let v = cache[url]; if (!v) { v = cache[url] = document.createElement("video"); v.src = url; v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto"; v.play().catch(() => {}); }
    return v.readyState >= 2 ? v : null;
  };
  res.seekBg = async (L, t) => { if (L.bgKind !== "video" || !L.bgUrl) return; const v = res.media(L.bgUrl, "video") || cache[L.bgUrl]; if (!v) return; v.pause();
    if (!v.duration) await new Promise(r => { v.onloadedmetadata = r; setTimeout(r, 3000); });
    const want = v.duration ? t % v.duration : 0; if (Math.abs(v.currentTime - want) < .02 && v.readyState >= 2) return;
    await new Promise(r => { const done = () => { v.removeEventListener("seeked", done); r(); }; v.addEventListener("seeked", done); v.currentTime = want; setTimeout(done, 1500); }); };
  res.resumeBg = L => { const v = cache[L.bgUrl]; if (v && v.paused) v.play().catch(() => {}); };
  return res;
}
