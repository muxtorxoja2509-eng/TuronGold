// Quiz montaji — yangi tuzilish (2026-11-30, tasdiqlangan interfeys xaritasi):
//   kompyuter: chapda asboblar (uslub, taymer, matn…) · markazda ko'rish oynasi · o'ngda sozlamalar (tanlanganga qarab) · pastda aqlli panel + qatlamli vaqt chizig'i
//   telefon: ko'rish oynasi → vaqt chizig'i → pastda aqlli panel; asboblar va sozlamalar pastdan chiquvchi panelda
// Undo/Redo (Ctrl+Z / Ctrl+Y), format 16:9 ↔ 9:16, eksport — tepada.
import { $, $$, esc, icon, toast, errorText, fmt, paintIcons, TYPING } from "../ui.js";
import { t } from "../i18n.js";
import { musicLibHTML, musicLibEvent, stopMusicPreview } from "../core/musiclib.js";
import { Images, loadFont, fontGrid } from "../core/gfx.js";
import { renderWav } from "../core/audio.js";
import { QUALITIES, runExport } from "../core/export.js";
import { history, historyKeys } from "../core/history.js";
import { THEMES, BGS, TIMERS, quizPlan, drawQuiz, prepareQuiz, scheduleQuiz, drawTimerPreview } from "./render.js";
import { subOf, subPanelHTML, subPanelEvent, subDraggable, SUB_DUR } from "../core/subscribe.js";
import { bgMedia } from "../core/bgmedia.js";
import { openImageStudio } from "../imggen.js";

export function mountQuizStudio(body, P, { save, go, S }) {
  const L = P.look, res = bgMedia(new Images(() => { if (!playing) draw(); })); L.sub = subOf(L.sub, .66);
  let plan = quizPlan(P), tNow = Math.min(.6, plan.total), playing = false, raf = 0, wall0 = 0, t0 = 0, actx = null, srcs = [], tab = "style", prevAudio = null;
  let sel = null, zoom = 0;   // sel: null | {k:"q", i} | {k:"intro"} | {k:"outro"} | {k:"music"} | {k:"voice", n}
  const mobile = document.documentElement.classList.contains("mobile");
  // ---- chap panel: asboblar ----
  const RAIL = [["style", "bg", "Uslub"], ["view", "eye", "Ko'rinish"], ["timer", "timer", "Taymer"], ["text", "font", "Matn"], ["io", "film", "Kirish"], ["sub", "bell", "Obuna"], "-", ["music", "music", "Musiqa"], ["sfx", "sfx", "Ovozlar"]];
  const TITLES = { style: ["Uslub", "Rang va fon"], view: ["Ko'rinish", "Banner va animatsiyalar"], timer: ["Taymer", "O'ylash vaqti ko'rinishi"], text: ["Matn", "Shrift"], io: ["Kirish va chiqish", "Video boshi va oxiri"],
    sub: ["Obuna tugmasi", "Oxiridagi tugma"], music: ["Musiqa", "Diktor gapirganda o'zi pasayadi"], sfx: ["Ovozlar", "Effektlar va balandlik"] };
  const sw = (key, on, label) => `<div class="p-row"><label>${label}</label><button class="switch${on ? " on" : ""}" data-sw="${key}"></button></div>`;
  const slider = (key, val, min, max) => `<div class="slider"><input type="range" data-sl="${key}" min="${min}" max="${max}" value="${val}"><output>${val}%</output></div>`;
  const ratio = () => P.settings.ratio === "9:16" ? "9:16" : "16:9";

  body.innerHTML = `<div class="ed qz-ed${ratio() === "9:16" ? " r916" : ""}" id="ed">
    <aside class="rail" id="rail">${RAIL.map(x => x === "-" ? `<div class="rail-sep"></div>` : `<button class="rail-btn${tab === x[0] ? " on" : ""}" data-tab="${x[0]}">${icon(x[1])}<span>${t(x[2])}</span></button>`).join("")}</aside>
    <section class="lib" id="lib"><div class="lib-head"><div class="lib-title"><h2 id="libTitle"></h2><button class="icon-btn sm sheet-x" data-close="lib">${icon("close")}</button></div><p class="lib-hint" id="libHint"></p></div><div class="lib-body" id="libBody"></div></section>
    <main class="ed-center"><div class="stage-wrap" id="stageWrap"><div class="stage" id="stage"><canvas id="cv"></canvas></div></div>
      <div class="ed-transport"><span class="time"><b id="tNow"></b> / <span id="tTot"></span></span>
        <div class="tp-mid"><button class="icon-btn" id="pPrev" title="Oldingi">${icon("chevL")}</button><button class="play" id="pPlay" title="Ijro (Space)">${icon("play")}</button><button class="icon-btn" id="pNext" title="Keyingi">${icon("chevR")}</button></div>
        <span class="tp-end"><span id="frLbl"></span><button class="icon-btn sm" id="pFull" title="To'liq ekran">${icon("expand")}</button></span></div></main>
    <aside class="ed-insp" id="insp"><div class="insp-head"><h3 id="inspTitle"></h3><button class="icon-btn sm sheet-x" data-close="insp">${icon("close")}</button></div><div class="insp-body" id="inspBody"></div></aside>
    <section class="ed-tl"><div class="ctx-bar" id="ctx"></div>
      <div class="tl2"><div class="tl2-heads"><div></div><div>${icon("list")} Savollar</div><div>${icon("mic")} Ovoz</div><div>${icon("music")} Musiqa</div><div>${icon("sfx")} Effekt</div></div>
        <div class="tl2-scroll" id="tlScroll"><div class="tl2-inner" id="tlInner"></div></div></div></section>
  </div><div class="ed-scrim" id="scrim" hidden></div>`;

  // ---- tepada: Undo/Redo · format · sifat · eksport ----
  const top = $("#qTopRight"), ex = document.createElement("div"); ex.className = "studio-only exp-top";
  const exHtml = () => `<div class="hist"><button class="icon-btn sm" id="hUndo" title="Bekor qilish (Ctrl+Z)">${icon("undo")}</button><button class="icon-btn sm" id="hRedo" title="Qaytarish (Ctrl+Y)">${icon("redo")}</button></div>
    <div class="seg sm" id="mFmt">${["16:9", "9:16"].map(r => `<button data-v="${r}" class="${ratio() === r ? "on" : ""}">${r}</button>`).join("")}</div>
    <div class="seg sm" id="mQ">${Object.keys(QUALITIES).map(q => `<button data-v="${q}" class="${P.export.quality === q ? "on" : ""}">${q}</button>`).join("")}</div>
    <button class="btn gold sm" id="mExp">${icon("download")} Eksport</button>`;
  const paintTop = () => { ex.innerHTML = exHtml(); paintIcons(ex); const c = H.can(); $("#hUndo").disabled = !c.undo; $("#hRedo").disabled = !c.redo;
    // telefon (dizayn 05): bekor/qaytarish ijro tugmasi yonida, tepada faqat sifat va Eksport
    if (document.documentElement.classList.contains("mobile")) { const tm = $(".ed-transport .tp-mid"); if (tm) { tm.querySelectorAll(".m-hist").forEach(x => x.remove());
      const u = $("#hUndo"), r = $("#hRedo"); u.classList.add("m-hist"); r.classList.add("m-hist"); tm.prepend(u); tm.append(r);
      u.onclick = () => H.undo(); r.onclick = () => H.redo(); }
      ex.insertAdjacentHTML("afterbegin", `<button class="m-qual" id="mQual">${esc(P.export.quality || "1080p")}</button>`); $("#mQual").onclick = () => doExport(); } };
  top.prepend(ex);

  // ---- Undo / Redo ----
  const H = history(P, ["look", "settings", "questions", "title"], {
    onRestore: () => { if (sel?.k === "q" && !P.questions[sel.i]) sel = null; save(); replan(); applyRatio(); panel(); insp(); ctx(); draw(); },
    onChange: () => { if ($("#hUndo")) { const c = H.can(); $("#hUndo").disabled = !c.undo; $("#hRedo").disabled = !c.redo; } }
  });
  const offHist = historyKeys(H, TYPING);
  const commit = soft => H.commit(soft);

  // ---- chap panel tarkibi (avvalgi bo'limlar o'zgarishsiz) ----
  function panel() {
    const el = $("#libBody"); const [ti, hi] = TITLES[tab]; $("#libTitle").textContent = ti; $("#libHint").textContent = hi; let h = "";
    if (tab === "style") h = `<div class="th-grid">${Object.entries(THEMES).map(([k, th]) => `<button class="th-tile${L.theme === k ? " on" : ""}" data-th="${k}"><i style="background:linear-gradient(135deg,${th.bg[0]},${th.bg[1]})"><em style="background:${th.acc}"></em></i><span>${th.name}</span></button>`).join("")}</div>
      <div class="p-sec"><h4>Fon harakati</h4><div class="m-chips">${BGS.map(([v, l]) => `<button class="chip${L.bg === v ? " on" : ""}" data-bg="${v}">${l}</button>`).join("")}</div></div>
      <div class="p-sec"><h4>O'z fonim</h4><div class="row wrap"><button class="btn sm" id="bgImg">${icon("image")} Rasm</button><button class="btn sm" id="bgVid">${icon("film")} Video</button><button class="btn sm" id="bgAi">${icon("sparkle")} AI fon</button>${L.bgUrl ? `<button class="icon-btn sm" id="bgX" title="O'chirish">${icon("trash")}</button>` : ""}</div>
        <p class="faint">${L.bgUrl ? (L.bgKind === "video" ? "Video fon qo'yilgan." : "Rasm fon qo'yilgan.") : "AI mavzuga mos fon chizadi. Video fon takrorlanadi."}</p></div>`;
    if (tab === "view") h = `<div class="p-sec">${sw("bannerOn", L.bannerOn, "Tepada banner")}<input class="input" id="mBanner" value="${esc(L.banner)}" placeholder="BAYROQNI TOP"></div>
      <div class="p-sec">${sw("showNum", L.showNum, "Savol raqami")}${sw("ladder", L.ladder, "Daraja zinapoyasi")}${sw("levelBanner", L.levelBanner, "Daraja banneri")}</div>
      <div class="p-sec">${sw("nextBanner", L.nextBanner, "«Keyingi savol» o'tishi")}${sw("wrongRed", L.wrongRed, "Xato javob titraydi")}${sw("kenburns", L.kenburns, "Rasm yaqinlashadi")}</div>`;
    if (tab === "timer") h = `<div class="tm-grid">${TIMERS.map(([v, l]) => `<button class="tm-tile${L.timer === v ? " on" : ""}" data-tm="${v}"><canvas width="240" height="140" data-tprev="${v}"></canvas><span>${l}</span></button>`).join("")}</div>
      <div class="p-sec"><h4>Vaqt</h4><div class="seg full" id="tmSec">${[3, 5, 7, 10].map(n => `<button data-v="${n}" class="${+P.settings.timer === n ? "on" : ""}">${n} s</button>`).join("")}</div></div>`;
    if (tab === "text") h = `<div class="p-sec"><h4>Shrift</h4>${fontGrid(L.font)}</div>`;
    if (tab === "io") h = `<div class="p-sec">${sw("intro", L.intro, "Kirish")}${sw("outro", L.outro, "Chiqish va obuna")}</div><div class="p-sec"><h4>Sarlavha</h4><input class="input" id="mTitle" value="${esc(P.title)}"></div>
      <div class="p-sec"><h4>Oxirgi so'z</h4><input class="input" id="mOutroT" value="${esc(L.outroText || "")}" placeholder="Avtomatik"></div>`;
    if (tab === "music") h = musicLibHTML("quiz", L.musicUrl) + `${L.musicUrl ? `<div class="m-file">${icon("music")}<span>${esc(L.musicName || "O'z musiqam")}</span><button class="icon-btn sm" id="mMusX">${icon("x")}</button></div>` : `<p class="faint">Musiqa yo'q.</p>`}
      <div class="row" style="margin:8px 0"><button class="btn sm" id="mMusImp">${icon("upload")} Yuklash</button>${L.musicUrl ? `<button class="btn sm ghost" id="mMusP">${icon("play")} Eshitish</button>` : ""}</div>
      <p class="faint">Mualliflik huquqisiz musiqa: YouTube Audio Library.</p><div class="p-sec"><h4>Balandlik</h4>${slider("music", L.vol.music, 0, 100)}</div>`;
    if (tab === "sfx") h = `<div class="p-sec">${sw("sfx", L.sfx, "Ovoz effektlari")}</div><div class="p-sec"><h4>Balandlik</h4><label class="lbl-sm">Diktor</label>${slider("voice", L.vol.voice, 0, 150)}<label class="lbl-sm">Effektlar</label>${slider("sfx", L.vol.sfx, 0, 100)}</div>`;
    if (tab === "sub") h = `<div class="p-sec"><button class="btn sm" id="subPrev">${icon("play")} Ko'rish</button></div>` + subPanelHTML(L.sub);
    el.innerHTML = h; paintIcons(el);
    el.querySelectorAll("[data-tprev]").forEach(c => { loadFont(L.font).then(() => drawTimerPreview(c, c.dataset.tprev, L.theme, L.font)); });
  }

  // ---- o'ng panel: sozlamalar (tanlanganga qarab) ----
  function insp() {
    const tEl = $("#inspTitle"), b = $("#inspBody"); let h = "";
    if (sel?.k === "q") {
      const q = P.questions[sel.i]; tEl.innerHTML = `Savol ${sel.i + 1} <small>/ ${P.questions.length}</small>`;
      h = `<div class="field"><label>Savol</label><textarea class="input" data-qf="q" placeholder="Savol matni">${esc(q.q)}</textarea></div>
        <div class="field"><label>Javoblar · to'g'risini belgilang</label>${q.o.map((o, k) => `<div class="opt-row"><button class="ok-dot${q.a === k ? " on" : ""}" data-ok="${k}" title="To'g'ri javob"></button><input class="input" data-qo="${k}" value="${esc(o)}" placeholder="Javob ${k + 1}"></div>`).join("")}</div>
        <div class="field"><label>Rasm</label><div class="insp-img" style="${q.image ? `background-image:url('${esc(q.image)}')` : ""}">${q.image ? "" : ""}</div>
          <div class="row"><button class="btn sm" id="qImg">${icon("image")} Almashtirish</button>${q.image ? `<button class="btn sm ghost" id="qImgX">${icon("trash")} Olib tashlash</button>` : ""}</div></div>
        <div class="field"><label>Izoh (ixtiyoriy)</label><input class="input" data-qf="explain" value="${esc(q.explain || "")}" placeholder="Qisqa tushuntirish"></div>`;
    } else if (sel?.k === "music") {
      tEl.textContent = "Musiqa";
      h = L.musicUrl ? `<div class="m-file">${icon("music")}<span>${esc(L.musicName || "O'z musiqam")}</span></div><div class="field"><label>Balandlik</label>${slider("music", L.vol.music, 0, 100)}</div>`
        : `<p class="faint">Musiqa yo'q.</p><button class="btn sm gold" id="mMusImp">${icon("upload")} Yuklash</button>`;
    } else if (sel?.k === "voice") {
      const v = plan.voices[sel.n];
      const clip = v?.i != null ? P.questions[v.i][v.k] : null;
      tEl.textContent = v?.k === "va" ? `Javob ovozi · Savol ${v.i + 1}` : `Savol ovozi · Savol ${(v?.i ?? 0) + 1}`;
      h = `<div class="field"><label>Balandlik</label>${slider("voice", L.vol.voice, 0, 150)}</div>`;
      if (clip) {
        const sourceMax = P.voice.mode === "single" ? (P.voice.single?.dur || clip.off + clip.dur) : (clip.off + clip.dur);
        h += `<div class="field"><label>Ovozni kesish</label>
          <div class="row"><input class="input" type="number" min="0" max="${Math.max(0, sourceMax - .1).toFixed(2)}" step=".1" data-vcut="off" value="${(clip.off || 0).toFixed(2)}" style="width:120px"><span class="muted">Boshlanish (s)</span></div>
          <div class="row"><input class="input" type="number" min=".1" max="${sourceMax.toFixed(2)}" step=".1" data-vcut="dur" value="${(clip.dur || .1).toFixed(2)}" style="width:120px"><span class="muted">Davomiylik (s)</span></div>
          <button class="btn sm" id="vClipP">${icon("play")} Kesimni eshitish</button></div>`;
      }
      h += `<button class="btn sm" id="goVoice">${icon("mic")} Ovoz bosqichi</button><p class="faint">Ovozni tinglab, boshlanish va davomiyligini shu yerda sozlashingiz mumkin.</p>`;
    } else if (sel?.k === "intro" || sel?.k === "outro") {
      const isIn = sel.k === "intro"; tEl.textContent = isIn ? "Kirish" : "Chiqish";
      h = isIn ? `<div class="field"><label>Sarlavha</label><input class="input" id="mTitle" value="${esc(P.title)}"></div>`
        : `<div class="field"><label>Oxirgi so'z</label><input class="input" id="mOutroT" value="${esc(L.outroText || "")}" placeholder="Avtomatik"></div><button class="btn sm" data-tab="sub">${icon("bell")} Obuna tugmasi</button>`;
    } else {
      tEl.textContent = "Loyiha";
      h = `<div class="field"><label>Sarlavha</label><input class="input" id="mTitle" value="${esc(P.title)}"></div>
        <div class="field"><label>Banner</label><input class="input" id="mBanner" value="${esc(L.banner)}" placeholder="BAYROQNI TOP"></div>
        <div class="field"><label>O'ylash vaqti</label><div class="seg full" id="tmSec">${[3, 5, 7, 10].map(n => `<button data-v="${n}" class="${+P.settings.timer === n ? "on" : ""}">${n} s</button>`).join("")}</div></div>
        <div class="field"><label>Format</label><div class="seg full" id="mFmt2">${["16:9", "9:16"].map(r => `<button data-v="${r}" class="${ratio() === r ? "on" : ""}">${r === "16:9" ? "16:9 · YouTube" : "9:16 · Shorts"}</button>`).join("")}</div></div>
        <p class="faint">${P.questions.length} ta savol · ${fmt(plan.total, false)}. Savolni tahrirlash uchun pastdagi vaqt chizig'ida bosing.</p>`;
    }
    b.innerHTML = h; paintIcons(b);
  }

  // ---- aqlli panel: tanlanganga mos tugmalar ----
  const cb = (act, ic, label, cls = "") => `<button class="ctx-btn ${cls}" data-act="${act}">${icon(ic)}<span>${label}</span></button>`;
  function ctx() {
    let lbl = "", h = "";
    if (sel?.k === "q") { lbl = `Savol ${sel.i + 1}`; h = cb("edit", "edit", "Savol") + cb("answers", "check", "Javoblar") + cb("image", "image", "Rasm") + cb("timer", "timer", "Vaqt") + cb("dup", "copy", "Nusxa") + cb("del", "trash", "O'chirish", "danger"); }
    else if (sel?.k === "music") { lbl = "Musiqa"; h = cb("musRep", "upload", "Almashtirish") + cb("musVol", "vol", "Balandlik") + (L.musicUrl ? cb("musDel", "trash", "O'chirish", "danger") : ""); }
    else if (sel?.k === "voice") { lbl = "Ovoz"; h = cb("voiceVol", "vol", "Balandlik") + cb("goVoice", "mic", "Qayta yaratish"); }
    else if (sel?.k === "intro" || sel?.k === "outro") { lbl = sel.k === "intro" ? "Kirish" : "Chiqish"; h = cb("edit", "edit", "Tahrirlash") + (sel.k === "outro" ? cb("tab:sub", "bell", "Obuna") : "") + cb("ioOff", "eyeX", "O'chirish", "danger"); }
    else h = cb("tab:style", "image", "Media") + cb("tab:music", "music", "Audio") + cb("tab:text", "font", "Matn") + cb("tab:view", "sparkle", "Effekt") + cb("fmt", "ratio", "Format");
    const zoomBtns = `<span class="ctx-sp"></span><span class="tl2-zoom"><button class="icon-btn sm" data-act="zout" title="Kichraytirish">${icon("zoomOut")}</button><button class="icon-btn sm" data-act="zin" title="Kattalashtirish">${icon("zoomIn")}</button></span>`;
    $("#ctx").innerHTML = (lbl ? `<span class="ctx-lbl">${esc(lbl)}</span>` : "") + h + (sel ? cb("desel", "close", "Yopish") : "") + (mobile ? "" : zoomBtns);
    paintIcons($("#ctx"));
  }

  // ---- qatlamli vaqt chizig'i ----
  const pps = () => { const w = $("#tlScroll").clientWidth || 600, fit = Math.max(mobile ? 26 : 0, (w - 16) / plan.total); return zoom ? Math.max((w - 16) / plan.total, zoom) : fit; };   // telefonda kamida 26 px/soniya — bloklar o'qiladi
  function tlRender() {
    const k = pps(), W = Math.ceil(plan.total * k) + 16, X = t => Math.round(t * k);
    const step = [1, 2, 5, 10, 15, 30, 60].find(s => s * k >= 64) || 120; let ruler = "";
    for (let s = 0; s <= plan.total; s += step) ruler += `<i style="left:${X(s)}px">${fmt(s, false)}</i>`;
    const clip = (s, e, cls, inner, attrs, style = "") => `<div class="tl2-clip ${cls}${e - s < .9 ? " thin" : ""}" ${attrs} style="left:${X(s)}px;width:${Math.max(4, X(e) - X(s) - 2)}px;${style}">${inner}</div>`;
    let qs = "";
    if (plan.intro) qs += clip(0, plan.intro, sel?.k === "intro" ? "sel" : "", `<b>Kirish</b>`, `data-sel="intro"`, "--c:#5a5a5a");
    plan.items.forEach(it => { qs += clip(it.s, it.e, sel?.k === "q" && sel.i === it.i ? "sel" : "", `<b>${it.i + 1}</b><span>${esc((it.q.q || it.q.o[it.q.a] || "").slice(0, 40))}</span>`, `data-sel="q:${it.i}"`, `--c:var(--t-scene);${it.q.image ? `background-image:url('${esc(it.q.image)}')` : ""}`); });
    if (L.outro) qs += clip(plan.outroS, plan.total, sel?.k === "outro" ? "sel" : "", `<b>Chiqish</b>`, `data-sel="outro"`, "--c:#5a5a5a");
    const vs = plan.voices.map((v, n) => clip(v.t, v.t + (v.dur || 1), sel?.k === "voice" ? "sel" : "", "", `data-sel="voice:${n}"`, "--c:var(--t-voice)")).join("");
    const mus = L.musicUrl ? clip(0, plan.total, sel?.k === "music" ? "sel" : "", `${icon("music")}<span>${esc(L.musicName || "Musiqa")}</span>`, `data-sel="music"`, "--c:var(--t-music)")
      : `<div class="tl2-clip thin" data-sel="music" style="left:4px;width:120px;--c:#333"><span>+ Musiqa</span></div>`;
    const marks = L.sfx ? plan.ev.filter(e => e.id !== "click_tick").map(e => `<span class="tl2-mark" style="left:${X(e.t)}px"></span>`).join("") : "";
    $("#tlInner").style.width = W + "px";
    $("#tlInner").innerHTML = `<div class="tl2-ruler" id="tlRuler">${ruler}</div><div class="tl2-track">${qs}</div><div class="tl2-track">${vs}</div><div class="tl2-track">${mus}</div><div class="tl2-track">${marks}</div><div class="tl2-head" id="tlHead"></div>`;
    if (mobile) {   // telefon: CapCut kabi — oq chiziq markazda, lenta suriladi
      const sc = $("#tlScroll"), tl = sc.closest(".tl2"), half = Math.round(sc.clientWidth / 2); tl.classList.add("capcut"); sc.style.setProperty("--half", half + "px");
      let c = tl.querySelector(".tl2-center"); if (!c) { c = document.createElement("i"); c.className = "tl2-center"; tl.append(c); } c.style.left = (sc.offsetLeft + half - 1) + "px";
    }
    paintIcons($("#tlInner")); head();
  }
  let progX = null;
  const syncScroll = () => { const sc = $("#tlScroll"); if (!sc) return; const x = Math.round(tNow * pps()); if (Math.abs(sc.scrollLeft - x) >= 1) { progX = x; sc.scrollLeft = x; } };
  const head = () => { const h = $("#tlHead"); if (h) h.style.left = Math.round(tNow * pps()) + "px"; if (mobile) syncScroll(); };

  // ---- ko'rish oynasi ----
  const cv = $("#cv"), g = cv.getContext("2d"); let surf = null;
  const fit = () => { const r = $("#stageWrap").getBoundingClientRect(), b = ratio() === "9:16" ? [1080, 1920] : [1920, 1080], sc = Math.min((r.width - 16) / b[0], (r.height - 8) / b[1]); if (sc <= 0) return;
    const w = Math.floor(b[0] * sc), h = Math.floor(b[1] * sc); $("#stage").style.width = w + "px"; $("#stage").style.height = h + "px"; const D = Math.min(devicePixelRatio || 1, 2, 1600 / Math.max(w, h)), W2 = Math.round(w * D), H2 = Math.round(h * D); cv.width = W2; cv.height = H2; surf = document.createElement("canvas"); surf.width = W2; surf.height = H2; draw(); tlRender(); };
  function draw() {
    if (!surf) return; drawQuiz(surf, tNow, P, plan, res); g.drawImage(surf, 0, 0);
    $("#tNow").textContent = fmt(tNow); $("#tTot").textContent = fmt(plan.total, false); head();
    const it = plan.items.find(x => tNow >= x.s && tNow < x.e); $("#frLbl").textContent = tNow < plan.intro ? "Kirish" : tNow >= plan.outroS ? "Chiqish" : it ? `Savol ${it.i + 1}/${plan.items.length}` : "";
  }
  const replan = () => { plan = quizPlan(P); tNow = Math.min(tNow, plan.total); tlRender(); };
  const applyRatio = () => { $("#ed").classList.toggle("r916", ratio() === "9:16"); fit(); paintTop(); };
  const stopAudio = () => { srcs.forEach(s => { try { s.stop(); } catch {} }); srcs = []; };
  async function play() { if (tNow >= plan.total - .1) tNow = 0; actx = actx || new AudioContext(); await actx.resume(); stopAudio(); srcs = await scheduleQuiz(actx, P, plan, tNow, actx.destination); playing = true; t0 = tNow; wall0 = performance.now(); $("#pPlay").innerHTML = icon("pause"); raf = requestAnimationFrame(loop); }
  function pause() { playing = false; cancelAnimationFrame(raf); stopAudio(); $("#pPlay").innerHTML = icon("play"); }
  function loop(n) { if (!playing) return; tNow = Math.min(plan.total, t0 + (n - wall0) / 1000); draw(); followHead(); if (tNow >= plan.total) return pause(); raf = requestAnimationFrame(loop); }
  const followHead = () => { if (mobile) return syncScroll(); const sc = $("#tlScroll"), x = tNow * pps(); if (x < sc.scrollLeft + 40 || x > sc.scrollLeft + sc.clientWidth - 40) sc.scrollLeft = Math.max(0, x - sc.clientWidth / 3); };
  const marks = () => [...(plan.intro ? [.6] : []), ...plan.items.map(it => it.s + .6), ...(L.outro ? [plan.outroS + 1.5] : [])];
  const jump = dir => { const ms = marks(), k = ms.findIndex(m => m > tNow + .05); const idx = dir > 0 ? (k < 0 ? ms.length - 1 : k) : Math.max(0, (k < 0 ? ms.length : k) - 2); if (playing) pause(); tNow = ms[idx] ?? 0; draw(); followHead(); };
  const changed = (rp = false, soft = false) => { save(); if (rp) replan(); draw(); commit(soft); };
  const stopPrev = () => { try { prevAudio?.pause(); } catch {} prevAudio = null; stopMusicPreview(); };

  // ---- tanlash, panellar (telefonda pastdan chiqadi) ----
  const sheet = (id, open) => { if (!mobile) return; $("#" + id).classList.toggle("open", open); const any = $("#lib").classList.contains("open") || $("#insp").classList.contains("open"); $("#scrim").hidden = !any; };
  const closeSheets = () => { sheet("lib", false); sheet("insp", false); };
  function select(s, seek = true) {
    sel = s; if (seek && s) { if (playing) pause(); const it = s.k === "q" ? plan.items[s.i] : null; tNow = it ? it.s + .6 : s.k === "intro" ? .6 : s.k === "outro" ? plan.outroS + 1.5 : s.k === "voice" ? plan.voices[s.n]?.t ?? tNow : tNow; draw(); }
    insp(); ctx(); tlRender();
  }
  const openTab = t => { tab = t; $$("#rail .rail-btn").forEach(b => b.classList.toggle("on", b.dataset.tab === t)); panel(); sheet("insp", false); sheet("lib", true); };
  const focusInsp = q => { sheet("lib", false); sheet("insp", true); setTimeout(() => $("#inspBody " + q)?.focus(), mobile ? 260 : 0); };
  async function pickImage(i) {
    try { const [f] = await turon.media.import(P.id, "image", false); if (!f) return; P.questions[i].image = f.url; await res.waitImg?.(f.url); changed(); insp(); tlRender(); toast("Rasm almashtirildi"); } catch (er) { toast(errorText(er), true); }
  }
  async function act(a) {
    if (a.startsWith("tab:")) return openTab(a.slice(4));
    if (a === "desel") { closeSheets(); return select(null, false); }
    if (a === "fmt") return setRatio(ratio() === "9:16" ? "16:9" : "9:16");
    if (a === "zin" || a === "zout") { const k = pps(); zoom = a === "zin" ? k * 1.5 : k / 1.5; return tlRender(); }
    if (sel?.k === "q") {
      const i = sel.i;
      if (a === "edit") return focusInsp('[data-qf="q"]');
      if (a === "answers") return focusInsp("[data-qo]");
      if (a === "image") return pickImage(i);
      if (a === "timer") return openTab("timer");
      if (a === "dup") { const c = JSON.parse(JSON.stringify(P.questions[i])); c.id = (crypto.randomUUID?.() || String(Math.random())).slice(0, 12); P.questions.splice(i + 1, 0, c); changed(true); select({ k: "q", i: i + 1 }); return toast("Nusxa qo'shildi"); }
      if (a === "del") { if (P.questions.length <= 1) return toast("Kamida bitta savol kerak", true); P.questions.splice(i, 1); changed(true); closeSheets(); select(null, false); return toast("Savol o'chirildi · Ctrl+Z — qaytarish"); }
    }
    if (a === "musRep") { try { const [f] = await turon.media.import(P.id, "audio", false); if (f) { stopPrev(); L.musicUrl = f.url; L.musicName = f.name; changed(); select({ k: "music" }, false); } } catch (er) { toast(errorText(er), true); } return; }
    if (a === "musVol" || a === "voiceVol") return focusInsp("[data-sl]");
    if (a === "musDel") { stopPrev(); L.musicUrl = ""; L.musicName = ""; changed(); return select(null, false); }
    if (a === "goVoice") return go("voice");
    if (a === "edit" && (sel?.k === "intro" || sel?.k === "outro")) return focusInsp("input");
    if (a === "ioOff" && (sel?.k === "intro" || sel?.k === "outro")) { L[sel.k] = false; changed(true); return select(null, false); }
  }
  function setRatio(r) { if (ratio() === r) return; P.settings.ratio = r; save(); applyRatio(); insp(); commit(); toast(r === "9:16" ? "Format: 9:16 (Shorts)" : "Format: 16:9 (YouTube)"); }

  async function doExport() {
    pause(); stopPrev();
    runExport(P, Ps => { const P = Ps, L = Ps.look, plan = quizPlan(Ps); return { plan, draw: async (c, tt) => { if (L.bg === "own") await res.seekBg(L, tt); drawQuiz(c, tt, P, plan, res); }, prepare: async () => { await loadFont(L.font); await prepareQuiz(P, res); }, audio: () => renderWav(plan.total, (ctx2, t1, out) => scheduleQuiz(ctx2, P, plan, t1, out)) }; }, { save, after: () => { res.resumeBg(L); }, seo: () => go("seo") });
  }
  ex.onclick = e => {
    const q = e.target.closest("#mQ button"); if (q) { P.export.quality = q.dataset.v; save(); paintTop(); }
    const f = e.target.closest("#mFmt button"); if (f) setRatio(f.dataset.v);
    if (e.target.closest("#hUndo")) H.undo(); if (e.target.closest("#hRedo")) H.redo();
    if (e.target.closest("#mExp")) doExport();
  };

  // ---- vaqt chizig'i: bosish, ruler bo'ylab surish ----
  const tlSeek = e => { const r = $("#tlInner").getBoundingClientRect(); if (playing) pause(); tNow = Math.max(0, Math.min(plan.total, (e.clientX - r.left) / pps())); draw(); };
  if (mobile) {
    $("#tlScroll").addEventListener("scroll", () => {
      const sc = $("#tlScroll"), x = sc.scrollLeft; if (progX != null && Math.abs(x - progX) < 2) { progX = null; return; } progX = null;
      const t = Math.max(0, Math.min(plan.total, x / pps())); if (Math.abs(t - tNow) * pps() < 1) return; if (playing) pause(); tNow = t; draw();
    }, { passive: true });
    $("#tlScroll").addEventListener("click", e => { const c = e.target.closest("[data-sel]"); if (!c) return; const [k, n] = c.dataset.sel.split(":"); if (k === "music" && !L.musicUrl) return openTab("music"); select(k === "q" ? { k, i: +n } : k === "voice" ? { k, n: +n } : { k }); });
  }
  $("#tlScroll").addEventListener("pointerdown", e => {
    if (mobile) return;   // telefonda barmoq bilan surish brauzerning o'zida (yuqoridagi scroll)
    const c = e.target.closest("[data-sel]");
    if (c) { const [k, n] = c.dataset.sel.split(":"); if (k === "music" && !L.musicUrl) return openTab("music"); return select(k === "q" ? { k, i: +n } : k === "voice" ? { k, n: +n } : { k }); }
    if (e.target.closest("#tlRuler") || e.target.closest(".tl2-track")) { tlSeek(e); const mv = ev => tlSeek(ev), up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); }; addEventListener("pointermove", mv); addEventListener("pointerup", up); }
  });

  body.addEventListener("click", e => { if (tab === "music") musicLibEvent(e, L, rd => { if (rd) { changed(); tlRender(); } else panel(); }); });
  body.onclick = async e => {
    const tg = e.target;
    const cl = tg.closest("[data-close]"); if (cl) return sheet(cl.dataset.close, false);
    const ac = tg.closest("[data-act]"); if (ac) return act(ac.dataset.act);
    const tb = tg.closest("[data-tab]"); if (tb) return openTab(tb.dataset.tab);
    if (tg.closest("#subPrev")) { if (playing) pause(); tNow = Math.max(0, plan.outroS + .4); play(); return; }
    if (tab === "sub" && tg.closest("#libBody") && subPanelEvent(e, L.sub, rd => { save(); seeSub(); draw(); commit(); if (rd) panel(); })) return;
    if (tg.closest("#pPlay")) playing ? pause() : play();
    if (tg.closest("#pPrev")) jump(-1); if (tg.closest("#pNext")) jump(1);
    if (tg.closest("#pFull")) { const st = $("#stageWrap"); if (document.fullscreenElement) document.exitFullscreen?.(); else st.requestFullscreen?.().then(() => setTimeout(fit, 120)).catch(() => {}); }
    const ok = tg.closest("[data-ok]"); if (ok && sel?.k === "q") { P.questions[sel.i].a = +ok.dataset.ok; changed(); insp(); }
    if (tg.closest("#qImg") && sel?.k === "q") return pickImage(sel.i);
    if (tg.closest("#qImgX") && sel?.k === "q") { P.questions[sel.i].image = null; changed(); insp(); tlRender(); }
    if (tg.closest("#goVoice")) return go("voice");
    if (tg.closest("#vClipP") && sel?.k === "voice") {
      const v = plan.voices[sel.n], clip = v?.i != null ? P.questions[v.i][v.k] : null;
      if (clip) {
        stopPrev();
        const preview = new Audio(clip.url);
        prevAudio = preview;
        preview.addEventListener("loadedmetadata", () => { try { preview.currentTime = Math.min(clip.off || 0, Math.max(0, preview.duration - .05)); } catch {} }, { once: true });
        preview.play()
          .then(() => setTimeout(() => { if (prevAudio === preview) { preview.pause(); prevAudio = null; } }, Math.max(100, (clip.dur || 1) * 1000)))
          .catch(er => { if (prevAudio === preview) prevAudio = null; toast("Ovozni eshittirib bo'lmadi: " + (er?.message || er), true); });
      }
    }
    const th = tg.closest("[data-th]"); if (th) { L.theme = th.dataset.th; changed(); panel(); }
    const bgb = tg.closest("[data-bg]"); if (bgb) { if (bgb.dataset.bg === "own" && !L.bgUrl) return toast("Avval rasm yoki video yuklang", true); L.bg = bgb.dataset.bg; changed(); panel(); }
    const bi = tg.closest("#bgImg, #bgVid"); if (bi) { try { const vid = bi.id === "bgVid", [f] = await turon.media.import(P.id, vid ? "video" : "image", false); if (f) { L.bgUrl = f.url; L.bgKind = vid ? "video" : "image"; L.bg = "own"; if (!vid) await res.waitImg(f.url); changed(); panel(); if (vid) setTimeout(draw, 600); } } catch (er) { toast(errorText(er), true); } }
    if (tg.closest("#bgX")) { L.bgUrl = ""; L.bgKind = ""; if (L.bg === "own") L.bg = "rays"; changed(); panel(); }
    if (tg.closest("#bgAi")) {
      const rStr = ratio();
      const subj = P.settings.subject || P.title || "general knowledge";
      await openImageStudio({
        project: P,
        ratio: rStr,
        settings: S,
        title: "Quiz orqa foni · Rasm generatsiyasi",
        subtitle: "Google Flow (dastur ichida) yoki fayldan",
        noPatch: true,
        jobs: [{
          index: 0,
          label: "Quiz fon rasmi",
          query: `${subj} colorful abstract background`,
          prompt: `Vibrant colorful quiz show background, theme: ${subj}. Soft abstract shapes and subtle themed objects around the edges, big calm empty area in the center for questions, bright saturated colors, smooth gradients, ${rStr === "9:16" ? "vertical 9:16" : "wide 16:9"}, no text, no letters, no numbers, no logos, no watermark`,
          ratio: rStr,
          name: "quiz-fon",
          hasImage: !!(L.bg === "own" && L.bgUrl),
          image: L.bg === "own" ? L.bgUrl : null
        }],
        onEach: async (_idx, url) => {
          L.bgUrl = url; L.bgKind = "image"; L.bg = "own";
          await res.waitImg(url);
          changed();
          panel();
        }
      });
    }
    const tm = tg.closest("[data-tm]"); if (tm) { L.timer = tm.dataset.tm; const it = plan.items[0]; if (it && (tNow < it.ts || tNow > it.te)) tNow = it.ts + 1; changed(); panel(); }
    const ts = tg.closest("#tmSec button"); if (ts) { P.settings.timer = +ts.dataset.v; changed(true); panel(); insp(); }
    const f2 = tg.closest("#mFmt2 button"); if (f2) setRatio(f2.dataset.v);
    const s = tg.closest("[data-sw]"); if (s) { L[s.dataset.sw] = !L[s.dataset.sw]; changed(["intro", "outro", "ladder", "levelBanner"].includes(s.dataset.sw)); panel(); }
    if (tg.closest("#mMusImp")) { try { const [f] = await turon.media.import(P.id, "audio", false); if (f) { stopPrev(); L.musicUrl = f.url; L.musicName = f.name; changed(); tlRender(); panel(); insp(); } } catch (er) { toast(errorText(er), true); } }
    if (tg.closest("#mMusX")) { stopPrev(); L.musicUrl = ""; L.musicName = ""; changed(); tlRender(); panel(); }
    if (tg.closest("#mMusP") && L.musicUrl) { if (prevAudio) stopPrev(); else { prevAudio = new Audio(L.musicUrl); prevAudio.volume = L.vol.music / 100; prevAudio.play().catch(er => { prevAudio = null; toast("Musiqa faylini eshittirib bo'lmadi: " + (er?.message || er), true); }); } }
  };
  body.oninput = e => {
    const tg = e.target;
    if (tg.dataset.sl) { L.vol[tg.dataset.sl] = +tg.value; tg.nextElementSibling.textContent = tg.value + "%"; save(); commit(true); }
    if (tg.dataset.vcut && sel?.k === "voice") {
      const v = plan.voices[sel.n], clip = v?.i != null ? P.questions[v.i][v.k] : null;
      if (clip) {
        const sourceMax = P.voice.mode === "single" ? (P.voice.single?.dur || clip.off + clip.dur) : (clip.dur + (clip.off || 0));
        if (tg.dataset.vcut === "off") {
          clip.off = Math.max(0, Math.min(sourceMax - .1, +tg.value || 0));
          clip.dur = Math.max(.1, Math.min(clip.dur, sourceMax - clip.off));
        }
        if (tg.dataset.vcut === "dur") clip.dur = Math.max(.1, Math.min(sourceMax - (clip.off || 0), +tg.value || .1));
        clip.exact = false;
        save();
        replan();
        commit(true);
        draw();
        tlRender();
      }
    }
    if (tg.id === "mTitle") { P.title = tg.value; save(); draw(); commit(true); }
    if (tg.id === "mBanner") { L.banner = tg.value; save(); draw(); commit(true); }
    if (tg.id === "mOutroT") { L.outroText = tg.value; save(); draw(); commit(true); }
    if (sel?.k === "q" && (tg.dataset.qf || tg.dataset.qo)) { const q = P.questions[sel.i]; if (tg.dataset.qf) q[tg.dataset.qf] = tg.value; else q.o[+tg.dataset.qo] = tg.value; save(); draw(); commit(true); if (tg.dataset.qf === "q") tlRender(); }
    if (tab === "sub" && tg.closest("#libBody")) subPanelEvent(e, L.sub, rd => { save(); seeSub(); draw(); commit(true); if (rd) panel(); });
  };
  const seeSub = () => { if (playing || !L.outro) return; if (tNow < plan.outroS + .6 || tNow > plan.outroS + .6 + SUB_DUR) tNow = Math.min(plan.total - .05, plan.outroS + 2.3); };
  body.addEventListener("click", async e => { const f = e.target.closest("[data-font]"); if (!f) return; L.font = f.dataset.font; await loadFont(L.font); changed(); panel(); });
  $("#scrim").onclick = closeSheets;
  const onKey = e => {
    if (e.target.closest?.(TYPING)) return;
    if (e.code === "Space") { e.preventDefault(); playing ? pause() : play(); }
    if (e.key === "ArrowLeft") jump(-1); if (e.key === "ArrowRight") jump(1);
    if (e.key === "Escape" && sel) select(null, false);
    if ((e.key === "Delete" || e.key === "Backspace") && sel?.k === "q") { e.preventDefault(); act("del"); }
  };
  document.addEventListener("keydown", onKey);
  const ro = new ResizeObserver(fit); ro.observe($("#stageWrap")); const ro2 = new ResizeObserver(() => tlRender()); ro2.observe($("#tlScroll"));
  const offSub = subDraggable(cv, () => L.outro ? L.sub : null, () => tNow >= plan.outroS + .6 && tNow <= plan.outroS + .6 + SUB_DUR, () => draw(), () => { save(); commit(); if (tab === "sub") panel(); });
  paintTop(); panel(); insp(); ctx(); tlRender();
  Promise.all([loadFont(L.font), loadFont("Montserrat"), prepareQuiz(P, res)]).then(draw).catch(draw);
  const bgTick = setInterval(() => { if (!playing && L.bg === "own" && L.bgKind === "video") draw(); }, 120);
  return () => { offSub(); offHist(); clearInterval(bgTick); pause(); stopPrev(); ro.disconnect(); ro2.disconnect(); ex.remove(); $("#scrim")?.remove(); document.removeEventListener("keydown", onKey); try { actx?.close(); } catch {} };
}
