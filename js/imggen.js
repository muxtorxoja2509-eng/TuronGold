// imggen.js — Barcha shablonlar (Stickman, O'zbek, Tayyor loyiha, AI Animatsiya, Quiz, Monster, Comparison)
// uchun yagona dastur ichidagi Rasm Generatsiya Studiyasi:
// 1) Dastur ichida Google Flow (<webview> avtomatik + qo'lda yuklash/o'ng tugma) va Pinterest
// 2) AI API (Gemini / OpenAI) ketma-ket/parallel chizish (runImageApiQueue)
// 3) Tezkor prompt nusxalash / bufer / fayldan yuklash

import { $, $$, esc, icon, toast, errorText, copyText, paintIcons } from "./ui.js";
import { imageModel } from "./data.js";
import { runImageApiQueue } from "./genimages.js";
import { openFlowDialog } from "./flow-dialog.js";

const hasFlowEmbed = () => !!(window.turon?.isDesktop || window.turon?.flow?.embedded);
const hasSplitWeb = () => !!window.turon?.isDesktop;
const WEB_SITES = {
  flow: { name: "Google Flow", url: "https://flow.google.com/", part: "persist:flow" },
  pinterest: { name: "Pinterest", url: q => "https://www.pinterest.com/search/pins/?q=" + encodeURIComponent(String(q || "").slice(0, 120)), part: "persist:web" }
};

export async function openImageStudio({
  project,
  ratio = "16:9",
  jobs = [],
  settings,
  title = "Rasm generatsiyasi · Dastur ichida",
  subtitle = "",
  initialTab,
  noPatch = false,
  onEach,
  onDone
}) {
  if (!jobs.length) {
    toast("Chizish uchun kadrlar topilmadi", true);
    return null;
  }

  const getSet = async () => {
    if (typeof settings === "function") return settings();
    if (settings) return settings;
    return turon.settings.get().catch(() => ({}));
  };

  const singleMode = jobs.length === 1;
  const list = jobs.map((j, pos) => ({
    pos,
    index: typeof j.index === "number" ? j.index : pos,
    pn: typeof j.pn === "number" ? j.pn : undefined,
    field: j.field || undefined,
    label: j.label || `${pos + 1}-kadr`,
    query: String(j.query || j.label || "").trim(),
    prompt: String(j.prompt || "").trim(),
    name: j.name || `kadr-${(typeof j.index === "number" ? j.index : pos) + 1}`,
    ratio: j.ratio || ratio || "16:9",
    image: j.image || null,
    hasImage: !!j.hasImage
  }));

  if (window.turon?.flow && initialTab !== "manual") {
    return openFlowDialog({
      project,
      aspect: ratio,
      noPatch: !!noPatch,
      onUpdateFrame: (idx, url) => {
        const item = list.find(x => x.index === idx) || list[idx];
        if (item) {
          item.image = url;
          item.hasImage = true;
          try { onEach?.(item.index, url, item); } catch {}
        }
      },
      onDone,
      allLines: () => list.map(j => ({
        idx: j.index,
        ln: {
          id: "job-" + j.index,
          prompt: j.prompt || j.label || "",
          text: j.label || "",
          image: j.hasImage ? (j.image || "done") : null,
          name: j.name,
          ratio: j.ratio
        },
        target: typeof j.pn === "number" ? { n: j.pn, field: j.field || "image" } : undefined
      }))
    });
  }

  const m = $("#modal");
  const card = $("#modalCard");
  const desktop = hasFlowEmbed();
  const splitWeb = hasSplitWeb();
  let tab = initialTab && initialTab !== "api" ? initialTab : "flow"; // AI API bo'limi olib tashlandi (egasi qarori 2026-12-06): faqat Flow va Prompt & Fayl
  let webSite = "flow";
  let showWeb = false;
  let onlyEmpty = !singleMode && list.some(x => !x.hasImage) && list.some(x => x.hasImage);
  let targetPos = Math.max(0, list.findIndex(x => !x.hasImage));
  if (singleMode) targetPos = 0;

  let flowMode = splitWeb ? (localStorage.getItem("turon_flow_mode") || "") : "embedded";
  let selectedModel = localStorage.getItem("turon_flow_model") || "Nano Banana 2";
  let selectedParallel = parseInt(localStorage.getItem("turon_flow_parallel") || "2", 10);
  if (![1, 2, 3].includes(selectedParallel)) selectedParallel = 2;
  let statusData = { page: {}, state: {}, browser: null, chromeBrowser: null, embedded: desktop };
  let signingIn = false;

  let apiCtrl = null;
  let apiBusy = false;
  let apiProg = null;
  let pollTimer = null;
  let closed = false;
  let webMounted = false;
  let lastFlowSig = "";

  const setObj = await getSet();
  const mdl = imageModel(setObj);

  const selectedJobs = () => (onlyEmpty ? list.filter(x => !x.hasImage) : list);
  const doneCount = () => list.filter(x => x.hasImage).length;

  function applyResult(idx, url) {
    const item = list.find(x => x.index === idx);
    if (item) {
      item.image = url;
      item.hasImage = true;
    }
    try { onEach?.(idx, url, item); } catch {}
    if (targetPos < list.length && list[targetPos]?.index === idx) {
      const next = list.findIndex((x, k) => k > targetPos && !x.hasImage);
      const any = list.findIndex(x => !x.hasImage);
      targetPos = next >= 0 ? next : (any >= 0 ? any : targetPos);
    }
    refreshJobList();
    refreshHeaderCount();
    lastFlowSig = "";
    if (tab === "flow") refreshFlowControls();
  }

  const unsubs = [];
  if (turon.flow?.onState) {
    unsubs.push(turon.flow.onState(st => {
      statusData.state = st || {};
      if (tab === "flow") refreshFlowControls();
    }));
  }
  if (turon.flow?.onFrameDone) {
    unsubs.push(turon.flow.onFrameDone(({ projectId, index, url }) => {
      if (projectId === project?.id && url) applyResult(index, url);
    }));
  }
  if (turon.flow?.onImage) {
    unsubs.push(turon.flow.onImage(({ url }) => {
      const target = list[targetPos] || list[0];
      if (!target || !url) return;
      applyResult(target.index, url);
      toast(`${target.label} ga rasm qo'yildi`);
    }));
  }
  if (turon.flow?.onImageUrl) {
    unsubs.push(turon.flow.onImageUrl(async ({ url }) => {
      const target = list[targetPos] || list[0];
      if (!target || !url) return;
      try {
        const saved = await turon.media.fromUrl(project.id, url);
        applyResult(target.index, saved.url);
        toast(`${target.label} ga rasm qo'yildi`);
      } catch (er) {
        toast(errorText(er), true);
      }
    }));
  }

  if (desktop) {
    if (project?.id) turon.flow.target?.(project.id).catch(() => {});
    statusData = await turon.flow.status().catch(() => statusData);
    if (splitWeb) {
      if (!flowMode) flowMode = statusData.chromeBrowser ? "chrome" : "embedded";
      if (statusData.mode !== flowMode) {
        await turon.flow.setMode?.(flowMode).catch(() => {});
        statusData = await turon.flow.status().catch(() => statusData);
      }
    }
  }

  card.className = "modal-card ig-modal-card fc-dialog-card";
  card.innerHTML = `
    <div class="fc-dlg-head ig-head">
      <div class="ig-head-title">
        <h3 class="fc-dlg-title">${esc(title)}</h3>
        <span class="pill" id="igCountPill">${doneCount()}/${list.length} tayyor</span>
        ${subtitle ? `<span class="faint ig-sub">${esc(subtitle)}</span>` : ""}
      </div>
      <div class="ig-tabs" id="igTabs">
        <button type="button" class="ig-tab${tab === "flow" ? " on" : ""}" data-igtab="flow">${icon("globe")} Google Flow</button>
        <button type="button" class="ig-tab${tab === "manual" ? " on" : ""}" data-igtab="manual">${icon("copy")} Prompt & Fayl</button>
      </div>
      <button type="button" class="icon-btn" id="igClose" title="Yopish">${icon("x")}</button>
    </div>

    <div class="ig-body">
      <div class="ig-pane${tab === "flow" ? " on" : ""}" id="igPaneFlow">
        ${splitWeb ? `
          <div class="ig-flow-split">
            <div class="ig-flow-left" id="igFlowLeft"></div>
            <div class="ig-flow-right ig-web-hidden" id="igFlowRight">
              <div class="ig-web-bar">
                <div class="seg sm" id="igWebSite">
                  <button type="button" data-wsite="flow" class="on">Flow</button>
                  <button type="button" data-wsite="pinterest">Pinterest</button>
                </div>
                <button type="button" class="btn xs ghost" id="igWebBack" title="Orqaga">${icon("chevL")}</button>
                <button type="button" class="btn xs ghost" id="igWebReload" title="Yangilash">${icon("refresh")}</button>
                <div class="ig-web-target" id="igWebTarget"></div>
                <button type="button" class="btn xs" id="igCopyTarget" title="Tanlangan kadr promptini nusxalash">${icon("copy")} Prompt</button>
                <button type="button" class="btn xs ghost" id="igHideWeb" title="Yig'ish">${icon("x")}</button>
              </div>
              <div class="ig-web-box" id="igWebBox"></div>
            </div>
          </div>
        ` : desktop ? `<div class="ig-flow-left ig-flow-mob" id="igFlowLeft"></div>` : `<div id="igFlowMobile"></div>`}
      </div>

      <div class="ig-pane${tab === "api" ? " on" : ""}" id="igPaneApi"></div>
      <div class="ig-pane${tab === "manual" ? " on" : ""}" id="igPaneManual"></div>
    </div>
  `;

  m.hidden = false;
  m.onclick = null;
  paintIcons(card);

  function syncWebVisibility() {
    if (!splitWeb) return;
    const vis = tab === "flow" && (showWeb || flowMode === "embedded" && webSite === "pinterest");
    card.classList.toggle("with-web", vis);
    const right = $("#igFlowRight");
    if (right) right.classList.toggle("ig-web-hidden", !vis);
  }

  function refreshHeaderCount() {
    const p = $("#igCountPill");
    if (p) p.textContent = `${doneCount()}/${list.length} tayyor`;
  }

  function refreshWebTarget() {
    const box = $("#igWebTarget");
    if (!box) return;
    const t = list[targetPos] || list[0];
    box.innerHTML = t ? `<b>${esc(t.label)}:</b> <span>${esc(t.prompt || "prompt yo'q")}</span>` : "";
  }

  function siteSrc(k) {
    const s = WEB_SITES[k] || WEB_SITES.flow;
    const cur = list[targetPos] || list[0];
    return typeof s.url === "function" ? s.url(cur?.query || cur?.label || "") : s.url;
  }

  function mountWebview(siteKey = webSite, forceReplace = false) {
    if (!splitWeb || tab !== "flow") return;
    const shouldMount = (flowMode === "embedded") || (showWeb && siteKey === "pinterest");
    if (!shouldMount) return;
    const box = $("#igWebBox");
    if (!box) return;
    if (webMounted && !forceReplace) return;
    box.innerHTML = "";
    const s = WEB_SITES[siteKey] || WEB_SITES.flow;
    const wv = document.createElement("webview");
    wv.id = "igFlowWeb";
    wv.setAttribute("partition", s.part);
    wv.setAttribute("src", siteSrc(siteKey));
    wv.setAttribute("allowpopups", "");
    wv.className = "ig-webview";
    box.appendChild(wv);
    webMounted = true;
    refreshWebTarget();
  }

  function refreshJobList() {
    const wrap = $("#igJobsList");
    if (!wrap) return;
    wrap.innerHTML = list.map((x, k) => `
      <button type="button" class="ig-job${k === targetPos ? " on" : ""}${x.hasImage ? " done" : ""}" data-igjob="${k}">
        <span class="ig-job-idx">${x.hasImage ? "✓" : k + 1}</span>
        <span class="ig-job-txt"><b>${esc(x.label)}</b><small>${esc(x.prompt || "prompt yo'q")}</small></span>
        ${x.image ? `<img class="ig-job-th" src="${esc(x.image)}" alt="">` : ""}
      </button>
    `).join("");
    refreshWebTarget();
  }

  function stepRow(n, label, ok, val) {
    return `<div class="fc-step-row"><div class="fc-step-badge ${ok ? "ok" : ""}">${ok ? "✓" : n}</div><div class="fc-step-label">${esc(label)}</div><div class="fc-step-val ${ok ? "ok" : "hint"}">${esc(val)}</div></div>`;
  }

  function refreshFlowControls(force = false) {
    if (!desktop) {
      const mob = $("#igFlowMobile");
      if (!mob) return;
      mob.innerHTML = `
        <div class="box stack">
          <b>Telefonda Google Flow orqali bepul rasm yaratish</b>
          <p class="muted" style="margin:0">Promptlarni nusxalab <b>flow.google.com</b> da yarating va galereyadan yuklang, keyin shu yerga yuklang:</p>
          <div class="row wrap">
            <button type="button" class="btn" id="igMobCopy">${icon("copy")} Barcha promptlarni nusxalash (${list.length})</button>
            <button type="button" class="btn gold" id="igMobOpen">${icon("ext")} flow.google.com ni ochish</button>
            <button type="button" class="btn" id="igMobImp">${icon("image")} Yuklangan rasmlarni qo'yish</button>
          </div>
          <div class="ig-jobs" id="igJobsList"></div>
        </div>`;
      paintIcons(mob);
      refreshJobList();
      return;
    }

    const left = $("#igFlowLeft");
    if (!left) return;
    const page = statusData.page || {};
    const state = statusData.state || {};
    const chromeAvail = !splitWeb || !!statusData.chromeBrowser;
    const isChrome = splitWeb && flowMode === "chrome";
    const isRunning = !!state.running;
    const isOpen = !!(page && !page.error && !page.notConnected && (page.host || page.url));
    const isSigned = !!(isOpen && page.signedIn && !/accounts\.google\.com/i.test(page.url || ""));
    const isRecap = !!(page && (page.newFlow ? page.realCaptured : (page.realCaptured || page.recaptcha)));
    const failedCount = Object.keys(state.failed || {}).length;
    if (isSigned) signingIn = false;
    else if (statusData.signingIn === false && signingIn && isOpen) signingIn = false;

    const batch = selectedJobs();
    const total = isRunning && state.total ? state.total : batch.length;
    const rawDone = isRunning ? state.done : batch.filter(x => x.hasImage).length;
    const done = total > 0 ? Math.min(total, rawDone || 0) : (rawDone || 0);
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    const sig = JSON.stringify([flowMode, showWeb, webSite, chromeAvail, isOpen, isSigned, isRecap, page.email, page.url, isRunning, done, total, failedCount, state.message, state.avgGenMs, selectedModel, selectedParallel, onlyEmpty, signingIn, batch.length]);
    if (!force && sig === lastFlowSig) return;
    lastFlowSig = sig;
    const prevScroll = $("#igJobsList")?.scrollTop || 0;

    const browserLabel = statusData.chromeBrowser?.name || "Chrome / Edge";
    const needSignIn = !isSigned && !signingIn;
    const switchHint = !isChrome && chromeAvail && /sekinlashtirdi|shubhali/i.test(state.message || "");

    left.innerHTML = `
      ${splitWeb ? `
        <div class="seg full sm" id="igModeSeg">
          <button type="button" data-fmode="chrome" class="${isChrome ? "on" : ""}" ${chromeAvail ? "" : "disabled"}>${esc(browserLabel)} (Tavsiya)</button>
          <button type="button" data-fmode="embedded" class="${!isChrome ? "on" : ""}">Dastur ichida</button>
        </div>
      ` : ""}

      <div class="fc-steps-card ig-steps">
        ${isChrome
          ? stepRow(1, "Brauzer", chromeAvail, chromeAvail ? browserLabel : "Chrome / Edge o'rnating")
            + stepRow(2, "Flow oynasi", isOpen, isOpen ? "Ulangan" : "«Flow oynasini ochish»ni bosing")
            + stepRow(3, "Google hisobi", isSigned, isSigned ? (page.email || "Kirilgan") : "«Google hisobiga kirish» — bir marta")
          : stepRow(1, "Flow sahifasi", isOpen, isOpen ? "Ulangan" : "Yuklanmoqda…")
            + stepRow(2, "Google hisobi", isSigned, isSigned ? (page.email || "Kirilgan") : "«Google hisobiga kirish» — bir marta")
        }
        ${stepRow("!", "Flow himoyasi", isRecap, isRecap ? "Tayyor" : "«Boshlash»da o'zi tayyorlanadi")}
      </div>

      ${signingIn ? `
        <div class="fc-signin-callout">
          <b>Ochilgan oynada Google hisobingizga kiring</b>
          <span>Kirib bo'lgach oyna o'zi yopiladi yoki «Kirdim — davom etish»ni bosing. Bu faqat bir marta kerak.</span>
        </div>
      ` : needSignIn ? `
        <div class="fc-signin-callout">
          <b>${isChrome ? "Flow'ga Google hisobingiz bilan kiring" : "Bir marta Google hisobiga kiring"}</b>
          <span>${isChrome
            ? "Oddiy Chrome oynasi ochiladi — Google bemalol ruxsat beradi va keyingi safar hisob esda turadi."
            : "Agar kirishda muammo bo'lsa, tepada «Chrome / Edge» rejimini tanlang — u oddiy brauzerda bir zumda kiradi."}</span>
        </div>
      ` : ""}

      <div class="fc-speed-card ig-speed">
        ${!singleMode ? `
          <div class="seg full sm" id="igScopeSeg" style="margin-bottom:8px">
            <button type="button" data-sc="empty" class="${onlyEmpty ? "on" : ""}">Bo'shlari (${list.filter(x => !x.hasImage).length})</button>
            <button type="button" data-sc="all" class="${!onlyEmpty ? "on" : ""}">Hammasi (${list.length})</button>
          </div>
        ` : ""}
        <div class="fc-speed-head">
          <span class="fc-speed-title">Bir vaqtda</span>
          <div class="fc-model-inline" id="igFPar">
            <button type="button" data-fp="1" class="fc-pill-sm ${selectedParallel === 1 ? "on" : ""}">1x</button>
            <button type="button" data-fp="2" class="fc-pill-sm ${selectedParallel === 2 ? "on" : ""}">2x</button>
            <button type="button" data-fp="3" class="fc-pill-sm ${selectedParallel === 3 ? "on" : ""}">3x</button>
          </div>
        </div>
        <div class="fc-speed-head" style="margin-top:8px">
          <span class="fc-speed-title">Model</span>
          <div class="fc-model-inline" id="igFModel">
            <button type="button" data-fm="Nano Banana 2" class="fc-pill-sm ${selectedModel === "Nano Banana 2" ? "on" : ""}">2</button>
            <button type="button" data-fm="Nano Banana Pro" class="fc-pill-sm ${selectedModel === "Nano Banana Pro" ? "on" : ""}">Pro</button>
            <button type="button" data-fm="Nano Banana Lite" class="fc-pill-sm ${selectedModel === "Nano Banana Lite" ? "on" : ""}">Lite</button>
          </div>
        </div>
      </div>

      <div class="fc-prog-wrap" style="margin:2px 0">
        <div class="fc-prog-head">
          <span class="fc-prog-count">${done} / ${total} rasm</span>
          <span class="fc-prog-speed">${state.avgGenMs > 0 ? `~${(state.avgGenMs / 1000).toFixed(1)} s/rasm` : ""}</span>
        </div>
        <div class="fc-prog-track"><div class="fc-prog-fill" style="width:${pct}%"></div></div>
        ${state.message ? `<div class="${state.warn ? "fc-signin-callout" : "faint"}" style="margin-top:6px;font-size:12px${state.warn ? ";padding:8px 10px" : ""}">${esc(state.message)}</div>` : ""}
        ${switchHint ? `<button type="button" class="btn xs highlight" data-fmode="chrome" style="margin-top:6px;width:100%;justify-content:center">Chrome / Edge rejimiga o'tish (kamroq cheklov)</button>` : ""}
      </div>

      <div class="ig-act-row">
        ${signingIn
          ? `<button type="button" class="fc-btn gold" id="igFSignDone">${icon("check")} Kirdim — davom etish</button>`
          : needSignIn
            ? `<button type="button" class="fc-btn gold" id="igFSign">Google hisobiga kirish</button>`
            : isRunning
              ? `<button type="button" class="fc-btn danger" id="igFStop">${icon("x")} To'xtatish</button>`
              : `<button type="button" class="fc-btn gold" id="igFStart" ${batch.length ? "" : "disabled"}>${icon("sparkle")} Boshlash · ${batch.length} ta</button>`}
        ${!isRunning && !signingIn && failedCount > 0 ? `<button type="button" class="fc-btn danger" id="igFRetry">Qayta (${failedCount})</button>` : ""}
        ${!signingIn ? (splitWeb
          ? `<button type="button" class="fc-btn ghost" id="${isChrome ? "igFChrome" : "igToggleWeb"}">${isChrome ? (isOpen ? "Oynani ko'rsatish" : "Flow oynasini ochish") : (showWeb ? "Flow oynasini yig'ish" : "Flow oynasini ko'rsatish")}</button>`
          : `<button type="button" class="fc-btn ghost" id="igFShowWin">Flow oynasini ochish</button>`) : ""}
      </div>

      <div class="ig-jobs" id="igJobsList"></div>
    `;
    paintIcons(left);
    refreshJobList();
    syncWebVisibility();
    const jl = $("#igJobsList");
    if (jl && prevScroll) jl.scrollTop = prevScroll;
  }

  function renderApiPane() {
    const pane = $("#igPaneApi");
    if (!pane) return;
    const batch = selectedJobs();
    const p = apiProg || { done: 0, total: batch.length, ok: 0, fail: 0, lastErr: "", stopText: "" };
    const pct = p.total > 0 ? Math.round((p.done / p.total) * 100) : 0;

    pane.innerHTML = `
      <div class="ig-api-wrap">
        <div class="box stack">
          <div class="row wrap" style="justify-content:space-between">
            <div>
              <b>${esc(mdl.provider === "openai" ? "OpenAI" : "Google Gemini")} · ${esc(mdl.model)}</b>
              <p class="faint" style="margin:2px 0 0">Sozlamalardagi API kalit va rasm modeli bilan bevosita dastur ichida yaratiladi.</p>
            </div>
            ${!singleMode ? `
              <div class="seg sm" id="igApiScope">
                <button type="button" data-sc="empty" class="${onlyEmpty ? "on" : ""}">Bo'shlari (${list.filter(x => !x.hasImage).length})</button>
                <button type="button" data-sc="all" class="${!onlyEmpty ? "on" : ""}">Hammasi (${list.length})</button>
              </div>
            ` : ""}
          </div>
          <div class="progress"><i style="width:${pct}%"></i></div>
          <div class="row wrap" style="justify-content:space-between">
            <span class="muted">${apiBusy ? (p.stopText || `${p.done}/${p.total} tayyor${p.fail ? ` · ${p.fail} xato` : ""}`) : `${batch.length} ta rasm tayyorlanadi (${ratio})`}</span>
            ${apiBusy
              ? `<button type="button" class="btn danger sm" id="igApiStop">${icon("x")} To'xtatish</button>`
              : `<button type="button" class="btn gold" id="igApiGo" ${batch.length ? "" : "disabled"}>${icon("sparkle")} Chizishni boshlash (${batch.length})</button>`}
          </div>
          ${p.lastErr ? `<div class="err-msg">${esc(p.lastErr)}</div>` : ""}
        </div>
        <div class="ig-jobs ig-jobs-grid" id="igApiJobs">
          ${list.map((x, k) => `
            <div class="ig-job${x.hasImage ? " done" : ""}">
              <span class="ig-job-idx">${x.hasImage ? "✓" : k + 1}</span>
              <span class="ig-job-txt"><b>${esc(x.label)}</b><small>${esc(x.prompt || "prompt yo'q")}</small></span>
              ${x.image ? `<img class="ig-job-th" src="${esc(x.image)}" alt="">` : ""}
            </div>
          `).join("")}
        </div>
      </div>
    `;
    paintIcons(pane);
  }

  function renderManualPane() {
    const pane = $("#igPaneManual");
    if (!pane) return;
    pane.innerHTML = `
      <div class="ig-api-wrap">
        <div class="box row wrap" style="justify-content:space-between">
          <div>
            <b>Promptlar va tayyor fayllar</b>
            <p class="faint" style="margin:2px 0 0">Promptlarni nusxalang yoki tayyor rasmlarni birdaniga yuklang.</p>
          </div>
          <div class="row wrap">
            <button type="button" class="btn sm" id="igManCopy">${icon("copy")} Barcha promptlarni nusxalash</button>
            <button type="button" class="btn gold sm" id="igManImp">${icon("image")} Fayldan yuklash (1.png, 2.png…)</button>
          </div>
        </div>
        <div class="ig-man-list">
          ${list.map((x, k) => `
            <div class="ig-man-row">
              <span class="qnum">${k + 1}</span>
              ${x.image ? `<img class="ig-job-th" src="${esc(x.image)}" alt="">` : ""}
              <div class="grow">
                <b>${esc(x.label)}</b>
                <p class="faint" style="margin:2px 0 0;font-size:12px">${esc(x.prompt || "prompt yo'q")}</p>
              </div>
              <button type="button" class="btn xs" data-mcopy="${k}">${icon("copy")}</button>
              <button type="button" class="btn xs" data-mpaste="${k}" title="Buferdan qo'yish">${icon("paste")}</button>
              <button type="button" class="btn xs" data-mfile="${k}" title="Fayldan qo'yish">${icon("upload")}</button>
            </div>
          `).join("")}
        </div>
      </div>
    `;
    paintIcons(pane);
  }

  function switchTab(nextTab) {
    tab = nextTab;
    $$("#igTabs [data-igtab]").forEach(b => b.classList.toggle("on", b.dataset.igtab === tab));
    $("#igPaneFlow")?.classList.toggle("on", tab === "flow");
    $("#igPaneApi")?.classList.toggle("on", tab === "api");
    $("#igPaneManual")?.classList.toggle("on", tab === "manual");
    syncWebVisibility();
    if (tab === "flow") {
      mountWebview(webSite, false);
      refreshFlowControls(true);
    } else if (tab === "api") {
      renderApiPane();
    } else {
      renderManualPane();
    }
  }

  async function importFilesBatch() {
    try {
      const files = await turon.media.import(project.id, "image", !singleMode);
      if (!files.length) return;
      if (singleMode) {
        applyResult(list[0].index, files[0].url);
        toast("Rasm qo'yildi");
      } else {
        const byNum = files.every(f => f.n >= 1 && f.n <= list.length);
        let k = Math.max(0, list.findIndex(x => !x.hasImage));
        files.forEach(f => {
          const pos = byNum ? f.n - 1 : k++;
          if (list[pos]) applyResult(list[pos].index, f.url);
        });
        toast(`${files.length} ta rasm qo'yildi`);
      }
      if (tab === "manual") renderManualPane();
      if (tab === "api") renderApiPane();
    } catch (er) {
      toast(errorText(er), true);
    }
  }

  let resolveClose = null;
  const donePromise = new Promise(res => { resolveClose = res; });
  const onEsc = ev => { if (ev.key === "Escape") closeStudio(); };
  document.addEventListener("keydown", onEsc);

  function closeStudio() {
    if (closed) return;
    closed = true;
    document.removeEventListener("keydown", onEsc);
    try { apiCtrl?.abort(); } catch {}
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    unsubs.forEach(fn => { try { fn?.(); } catch {} });
    turon.flow?.release?.().catch(() => {});
    const wv = $("#igFlowWeb");
    if (wv) { try { wv.remove(); } catch {} }
    m.hidden = true;
    m.onclick = null;
    card.className = "modal-card";
    card.innerHTML = "";
    try { onDone?.({ done: doneCount(), total: list.length }); } catch {}
    resolveClose?.({ done: doneCount(), total: list.length });
  }

  card.onclick = async e => {
    const tg = e.target;
    if (tg.closest("#igClose")) return closeStudio();

    const tb = tg.closest("[data-igtab]");
    if (tb) return switchTab(tb.dataset.igtab);

    const ws = tg.closest("[data-wsite]");
    if (ws) {
      webSite = ws.dataset.wsite;
      showWeb = true;
      $$("#igWebSite [data-wsite]").forEach(b => b.classList.toggle("on", b === ws));
      syncWebVisibility();
      mountWebview(webSite, true);
      return;
    }

    const jb = tg.closest("[data-igjob]");
    if (jb) {
      targetPos = +jb.dataset.igjob;
      refreshJobList();
      const selItem = list[targetPos];
      if (selItem?.prompt) copyText(selItem.prompt);
      if (webSite === "pinterest") {
        const w = $("#igFlowWeb");
        try { w?.loadURL(siteSrc("pinterest")); } catch {}
      }
      return;
    }

    const sc = tg.closest("[data-sc]");
    if (sc) {
      onlyEmpty = sc.dataset.sc === "empty";
      if (tab === "flow") refreshFlowControls(true);
      if (tab === "api") renderApiPane();
      return;
    }

    const md = tg.closest("[data-fmode]");
    if (md) {
      flowMode = md.dataset.fmode;
      localStorage.setItem("turon_flow_mode", flowMode);
      await turon.flow.setMode?.(flowMode).catch(() => {});
      if (flowMode === "embedded") mountWebview(webSite, false);
      statusData = await turon.flow.status().catch(() => statusData);
      syncWebVisibility();
      refreshFlowControls(true);
      return;
    }

    if (tg.closest("#igToggleWeb")) {
      showWeb = !showWeb;
      syncWebVisibility();
      if (showWeb) mountWebview(webSite, false);
      refreshFlowControls(true);
      return;
    }
    if (tg.closest("#igHideWeb")) {
      showWeb = false;
      syncWebVisibility();
      refreshFlowControls(true);
      return;
    }

    const fm = tg.closest("[data-fm]");
    if (fm) {
      selectedModel = fm.dataset.fm;
      localStorage.setItem("turon_flow_model", selectedModel);
      refreshFlowControls(true);
      return;
    }
    const fp = tg.closest("[data-fp]");
    if (fp) {
      selectedParallel = parseInt(fp.dataset.fp, 10);
      localStorage.setItem("turon_flow_parallel", String(selectedParallel));
      refreshFlowControls(true);
      return;
    }

    if (tg.closest("#igWebBack")) { try { const w = $("#igFlowWeb"); if (w?.canGoBack()) w.goBack(); } catch {} return; }
    if (tg.closest("#igWebReload")) { try { $("#igFlowWeb")?.reload(); } catch {} return; }
    if (tg.closest("#igCopyTarget")) {
      const t = list[targetPos] || list[0];
      if (t) copyText(t.prompt || t.label);
      return;
    }

    if (tg.closest("#igFShowWin")) {
      try {
        await turon.flow.openWindow?.();
        statusData = await turon.flow.status();
        refreshFlowControls(true);
      } catch (er) { toast(errorText(er), true); }
      return;
    }
    if (tg.closest("#igFSign")) {
      try {
        await turon.flow.signIn();
        signingIn = true;
        refreshFlowControls(true);
        toast("Google hisobingizga kiring");
      } catch (er) { toast(errorText(er), true); }
      return;
    }
    if (tg.closest("#igFSignDone")) {
      try {
        await turon.flow.signInDone();
        statusData = await turon.flow.status();
        signingIn = false;
        refreshFlowControls(true);
        toast(statusData.page?.signedIn ? "Google hisobiga ulandi" : "Hali hisobga kirmagansiz", !statusData.page?.signedIn);
      } catch (er) { toast(errorText(er), true); }
      return;
    }
    if (tg.closest("#igFChrome")) {
      try {
        await turon.flow.openWindow();
        statusData = await turon.flow.status();
        refreshFlowControls(true);
      } catch (er) { toast(errorText(er), true); }
      return;
    }
    if (tg.closest("#igFStop")) {
      await turon.flow.stop();
      toast("Jarayon to'xtatildi");
      statusData = await turon.flow.status().catch(() => statusData);
      refreshFlowControls(true);
      return;
    }
    if (tg.closest("#igFStart")) {
      const batch = selectedJobs();
      if (!batch.length) return;
      if (flowMode === "embedded" && webSite !== "flow") {
        webSite = "flow";
        $$("#igWebSite [data-wsite]").forEach(b => b.classList.toggle("on", b.dataset.wsite === "flow"));
        syncWebVisibility();
        mountWebview("flow", true);
        await new Promise(r => setTimeout(r, 800));
      }
      try {
        const res = await turon.flow.start({
          projectId: project.id,
          projectName: project.name || "Turon Gold",
          frames: batch.map(j => ({
            index: j.index,
            id: j.name,
            prompt: j.prompt || j.label,
            hasImage: false,
            aspect: j.ratio,
            ...(j.pn != null ? { pn: j.pn, field: j.field || "image" } : {})
          })),
          modelLabel: selectedModel,
          parallel: selectedParallel,
          delayMode: selectedParallel >= 3 ? "fast" : "balanced",
          ratio: batch[0]?.ratio || ratio,
          mode: flowMode,
          patchMedia: !noPatch && !singleMode
        });
        if (res?.error) toast(res.error, true);
        statusData = await turon.flow.status().catch(() => statusData);
        refreshFlowControls(true);
      } catch (er) { toast(errorText(er), true); }
      return;
    }
    if (tg.closest("#igFRetry")) {
      const batch = selectedJobs();
      try {
        await turon.flow.retry({
          frames: batch.map(j => ({
            index: j.index,
            id: j.name,
            prompt: j.prompt || j.label,
            hasImage: j.hasImage,
            aspect: j.ratio,
            ...(j.pn != null ? { pn: j.pn, field: j.field || "image" } : {})
          })),
          ratio: batch[0]?.ratio || ratio,
          modelLabel: selectedModel
        });
        statusData = await turon.flow.status().catch(() => statusData);
        refreshFlowControls(true);
      } catch (er) { toast(errorText(er), true); }
      return;
    }

    if (tg.closest("#igMobCopy") || tg.closest("#igManCopy")) {
      copyText(list.map((x, k) => `${k + 1}. ${x.prompt || x.label}`).join("\n\n"));
      return;
    }
    if (tg.closest("#igMobOpen")) {
      turon.shell.open("https://flow.google.com/");
      return;
    }
    if (tg.closest("#igMobImp") || tg.closest("#igManImp")) {
      return importFilesBatch();
    }

    if (tg.closest("#igApiStop")) {
      apiCtrl?.abort();
      return;
    }
    if (tg.closest("#igApiGo") && !apiBusy) {
      const batch = selectedJobs();
      if (!batch.length) return;
      apiBusy = true;
      apiCtrl = new AbortController();
      apiProg = { done: 0, total: batch.length, ok: 0, fail: 0, lastErr: "", stopText: "" };
      renderApiPane();
      const sNow = await getSet();
      const r = await runImageApiQueue({
        projectId: project.id,
        settings: sNow,
        jobs: batch.map(j => ({ n: j.index, prompt: j.prompt || j.label, ratio: j.ratio, name: j.name })),
        signal: apiCtrl.signal,
        onEach: (idx, url) => {
          applyResult(idx, url);
          renderApiPane();
        },
        onProgress: p => {
          apiProg = p;
          renderApiPane();
        }
      });
      apiBusy = false;
      apiCtrl = null;
      renderApiPane();
      toast(r.summary || (r.fail ? `${r.ok} ta tayyor, ${r.fail} ta xato: ${r.lastErr}` : `${r.ok} ta rasm tayyor`), !!(r.fail || r.notStarted));
      return;
    }

    const mc = tg.closest("[data-mcopy]");
    if (mc) {
      const x = list[+mc.dataset.mcopy];
      if (x) copyText(x.prompt || x.label);
      return;
    }
    const mp = tg.closest("[data-mpaste]");
    if (mp) {
      const x = list[+mp.dataset.mpaste];
      if (!x) return;
      try {
        for (const it of await navigator.clipboard.read()) {
          const ty = it.types.find(tp => tp.startsWith("image/"));
          if (ty) {
            const saved = await turon.media.save(project.id, `${x.name}.png`, await (await it.getType(ty)).arrayBuffer());
            applyResult(x.index, saved.url);
            renderManualPane();
            toast("Buferdan qo'yildi");
            return;
          }
        }
        const txt = (await navigator.clipboard.readText()).trim();
        if (/^https?:/.test(txt)) {
          const saved = await turon.media.fromUrl(project.id, txt);
          applyResult(x.index, saved.url);
          renderManualPane();
          toast("Havoladan qo'yildi");
          return;
        }
        toast("Buferda rasm yo'q", true);
      } catch (er) { toast(errorText(er), true); }
      return;
    }
    const mf = tg.closest("[data-mfile]");
    if (mf) {
      const x = list[+mf.dataset.mfile];
      if (!x) return;
      try {
        const [f] = await turon.media.import(project.id, "image", false);
        if (f) {
          applyResult(x.index, f.url);
          renderManualPane();
          toast("Rasm qo'yildi");
        }
      } catch (er) { toast(errorText(er), true); }
    }
  };

  switchTab(tab);

  if (desktop) {
    pollTimer = setInterval(async () => {
      if (closed || m.hidden) return closeStudio();
      if (tab !== "flow" || webSite !== "flow") return;
      try {
        const st = await turon.flow.status();
        if (st) {
          const wasSigningIn = signingIn;
          statusData = st;
          if (st.page?.signedIn || (wasSigningIn && st.signingIn === false)) {
            signingIn = false;
          }
          refreshFlowControls();
        }
      } catch {}
    }, 1200);
  }

  return donePromise;
}
