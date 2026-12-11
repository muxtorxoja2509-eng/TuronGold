// HTML 2D animatsiya tahlilchisi (shablonsiz): tashqi AI bergan istalgan HTML/Canvas/SVG kodni
// asosiy oynada ishga tushirmasdan (inert DOMParser bilan) ajratib oladi.

export function stripHtmlFence(raw) {
  let s = String(raw || "").trim();
  const m = /```(?:html?|htm|svg)?\s*\n([\s\S]*?)```/i.exec(s);
  if (m) s = m[1].trim();
  return s;
}

export function isHtmlAnim(code) {
  const s = stripHtmlFence(code).trimStart();
  return /^(?:<!doctype\b|<html\b|<head\b|<body\b|<canvas\b|<svg\b|<style\b|<script\b|<div\b|<section\b|<main\b)/i.test(s)
    || /<canvas\b[\s\S]*<script\b/i.test(s)
    || /<svg\b[\s\S]*<\/svg>/i.test(s);
}

export function extractHtmlParts(raw) {
  const html = stripHtmlFence(raw);
  if (!html) throw new Error("HTML kodi bo'sh.");

  const doc = new DOMParser().parseFromString(html, "text/html");
  const title = (doc.querySelector("title")?.textContent || doc.querySelector("h1,h2")?.textContent || "").trim();

  // Ixtiyoriy davomiylik (meta yoki TURON_DURATION bilan berilgan bo'lsa)
  const metaDur = doc.querySelector('meta[name="duration"], meta[name="turon-duration"]')?.getAttribute("content");
  const attrDur = doc.body?.dataset?.duration || doc.documentElement?.dataset?.duration;
  const codeDurM = /(?:TURON_DURATION|VIDEO_DURATION)\s*=\s*(\d+(?:\.\d+)?)/.exec(html);
  const parsedDur = parseFloat(metaDur || attrDur || codeDurM?.[1] || "");
  const duration = Number.isFinite(parsedDur) && parsedDur >= 1 && parsedDur <= 1800 ? parsedDur : null;

  // CSS stillar
  const styles = [...doc.querySelectorAll("style")].map(el => el.textContent || "").join("\n");

  // Skriptlar (faqat ichki JS; JSON data va tashqi CDN src o'tkazib yuboriladi)
  const scriptNodes = [...doc.querySelectorAll("script")];
  const scripts = scriptNodes
    .filter(s => {
      const tp = (s.getAttribute("type") || "").trim().toLowerCase();
      if (tp && tp !== "text/javascript" && tp !== "application/javascript" && tp !== "module") return false;
      if (s.hasAttribute("src")) return false;
      return true;
    })
    .map(s => s.textContent || "")
    .filter(Boolean);

  const canvasIds = [...doc.querySelectorAll("canvas")].map(c => c.id).filter(Boolean);
  const canvasCount = doc.querySelectorAll("canvas").length;

  // JS siz sof SVG yoki HTML/CSS animatsiya uchun ko'rinadigan belgilash (skriptlarsiz)
  const cloneBody = doc.body ? doc.body.cloneNode(true) : null;
  let markup = "";
  let bg = "";
  if (cloneBody) {
    cloneBody.querySelectorAll("script").forEach(n => n.remove());
    markup = cloneBody.innerHTML.trim();
    bg = doc.body.style?.background || doc.body.style?.backgroundColor || "";
  }
  const hasSvg = !!(doc.querySelector("svg"));
  const hasVisibleDom = !!(cloneBody && [...cloneBody.children].some(el => el.tagName !== "CANVAS"));
  const hasJs = scripts.length > 0;

  if (!hasJs && !hasSvg && !markup) {
    throw new Error("HTML ichida <canvas>, <script>, <svg> yoki animatsiya mazmuni topilmadi.");
  }

  return {
    html,
    title,
    duration,
    styles,
    scripts: scripts.join(";\n"),
    hasJs,
    canvasIds,
    canvasCount,
    hasSvg,
    hasVisibleDom,
    markup,
    bg
  };
}

// Sof SVG yoki HTML+CSS (JS siz) animatsiyani ImageBitmap'ga chizish
export async function renderSvgDomFrame(parts, t, d, w, h) {
  const freezeCss = `*, *::before, *::after { animation-play-state: paused !important; animation-delay: -${Number(t).toFixed(3)}s !important; transition: none !important; } html, body { margin: 0; padding: 0; width: ${w}px; height: ${h}px; overflow: hidden; }`;
  const styleBlock = `<style>${parts.styles || ""}\n${freezeCss}</style>`;

  let svgStr;
  if (!parts.hasJs && parts.hasSvg && !parts.hasVisibleDom) {
    // To'g'ridan-to'g'ri SVG
    const doc = new DOMParser().parseFromString(parts.html, "text/html");
    const svg = doc.querySelector("svg");
    if (svg) {
      svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      svg.setAttribute("width", String(w));
      svg.setAttribute("height", String(h));
      const st = doc.createElementNS("http://www.w3.org/2000/svg", "style");
      st.textContent = (parts.styles || "") + "\n" + freezeCss;
      svg.prepend(st);
      svgStr = new XMLSerializer().serializeToString(svg);
    }
  }
  if (!svgStr) {
    const xhtml = `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${w}px;height:${h}px;overflow:hidden;position:relative;${parts.bg ? `background:${parts.bg};` : "background:#0b1020;color:#fff;"}">${styleBlock}${parts.markup}</div>`;
    svgStr = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="100%" height="100%">${xhtml}</foreignObject></svg>`;
  }

  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgStr);
  const img = await new Promise((ok, bad) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => bad(new Error("SVG/HTML kadrni rasmga aylantirib bo'lmadi"));
    im.src = url;
  });
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#0b1020";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return createImageBitmap(cv);
}
