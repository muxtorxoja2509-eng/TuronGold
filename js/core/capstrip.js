// Telefon montaji (Monster, Comparison): CapCut kabi lenta — oq chiziq markazda turadi, kadrlar barmoq bilan suriladi.
// host — mavjud #strip; segs: [{ s, e, img, n, at }]; onSeek(t) — foydalanuvchi surganda.
import { esc } from "../ui.js";

export function capStrip(host, total, segs, onSeek) {
  const W = host.clientWidth || 340, pps = Math.max(24, Math.min(80, W * 1.2 / Math.max(1, total)));
  const step = [1, 2, 5, 10, 15, 30, 60].find(s => s * pps >= 56) || 120;
  let ruler = ""; for (let s = 0; s <= total + .01; s += step) ruler += `<span style="left:${Math.round(s * pps)}px">${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}</span>`;
  host.classList.add("cap-strip");
  host.innerHTML = `<div class="cs-scroll"><div class="cs-inner" style="width:${Math.ceil(total * pps)}px"><div class="cs-ruler">${ruler}</div>
    ${segs.map(g => `<button class="cs-clip" data-at="${g.at}" style="left:${Math.round(g.s * pps)}px;width:${Math.max(6, Math.round((g.e - g.s) * pps) - 3)}px;${g.img ? `background-image:url('${esc(g.img)}')` : ""}"><b>${g.n}</b></button>`).join("")}</div></div><i class="cs-center"></i>`;
  const sc = host.querySelector(".cs-scroll"); let prog = null, t = 0;
  sc.style.setProperty("--half", Math.round(sc.clientWidth / 2) + "px");
  host.querySelector(".cs-center").style.left = Math.round(sc.offsetLeft + sc.clientWidth / 2 - 1) + "px";
  const set = tt => { t = tt; const x = Math.round(tt * pps); if (Math.abs(sc.scrollLeft - x) >= 1) { prog = x; sc.scrollLeft = x; } };
  sc.addEventListener("scroll", () => {
    const x = sc.scrollLeft; if (prog != null && Math.abs(x - prog) < 2) { prog = null; return; } prog = null;
    const nt = Math.max(0, Math.min(total, x / pps)); if (Math.abs(nt - t) * pps >= 1) { t = nt; onSeek(nt); }
  }, { passive: true });
  return { set };
}
