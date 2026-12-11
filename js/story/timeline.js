// Hikoya montaji uchun CapCut uslubidagi timeline.
// Yo'laklar: Kadrlar (rasm, o'tish belgisi), Subtitr, Ovoz (to'lqin), Musiqa, Effektlar.
// O'ynatish chizig'ini sudrash, kadrni tanlash, o'tishni bosish, zoom (Ctrl+g'ildirak yoki slayder),
// aniq kesilgan ovozda kadr chegarasini sudrab almashish vaqtini sozlash.
import { esc, icon, fmt } from "../ui.js";
import { loadBuffer, peaksOf, musicPeaks } from "../core/audio.js";
import { TRANSITIONS } from "./engine.js";

const ROW = { ruler: 22, frames: 58, subs: 26, voice: 40, music: 28, fx: 22 };
const TR_GLYPH = { none: "|", smooth: "◐", black: "●", flash: "✦", zoom: "⊕", slide: "⇆", fromLeft: "→", fromTop: "↓", fromBottom: "↑" };

export class Timeline {
  // o: { P, plan(), onSeek(t), onSelect(k), onTrans(k), onBoundary(k, t), onPlay(), onPrev(), onNext() }
  constructor(el, o) {
    this.phone = document.documentElement.classList.contains("mobile");   // telefon: CapCut kabi — o'ynatish chizig'i markazda, lenta suriladi
    this.el = el; this.o = o; this.t = 0; this.pps = 0; this.zoom = 0; this.playing = false; this.peaks = new Map(); this.musicPk = null; this.sel = new Set(); this.anchor = 0;
    this.build(); this.bind(); this.loadAudio();
    this.ro = new ResizeObserver(() => { const f = this.fitPps(); if (!this.pps || this.zoom === 0) this.pps = f; this.render(); }); this.ro.observe(this.scroll);
  }
  destroy() { this.ro.disconnect(); }
  get plan() { return this.o.plan(); }
  build() {
    const lab = (ic, t) => `<div class="stl-l">${icon(ic)}<span>${t}</span></div>`;
    this.el.innerHTML = `<div class="stl-head"><span class="time"><b class="stl-now">00:00.0</b> / <span class="stl-all"></span></span>
        <div class="tp-mid"><button class="icon-btn" data-tl="prev" title="Oldingi kadr (←)">${icon("chevL")}</button><button class="play" data-tl="play" title="Ijro (Probel)">${icon("play")}</button><button class="icon-btn" data-tl="next" title="Keyingi kadr (→)">${icon("chevR")}</button></div>
        <div class="stl-right"><span class="stl-fr"></span><button class="icon-btn sm" data-tl="zout" title="Kichraytirish">${icon("zoomOut")}</button><input type="range" class="stl-zoom" min="0" max="100" value="0" title="Zoom (Ctrl + g'ildirak)"><button class="icon-btn sm" data-tl="zin" title="Kattalashtirish">${icon("zoomIn")}</button><button class="btn xs ghost" data-tl="fit">Sig'dirish</button></div></div>
      <div class="stl-body"><div class="stl-labels"><div class="stl-l ruler"></div>${lab("film", "Kadrlar")}${lab("font", "Subtitr")}${lab("mic", "Ovoz")}${lab("music", "Musiqa")}${lab("sfx", "Effekt")}</div>
        <div class="stl-scroll"><div class="stl-inner"><div class="stl-ruler"></div><div class="stl-track stl-frames"></div><div class="stl-track stl-subs"></div><div class="stl-track stl-voice"><canvas></canvas></div><div class="stl-track stl-music"><canvas></canvas><span class="stl-mname"></span></div><div class="stl-track stl-fx"></div><div class="stl-ph"><i></i></div></div></div></div>`;
    this.scroll = this.el.querySelector(".stl-scroll"); this.inner = this.el.querySelector(".stl-inner"); this.ph = this.el.querySelector(".stl-ph");
    if (this.phone) { this.el.classList.add("capcut"); this.scroll.insertAdjacentHTML("afterend", '<i class="stl-center"></i>'); }
  }
  fitPps() { const w = this.scroll.clientWidth - 30; if (this.phone) return Math.max(4, Math.min(60, this.scroll.clientWidth * 1.5 / Math.max(1, this.plan.total))); return Math.max(2, w / Math.max(1, this.plan.total)); }
  setZoom(v, anchorX) {
    const old = this.pps, t = (this.scroll.scrollLeft + (anchorX ?? this.scroll.clientWidth / 2)) / old;
    this.zoom = Math.max(0, Math.min(100, v)); this.el.querySelector(".stl-zoom").value = this.zoom;
    this.pps = this.fitPps() * Math.pow(2, this.zoom / 100 * 6);
    if (this.phone) { this.render(); this.syncScroll(); return; }
    this.render(); this.scroll.scrollLeft = t * this.pps - (anchorX ?? this.scroll.clientWidth / 2);
  }
  // telefon: lenta shunday suriladiki, joriy vaqt doim markazdagi chiziq ostida turadi
  syncScroll() { const x = Math.round(this.t * this.pps); if (Math.abs(this.scroll.scrollLeft - x) >= 1) { this._prog = x; this.scroll.scrollLeft = x; } }
  async loadAudio() {
    const P = this.o.P, urls = new Set();
    if (P.voice?.mode !== "none") this.plan.frames.forEach(f => { if (f.ln.clip?.url) urls.add(f.ln.clip.url); });
    for (const u of urls) { try { this.peaks.set(u, await loadBuffer(u)); } catch {} }
    await this.loadMusic(); this.drawVoice(); this.drawMusic();
  }
  async loadMusic() {
    const L = this.o.P.look; this.musicPk = null;
    try { if (L.musicUrl) { const b = await loadBuffer(L.musicUrl); this.musicPk = { p: peaksOf(b, 400), dur: b.duration }; } } catch {}
  }
  async refreshMusic() { await this.loadMusic(); this.drawMusic(); }
  render() {
    const plan = this.plan, pps = this.pps || this.fitPps(), W = Math.ceil(plan.total * pps) + 40, P = this.o.P, L = P.look;
    this.pps = pps; this.inner.style.width = W + "px";
    if (this.phone) { const half = Math.round(this.scroll.clientWidth / 2), c = this.el.querySelector(".stl-center"); this.scroll.style.setProperty("--half", half + "px"); if (c) c.style.left = (this.scroll.offsetLeft + half - 1) + "px"; }
    this.el.querySelector(".stl-all").textContent = fmt(plan.total, false);
    // o'lchov chizig'i
    const step = [.5, 1, 2, 5, 10, 15, 30, 60, 120].find(s => s * pps >= 70) || 300;
    let r = ""; for (let s = 0; s <= plan.total + .01; s += step) r += `<span style="left:${s * pps}px">${step < 1 ? fmt(s) : fmt(s, false)}</span>`;
    this.el.querySelector(".stl-ruler").innerHTML = r;
    const fx = [];
    this.el.querySelector(".stl-frames").innerHTML = plan.frames.map(f => {
      const x = f.s * pps, w = Math.max(2, (f.end - f.s) * pps), tr = f.ln.trans || L.trans || "smooth";
      (f.ln.stk || []).forEach(st => fx.push(`<span class="stl-sfx stk" style="left:${x + 4}px" title="Stiker">${icon("sticker")}</span>`));
      if (f.ln.sfx) fx.push(`<span class="stl-sfx" style="left:${x}px" title="${esc(f.ln.sfx)}">${icon("sfx")}${w > 70 ? esc(f.ln.sfx.replace(/_\d+$/, "").replace(/_/g, " ")) : ""}</span>`);
      else if (f.k > 0 && L.whoosh && L.whoosh !== "none" && (f.first || L.whooshAll)) fx.push(`<span class="stl-sfx wh" style="left:${x}px" title="${esc(L.whoosh)}">${icon("sfx")}</span>`);
      return `<div class="stl-clip${f.k === this.cur ? " on" : ""}${this.sel.has(f.k) ? " sel" : ""}${f.ln.image ? "" : " empty"}" data-k="${f.k}" style="left:${x}px;width:${w}px;${f.ln.image ? `background-image:url('${esc(f.ln.image)}')` : ""}"><b>${f.k + 1}</b>${f.ln.caption && w > 40 ? `<em>${esc(f.ln.caption)}</em>` : ""}</div>`
        + (f.k > 0 ? `<span class="stl-tr" data-trk="${f.k}" style="left:${x}px" title="O'tish: ${esc((TRANSITIONS.find(t => t[0] === tr) || [])[1] || tr)}">${TR_GLYPH[tr] || "◆"}</span>` : "")
        + (plan.cont && f.k > 0 ? `<span class="stl-edge" data-edge="${f.k}" style="left:${x}px" title="Sudrang: kadr almashish vaqti"></span>` : "");
    }).join("");
    this.el.querySelector(".stl-subs").innerHTML = L.subs ? plan.frames.map(f => `<div class="stl-sub" data-k="${f.k}" style="left:${f.s * pps}px;width:${Math.max(2, (f.end - f.s) * pps - 2)}px">${(f.end - f.s) * pps > 30 ? esc(f.ln.text) : ""}</div>`).join("") : `<span class="stl-off">Subtitr o'chirilgan</span>`;
    const sb = L.subBtn; if (sb?.on) (sb.times || []).forEach((r, i) => fx.push(`<span class="stl-sfx sub" data-sbi="${i}" style="left:${Math.max(.3, Math.min(plan.total - 3.4, r * plan.total)) * pps}px" title="Obuna tugmasi — sudrab vaqtini o'zgartiring">${icon("youtube")} obuna</span>`));
    this.el.querySelector(".stl-fx").innerHTML = fx.join("");
    this.el.querySelector(".stl-mname").textContent = L.musicUrl ? (L.musicName || "O'z musiqam") : "Musiqasiz";
    this.drawVoice(); this.drawMusic(); this.setTime(this.t, true);
  }
  canvasOf(sel) {
    const tr = this.el.querySelector(sel), cv = tr.querySelector("canvas"), W = Math.ceil(this.plan.total * this.pps), H = tr.clientHeight || 30, dpr = devicePixelRatio || 1;
    cv.style.width = W + "px"; cv.style.height = H + "px"; cv.width = Math.min(12000, Math.max(1, Math.round(W * dpr))); cv.height = Math.round(H * dpr);
    return { cv, g: cv.getContext("2d"), sx: cv.width / Math.max(1, W), W, H: cv.height };
  }
  drawVoice() {
    if (!this.pps) return;
    const { g, sx, H } = this.canvasOf(".stl-voice"), plan = this.plan, P = this.o.P;
    g.clearRect(0, 0, g.canvas.width, H); g.fillStyle = "#8bc34a";
    if (P.voice?.mode === "none") return;
    const bars = (buf, off, dur, x0, w) => { if (!buf || w < 1) return; const n = Math.max(1, Math.floor(w * sx / 3)), pk = peaksOf(buf, n, off, dur), bw = w * sx / n;
      pk.forEach((v, i) => { const h = Math.max(1, v * (H - 4)); g.fillRect(x0 * sx + i * bw, (H - h) / 2, Math.max(1, bw * .7), h); }); };
    if (plan.cont) { const buf = this.peaks.get(P.voice.single.url); if (buf) bars(buf, 0, Math.min(buf.duration, plan.total), 0, plan.total * this.pps); }
    else plan.frames.forEach(f => { const c = f.ln.clip; if (c?.url) bars(this.peaks.get(c.url), c.off || 0, c.dur, f.s * this.pps, c.dur * this.pps); });
  }
  drawMusic() {
    if (!this.pps) return;
    const { g, sx, W, H } = this.canvasOf(".stl-music"); g.clearRect(0, 0, g.canvas.width, H);
    const m = this.musicPk; if (!m) return;
    g.fillStyle = "rgba(74,163,255,.75)"; const total = this.plan.total, n = Math.floor(W * sx / 3);
    for (let i = 0; i < n; i++) { const t = i / n * total, v = m.p[Math.floor(((t % m.dur) / m.dur) * m.p.length)] || 0, h = Math.max(1, v * (H - 4) * .9); g.fillRect(i * 3, (H - h) / 2, 2, h); }
  }
  setTime(t, force) {
    this.t = t; const x = t * this.pps; this.ph.style.transform = `translateX(${x}px)`;
    this.el.querySelector(".stl-now").textContent = fmt(t);
    const plan = this.plan; let k = 0; for (let i = 0; i < plan.frames.length; i++) { if (t >= plan.frames[i].s) k = i; else break; }
    if (k !== this.cur || force) { this.cur = k; this.el.querySelectorAll(".stl-clip").forEach(c => c.classList.toggle("on", +c.dataset.k === k)); this.el.querySelector(".stl-fr").textContent = `Kadr ${k + 1}/${plan.frames.length}`; }
    if (this.phone) this.syncScroll();
    else if (this.playing) { const s = this.scroll; if (x < s.scrollLeft + 20 || x > s.scrollLeft + s.clientWidth - 60) s.scrollLeft = x - s.clientWidth * .2; }
  }
  selRange(a, b) { this.sel = new Set(); for (let i = Math.min(a, b); i <= Math.max(a, b); i++) this.sel.add(i); }
  selectAll() { this.sel = new Set(this.plan.frames.map(f => f.k)); this.paintSel(); }
  clearSel() { this.sel = new Set(this.cur != null ? [this.cur] : []); this.paintSel(); }
  paintSel() { this.el.querySelectorAll(".stl-clip").forEach(c => c.classList.toggle("sel", this.sel.has(+c.dataset.k))); const n = this.sel.size; this.el.querySelector(".stl-fr").textContent = n > 1 ? `${n} ta kadr belgilandi` : `Kadr ${(this.cur ?? 0) + 1}/${this.plan.frames.length}`; this.o.onSelChange?.(this.sel); }
  setPlaying(p) { this.playing = p; this.el.querySelector('[data-tl="play"]').innerHTML = icon(p ? "pause" : "play"); }
  bind() {
    const xOf = e => e.clientX - this.inner.getBoundingClientRect().left;
    this.el.addEventListener("click", e => {
      const b = e.target.closest("[data-tl]"); if (!b) return;
      const a = b.dataset.tl;
      if (a === "play") this.o.onPlay(); if (a === "prev") this.o.onPrev(); if (a === "next") this.o.onNext();
      if (a === "zin") this.setZoom(this.zoom + 12); if (a === "zout") this.setZoom(this.zoom - 12); if (a === "fit") this.setZoom(0);
    });
    this.el.querySelector(".stl-zoom").addEventListener("input", e => this.setZoom(+e.target.value));
    this.scroll.addEventListener("wheel", e => {
      if (e.ctrlKey) { e.preventDefault(); this.setZoom(this.zoom + (e.deltaY < 0 ? 8 : -8), e.clientX - this.scroll.getBoundingClientRect().left); }
      else if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); this.scroll.scrollLeft += e.deltaY; }
    }, { passive: false });
    if (this.phone) {
      // barmoq bilan surish = vaqtni tanlash (CapCut); bosish = kadrni tanlash; ikki barmoq = zoom
      this.scroll.addEventListener("scroll", () => {
        const x = this.scroll.scrollLeft; if (this._prog != null && Math.abs(x - this._prog) < 2) { this._prog = null; return; } this._prog = null;
        const t = Math.max(0, Math.min(this.plan.total, x / this.pps)); if (Math.abs(t - this.t) * this.pps >= 1) this.o.onSeek(t);
      }, { passive: true });
      this.el.addEventListener("click", e => {
        const clip = e.target.closest(".stl-clip, .stl-sub"); if (!clip || e.target.closest("[data-edge], [data-trk], [data-sbi]")) return;
        const k = +clip.dataset.k; this.anchor = k; this.sel = new Set([k]); this.paintSel(); this.o.onSelect(k);
      });
      let pin = null; const dist = ev => Math.hypot(ev.touches[0].clientX - ev.touches[1].clientX, ev.touches[0].clientY - ev.touches[1].clientY);
      this.scroll.addEventListener("touchstart", ev => { if (ev.touches.length === 2) pin = { d: dist(ev), z: this.zoom }; }, { passive: true });
      this.scroll.addEventListener("touchmove", ev => { if (pin && ev.touches.length === 2) { ev.preventDefault(); this.setZoom(pin.z + Math.log2(dist(ev) / pin.d) / 6 * 100); } }, { passive: false });
      this.scroll.addEventListener("touchend", ev => { if (ev.touches.length < 2) pin = null; }, { passive: true });
    }
    this.inner.addEventListener("pointerdown", e => {
      if (this.phone && !e.target.closest("[data-edge], [data-trk], [data-sbi]")) return;   // telefon: oddiy surish brauzerning o'zida
      const edge = e.target.closest("[data-edge]"), tr = e.target.closest("[data-trk]"), clip = e.target.closest(".stl-clip, .stl-sub"), sbm = e.target.closest("[data-sbi]");
      if (sbm && this.o.onSubTime) {   // obuna belgisini sudrash
        const i = +sbm.dataset.sbi, left0 = sbm.style.left; let nt = null; e.preventDefault(); try { sbm.setPointerCapture(e.pointerId); } catch {} sbm.classList.add("drag");
        bindDrag(sbm, ev => { nt = Math.max(.3, Math.min(this.plan.total - 3.4, xOf(ev) / this.pps)); sbm.style.left = nt * this.pps + "px"; this.o.onSeek(nt + 1.9); },
          () => { sbm.classList.remove("drag"); if (nt != null) this.o.onSubTime(i, nt); },
          () => { sbm.classList.remove("drag"); sbm.style.left = left0; });   // bekor qilindi — joyiga qaytadi
        return;
      }
      if (tr) { this.o.onTrans(+tr.dataset.trk); return; }
      if (edge) {   // kadr chegarasini sudrash
        const k = +edge.dataset.edge, plan = this.plan, prev = plan.frames[k - 1], f = plan.frames[k], lo = prev.s + .25, hi = f.end - .25;
        const clipEl = this.inner.querySelector(`.stl-clip[data-k="${k}"]`), prevEl = this.inner.querySelector(`.stl-clip[data-k="${k - 1}"]`); let nt = f.s;
        const orig = [edge.style.left, clipEl?.style.left, clipEl?.style.width, prevEl?.style.width];
        try { edge.setPointerCapture(e.pointerId); } catch {} edge.classList.add("drag");
        bindDrag(edge, ev => { nt = Math.max(lo, Math.min(hi, xOf(ev) / this.pps)); const x = nt * this.pps; edge.style.left = x + "px"; clipEl.style.left = x + "px"; clipEl.style.width = (f.end - nt) * this.pps + "px"; prevEl.style.width = (nt - prev.s) * this.pps + "px"; this.o.onSeek(nt + .01); },
          () => { edge.classList.remove("drag"); if (Math.abs(nt - f.s) > .005) this.o.onBoundary(k, nt); },
          () => { edge.classList.remove("drag"); edge.style.left = orig[0]; if (clipEl) { clipEl.style.left = orig[1]; clipEl.style.width = orig[2]; } if (prevEl) prevEl.style.width = orig[3]; });
        return;
      }
      if (clip && !e.target.closest(".stl-ruler")) {
        const k = +clip.dataset.k;
        if (e.ctrlKey || e.metaKey) { this.sel.has(k) ? this.sel.delete(k) : this.sel.add(k); this.anchor = k; this.paintSel(); return; }
        if (e.shiftKey) { this.selRange(this.anchor, k); this.paintSel(); return; }
        this.anchor = k; this.sel = new Set([k]); this.paintSel(); this.o.onSelect(k);
        // sichqonchani sudrab bir nechta kadrni belgilash (CapCut kabi)
        try { this.inner.setPointerCapture(e.pointerId); } catch {}
        const kAt = ev => { const tt = xOf(ev) / this.pps, fr = this.plan.frames; let j = 0; for (let i = 0; i < fr.length; i++) if (tt >= fr[i].s) j = i; return j; };
        bindDrag(this.inner, ev => { const j = kAt(ev); this.selRange(k, j); this.paintSel(); });
        return;
      }
      // o'ynatish chizig'ini sudrash (o'lchov chizig'i yoki bo'sh joy)
      if (!clip || e.target.closest(".stl-ruler")) {
        try { this.inner.setPointerCapture(e.pointerId); } catch {} const seek = ev => this.o.onSeek(Math.max(0, Math.min(this.plan.total, xOf(ev) / this.pps))); seek(e);
        bindDrag(this.inner, seek);
      }
    });
  }
}
// Sudrash: pointerup — natija qo'llanadi; pointercancel / lostpointercapture (masalan oyna fokusini yo'qotsa) — bekor qilinadi va tozalanadi
function bindDrag(el, move, end, cancel) {
  let done = false;
  const fin = ok => ev => { if (done) return; done = true; el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", onUp); el.removeEventListener("pointercancel", onCancel); el.removeEventListener("lostpointercapture", onCancel); (ok ? end : cancel)?.(ev); };
  const onUp = fin(true), onCancel = fin(false);
  el.addEventListener("pointermove", move); el.addEventListener("pointerup", onUp); el.addEventListener("pointercancel", onCancel); el.addEventListener("lostpointercapture", onCancel);
}
