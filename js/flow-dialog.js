// flow-dialog.js — Google Flow rasmlar yaratish dialogi va yuqori panel (FlowRunLine).
// FlowCraft 1.8.0 ning asl ishlash prinsipi va Turon Gold vizual uslubida.

import { $, $$, esc, icon, toast, errorText, copyText, paintIcons } from "./ui.js";

let activeUnsubState = null;
let activeUnsubFrame = null;
let currentProject = null;
let onFrameUpdateCallback = null;
let onStateUpdateCallback = null;
let onDialogFrameDone = null;
let isSigningInMode = false;
let pollTimer = null;

export function initFlowListeners() {
  if (activeUnsubState) return;

  activeUnsubState = turon.flow?.onState?.(state => {
    updateRunLineUI(state);
    updateDialogProgressUI(state);
    onStateUpdateCallback?.(state);
  });

  activeUnsubFrame = turon.flow?.onFrameDone?.(({ projectId, index, url }) => {
    if (currentProject && currentProject.id === projectId && onFrameUpdateCallback) {
      onFrameUpdateCallback(index, url);
      onDialogFrameDone?.(index, url);
    }
  });
}

// ---------------- FlowRunLine (Kadrlar sahifasi tepasidagi banner) ----------------
export function renderFlowRunLine(container, { project, onOpen }) {
  currentProject = project;
  let line = container.querySelector(".flow-run-line");
  if (!line) {
    line = document.createElement("div");
    line.className = "flow-run-line";
    line.style.display = "none";
    container.prepend(line);
  }

  line.onclick = e => {
    const tg = e.target;
    if (tg.closest("[data-flow-stop]")) {
      turon.flow.stop();
      return;
    }
    if (tg.closest("[data-flow-details]")) {
      if (onOpen) onOpen();
      return;
    }
    if (tg.closest("[data-flow-dismiss]")) {
      line.style.display = "none";
      return;
    }
  };

  turon.flow.status().then(({ state }) => {
    if (state && (state.running || (state.projectId === project.id && state.madeThisRun > 0))) {
      updateRunLineUI(state);
    }
  }).catch(() => {});
}

function updateRunLineUI(st) {
  const line = document.querySelector(".flow-run-line");
  if (!line) return;

  if (!st || (!st.running && (!st.projectId || st.madeThisRun === 0))) {
    line.style.display = "none";
    return;
  }

  line.style.display = "flex";
  const pct = st.total > 0 ? Math.round((st.done / st.total) * 100) : 0;
  const parallelTxt = st.parallel ? `bir vaqtda ${st.parallel} ta` : "";
  const statusTxt = st.running
    ? `Yaratilmoqda… ${parallelTxt}`
    : (st.message || "Barcha rasmlar tayyor!");

  line.innerHTML = `
    <div class="frl-left">
      <span class="frl-badge ${st.running ? "running" : "done"}">
        ${st.running ? '<span class="spin"></span>' : icon("check")} Flow
      </span>
      <div class="frl-info">
        <b>Flow: ${st.done}/${st.total} · ${esc(statusTxt)}</b>
      </div>
    </div>
    <div class="frl-mid">
      <div class="progress sm"><i style="width:${pct}%"></i></div>
    </div>
    <div class="frl-right">
      ${st.running ? `<button class="btn sm danger ghost" data-flow-stop>${icon("x")} To'xtatish</button>` : ""}
      <button class="btn sm ghost" data-flow-details>Ochish</button>
      ${!st.running ? `<button class="icon-btn sm" data-flow-dismiss>${icon("x")}</button>` : ""}
    </div>
  `;
  paintIcons(line);
}

function updateDialogProgressUI(st) {
  const bar = document.querySelector("#fDlgFill");
  if (bar && st.total > 0) {
    const pct = Math.round((st.done / st.total) * 100);
    bar.style.width = pct + "%";
  }
  const countEl = document.querySelector("#fDlgCount");
  if (countEl && st.total > 0) {
    countEl.innerText = `${st.done} / ${st.total} rasm`;
  }
  const msgEl = document.querySelector("#fDlgMsg");
  if (msgEl && st.message) {
    msgEl.innerText = st.message;
  }
}

// ---------------- FlowDialog (Modal) ----------------
export async function openFlowDialog({ project, allLines, save, onUpdateFrame, onDone, aspect, noPatch = false, title = null }) {
  const ASPECT = aspect || project.aspect || project.settings?.ratio || "16:9";
  const isDesktop = !!window.turon?.isDesktop;
  currentProject = project;
  onFrameUpdateCallback = onUpdateFrame;
  initFlowListeners();

  const m = $("#modal");
  const card = $("#modalCard");
  card.className = "modal-card flow-modal-card fc-dialog-card";

  if (isDesktop) {
    await turon.flow?.setMode?.("chrome").catch(() => {});
  }

  let statusData = { page: {}, state: {}, browser: null };

  try {
    statusData = await turon.flow.status();
  } catch (e) {
    statusData = { page: { error: e.message }, state: {}, browser: null };
  }

  let selectedModel = localStorage.getItem("turon_flow_model") || "Nano Banana 2";
  const defaultParallel = "1";
  let selectedParallel = parseInt(localStorage.getItem("turon_flow_parallel") || defaultParallel, 10);
  if (![1, 2, 3].includes(selectedParallel)) selectedParallel = 1;
  let selectedDelay = localStorage.getItem("turon_flow_delay") || "safe";

  let L = allLines(project);   // har yangilanishda qayta o'qiladi (rasm tushgan kadrlar qayta yaratilmasin)
  let totalFrames = L.length;
  let withPrompt = L.filter(x => x.ln.prompt).length;
  let withImage = L.filter(x => x.ln.image).length;
  let needPrompt = totalFrames - withPrompt;

  function framesMarkup() {
    L = allLines(project);
    const st = statusData.state || {};
    const workingSet = new Set(Array.isArray(st.working) ? st.working : []);
    const failedMap = st.failed || {};
    return L.map((x, pos) => {
      const idx = typeof x.idx === "number" ? x.idx : pos;
      const img = x.ln.image && x.ln.image !== "done" ? x.ln.image : null;
      const done = !!x.ln.image;
      const isWork = workingSet.has(idx);
      const err = failedMap[idx];
      const promptTxt = String(x.ln.prompt || x.ln.text || "").trim();
      const cls = done ? "done" : (isWork ? "work" : (err ? "err" : ""));
      const stTxt = done ? "✓ Tayyor" : (isWork ? "Yaratilmoqda…" : (err ? `Xato: ${err}` : "Kutilmoqda"));
      return `
        <div class="fc-frame-item ${cls}" data-fidx="${idx}">
          <div class="fc-frame-th">
            ${img ? `<img src="${esc(img)}" alt="${pos + 1}-kadr" loading="lazy">` : (done ? "✓" : (isWork ? `<span class="spin-sm"></span>` : `#${pos + 1}`))}
          </div>
          <div class="fc-frame-info">
            <div class="fc-frame-top">
              <span>${pos + 1}-kadr</span>
              <span class="fc-frame-st">${esc(stTxt)}</span>
            </div>
            <div class="fc-frame-prompt" title="${esc(promptTxt)}">${esc(promptTxt || "Prompt yoʻq")}</div>
          </div>
          <div class="fc-frame-actions">
            <button type="button" class="fc-mini-btn" data-fcopy="${pos}" title="Promptni nusxalash">${icon("copy")} Nusxa</button>
            <button type="button" class="fc-mini-btn" data-fup="${pos}" title="Fayldan rasm yuklash">${icon("upload")}</button>
          </div>
        </div>
      `;
    }).join("");
  }

  function refreshFramesUI() {
    const listEl = $("#fDlgFrames");
    if (!listEl) return;
    const prevScroll = listEl.scrollTop;
    listEl.innerHTML = framesMarkup();
    paintIcons(listEl);
    if (prevScroll) listEl.scrollTop = prevScroll;
    const headCount = $("#fDlgFramesCount");
    if (headCount) {
      withImage = L.filter(x => x.ln.image).length;
      headCount.textContent = `${withImage}/${L.length}`;
    }
  }

  function renderDialog() {
    const page = statusData.page || {};
    const state = statusData.state || {};
    const browser = statusData.browser || { name: isDesktop ? "Google Chrome" : "Flow brauzeri" };

    const noAutoFlow = !!statusData.unavailable && !isDesktop;
    const isRunning = !noAutoFlow && !!state.running;
    const isWindowOpen = !!(page && !page.error && !page.notConnected && (page.host || page.url || state.mode === "embedded"));
    const isSigned = !!(page && !page.notConnected && page.signedIn);
    const isProjectReady = !!(page && (page.project || (state && state.projectId)));
    const isRecapReady = !!(page && (page.realCaptured || page.recaptcha));
    const failedMap = state.failed || {};
    const failedCount = Object.keys(failedMap).length;

    if (isSigned) {
      isSigningInMode = false;
    }

    L = allLines(project);
    totalFrames = L.length;
    withPrompt = L.filter(x => x.ln.prompt).length;
    withImage = L.filter(x => x.ln.image).length;
    needPrompt = totalFrames - withPrompt;
    const todoCount = totalFrames - withImage;
    const pct = totalFrames > 0 ? Math.round((withImage / totalFrames) * 100) : 0;
    const speed = state.avgGenMs > 0 ? ` · ~${(state.avgGenMs / 1000).toFixed(1)} s/rasm` : "";

    card.innerHTML = `
      <div class="fc-dlg-head">
        <div>
          <h3 class="fc-dlg-title">${esc(title || "Dastur ichida yaratish · Flow orqali")}</h3>
        </div>
        <button class="icon-btn" id="fDlgClose">${icon("x")}</button>
      </div>

      <p class="fc-dlg-desc">
        ${noAutoFlow
          ? `iPhone'da Google Flow Safari brauzerida ochiladi. Pastdan promptlarni nusxalab <b>flow.google.com</b> da rasm yarating va har bir kadrga yuklang.`
          : isDesktop
            ? `Flow kompyuterdagi ${esc(browser.name || "Google Chrome")} brauzerida alohida FlowCraft oynasida ochiladi. Bir marta Google hisobingiz bilan kiring — keyin rasmlar o'zi yaratilib, har biri o'z kadriga tushadi. Oyna orqada qolsa ham ishlayveradi.`
            : `Flow dastur ichidagi brauzerda ishlaydi. Bir marta Google hisobingiz bilan kiring — keyin rasmlar o'zi yaratilib, har biri o'z kadriga tushadi.`}
      </p>

      ${noAutoFlow ? "" : `<!-- 5 Bosqichli Holat Jadvali (FlowCraft Asl Ko'rinishi) -->
      <div class="fc-steps-card">
        <div class="fc-step-row" id="stRowBrowser">
          <div class="fc-step-badge ok">✓</div>
          <div class="fc-step-label">Brauzer</div>
          <div class="fc-step-val">${esc(browser.name || "Google Chrome")}</div>
        </div>

        <div class="fc-step-row" id="stRowFlow">
          <div class="fc-step-badge ${isWindowOpen ? "ok" : ""}" id="stBadgeFlow">
            ${isWindowOpen ? "✓" : "2"}
          </div>
          <div class="fc-step-label">Flow oynasi</div>
          <div class="fc-step-val ${isWindowOpen ? "ok" : "hint"}" id="stValFlow">
            ${isWindowOpen ? (page.url ? esc(page.url) : "Ochiq") : "«Flow oynasini ochish»ni bosing"}
          </div>
        </div>

        <div class="fc-step-row" id="stRowGoogle">
          <div class="fc-step-badge ${isSigned ? "ok" : ""}" id="stBadgeGoogle">
            ${isSigned ? "✓" : "3"}
          </div>
          <div class="fc-step-label">Google hisobi</div>
          <div class="fc-step-val ${isSigned ? "ok" : "hint"}" id="stValGoogle">
            ${isSigned ? esc(page.email ? page.email : "Kirilgan") : "«Google hisobiga kirish» — bir marta"}
          </div>
        </div>

        <div class="fc-step-row" id="stRowProject">
          <div class="fc-step-badge ${isProjectReady ? "ok" : ""}" id="stBadgeProject">
            ${isProjectReady ? "✓" : "4"}
          </div>
          <div class="fc-step-label">Flow loyihasi</div>
          <div class="fc-step-val ${isProjectReady ? "ok" : "hint"}" id="stValProject">
            ${isProjectReady ? "Ochiq" : "«Boshlash» o'zi ochadi"}
          </div>
        </div>

        <div class="fc-step-row" id="stRowRecap">
          <div class="fc-step-badge ${isRecapReady ? "ok" : ""}" id="stBadgeRecap">
            ${isRecapReady ? "✓" : "!"}
          </div>
          <div class="fc-step-label">Flow himoyasi (reCAPTCHA)</div>
          <div class="fc-step-val ${isRecapReady ? "ok" : "hint"}" id="stValRecap">
            ${isRecapReady ? "Tayyor" : "«Boshlash» sahifani bir marta yangilaydi"}
          </div>
        </div>
      </div>`}

      ${isSigningInMode ? `
        <div class="fc-signin-callout">
          <p style="margin:0;">
            Ochilgan brauzer oynasida Google hisobingizga kiring. Bu oddiy brauzer oynasi — Google bu yerda kirishga ruxsat beradi. Kirib bo'lgach oynani yoping yoki <b>«Kirdim — davom etish»</b>ni bosing. Bu faqat bir marta kerak: keyingi safar hisob esda turadi.
          </p>
        </div>
      ` : ""}

      <!-- Progress bar -->
      <div class="fc-prog-wrap">
        <div class="fc-prog-head">
          <span class="fc-prog-count" id="fDlgCount">${withImage} / ${totalFrames} rasm</span>
          <span class="fc-prog-speed" id="fDlgSpeed">${speed}</span>
        </div>
        <div class="fc-prog-track">
          <div class="fc-prog-fill" id="fDlgFill" style="width:${pct}%"></div>
        </div>
      </div>

      ${noAutoFlow ? "" : isRunning ? `
        <div class="fc-running-box" style="margin-bottom:14px;padding:12px 14px;background:rgba(255,212,118,0.08);border:1px solid rgba(255,212,118,0.2);border-radius:12px;">
          <div style="font-size:14px;font-weight:700;color:#ffd476;display:flex;align-items:center;gap:8px;">
            <span class="spin-sm"></span> Yaratilmoqda… bir vaqtda ${selectedParallel} ta
          </div>
          <div style="font-size:12.5px;color:rgba(255,255,255,0.7);margin-top:4px;">
            Model: ${esc(selectedModel)} · bir vaqtda ${selectedParallel}
          </div>
          <div id="fDlgMsg" style="font-size:12.5px;color:#ffd476;margin-top:6px;">${esc(state.message || "")}</div>
        </div>
      ` : `
        <div class="fc-speed-card">
          <div class="fc-speed-head">
            <span class="fc-speed-title">Generatsiya tezligi</span>
            <div class="fc-model-inline" id="fModelSeg">
              <span style="font-size:11.5px;color:rgba(255,255,255,0.6);margin-right:2px;">Model:</span>
              <button data-m="Nano Banana 2" class="fc-pill-sm ${selectedModel === "Nano Banana 2" ? "on" : ""}">2</button>
              <button data-m="Nano Banana Pro" class="fc-pill-sm ${selectedModel === "Nano Banana Pro" ? "on" : ""}">Pro</button>
              <button data-m="Nano Banana Lite" class="fc-pill-sm ${selectedModel === "Nano Banana Lite" ? "on" : ""}">Lite</button>
            </div>
          </div>

          <!-- 1. Bir vaqtda nechta rasm qilinsin -->
          <div class="fc-speed-sec">
            <label class="fc-speed-label">Bir vaqtda nechta rasm qilinsin (Parallel):</label>
            <div class="fc-speed-grid" id="fParallelChips">
              <div class="fc-speed-row-2">
                <button type="button" data-p="1" class="fc-chip-btn ${selectedParallel === 1 ? "on" : ""}">1 tadan (Tavsiya)</button>
                <button type="button" data-p="2" class="fc-chip-btn ${selectedParallel === 2 ? "on" : ""}">2 ta bir vaqtda</button>
              </div>
              <button type="button" data-p="3" class="fc-chip-btn full-w ${selectedParallel === 3 ? "on" : ""}">3 ta bir vaqtda</button>
            </div>
          </div>

          <!-- 2. Kadrlar orasidagi tanaffus -->
          <div class="fc-speed-sec" style="margin-top:10px;">
            <label class="fc-speed-label">Kadrlar orasidagi tanaffus (Kutish):</label>
            <div class="fc-speed-row-3" id="fDelayChips">
              <button type="button" data-d="fast" class="fc-chip-btn ${selectedDelay === "fast" ? "on" : ""}">1.5s (Tezkor)</button>
              <button type="button" data-d="balanced" class="fc-chip-btn ${selectedDelay === "balanced" ? "on" : ""}">3.5s (O'rtacha)</button>
              <button type="button" data-d="safe" class="fc-chip-btn ${selectedDelay === "safe" ? "on" : ""}">8s (Sekin)</button>
            </div>
          </div>
        </div>
      `}

      ${needPrompt > 0 ? `
        <div class="flow-warn-text" style="margin-top:8px;font-size:12px;color:#ffa726;">
          ${needPrompt} ta kadrda rasm prompti yoʻq — ular uchun diktor matni ishlatiladi. Yaxshisi avval «Promptlarni yozish».
        </div>
      ` : ""}

      ${!isRunning && state.message && (state.warn || failedCount > 0) ? `
        <div class="err-msg" style="margin-top:8px;color:${state.warn ? "#ffa726" : "#ef5350"};font-size:12.5px;">
          ${esc(state.message)}
        </div>
      ` : ""}

      ${failedCount > 0 ? `
        <div class="err-msg" style="margin-top:8px;color:#ef5350;font-size:12.5px;">
          ${failedCount} ta kadrda xatolik yuz berdi. "Xatolarni qayta" tugmasini bosing yoki pastdan promptlarni nusxalab Flow saytida yarating.
        </div>
      ` : ""}

      <!-- Jonli kadrlar ko'rinishi va Promptlarni nusxalash -->
      <div class="fc-frames-sec">
        <div class="fc-frames-head">
          <div style="font-size:13px;font-weight:700;">Kadrlar va promptlar (<span id="fDlgFramesCount">${withImage}/${totalFrames}</span>)</div>
          <button type="button" class="fc-mini-btn" id="fDlgCopyAll">${icon("copy")} Barcha promptlarni nusxalash (${totalFrames})</button>
        </div>
        <div class="fc-frames-list" id="fDlgFrames">
          ${framesMarkup()}
        </div>
      </div>

      <!-- Asosiy amallar paneli (FlowCraft Asl Ko'rinishi) -->
      <div class="fc-actions-row" style="margin-top:20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <button class="fc-btn ghost" id="fDlgCloseBtn">Yopish</button>

        <div class="fc-actions-right" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          ${noAutoFlow ? `
            <button class="fc-btn gold" id="fOpenFlowSite">${icon("ext")} Google Flow saytini ochish</button>
          ` : isSigningInMode ? `
            <button class="fc-btn gold" id="fSignInDone">
              ${icon("check")} Kirdim — davom etish
            </button>
          ` : isRunning ? `
            <button class="fc-btn" id="fOpenWindow">Flow oynasini koʻrsatish</button>
            <button class="fc-btn danger" id="fDlgStop">
              ${icon("x")} Toʻxtatish
            </button>
          ` : `
            ${!isSigned ? `
              <button class="fc-btn" id="fSignIn">Google hisobiga kirish</button>
            ` : ""}
            <button class="fc-btn ${!isWindowOpen ? "highlight" : ""}" id="fOpenWindow">
              ${isWindowOpen ? "Flow oynasini koʻrsatish" : "Flow oynasini ochish"}
            </button>
            ${failedCount > 0 ? `
              <button class="fc-btn danger" id="fDlgRetry">
                Xatolarni qayta (${failedCount})
              </button>
            ` : ""}
            <button class="fc-btn gold" id="fDlgStart">
              ${withImage > 0 && withImage < totalFrames ? `Davom ettirish · ${todoCount} rasm` : `Boshlash · ${totalFrames} rasm`}
            </button>
          `}
        </div>
      </div>
    `;

    paintIcons(card);
    attachEvents();
  }

  // Jonli indikatorlarni silliq yangilash (flicker bo'lmasligi uchun)
  function updateLiveIndicators() {
    const page = statusData.page || {};
    const state = statusData.state || {};
    const isWindowOpen = !!(page && !page.error && !page.notConnected && (page.host || page.url));
    const isSigned = !!(page && !page.notConnected && page.signedIn);
    const isProjectReady = !!(page && (page.project || (state && state.projectId)));
    const isRecapReady = !!(page && (page.realCaptured || page.recaptcha));

    const badgeFlow = $("#stBadgeFlow");
    const valFlow = $("#stValFlow");
    if (badgeFlow && valFlow) {
      badgeFlow.className = `fc-step-badge ${isWindowOpen ? "ok" : ""}`;
      badgeFlow.innerText = isWindowOpen ? "✓" : "2";
      valFlow.className = `fc-step-val ${isWindowOpen ? "ok" : "hint"}`;
      valFlow.innerText = isWindowOpen ? (page.url ? page.url : "Ochiq") : "«Flow oynasini ochish»ni bosing";
    }

    const badgeGoogle = $("#stBadgeGoogle");
    const valGoogle = $("#stValGoogle");
    if (badgeGoogle && valGoogle) {
      badgeGoogle.className = `fc-step-badge ${isSigned ? "ok" : ""}`;
      badgeGoogle.innerText = isSigned ? "✓" : "3";
      valGoogle.className = `fc-step-val ${isSigned ? "ok" : "hint"}`;
      valGoogle.innerText = isSigned ? (page.email ? page.email : "Kirilgan") : "«Google hisobiga kirish» — bir marta";
    }

    const badgeProj = $("#stBadgeProject");
    const valProj = $("#stValProject");
    if (badgeProj && valProj) {
      badgeProj.className = `fc-step-badge ${isProjectReady ? "ok" : ""}`;
      badgeProj.innerText = isProjectReady ? "✓" : "4";
      valProj.className = `fc-step-val ${isProjectReady ? "ok" : "hint"}`;
      valProj.innerText = isProjectReady ? "Ochiq" : "«Boshlash» o'zi ochadi";
    }

    const badgeRecap = $("#stBadgeRecap");
    const valRecap = $("#stValRecap");
    if (badgeRecap && valRecap) {
      badgeRecap.className = `fc-step-badge ${isRecapReady ? "ok" : ""}`;
      badgeRecap.innerText = isRecapReady ? "✓" : "!";
      valRecap.className = `fc-step-val ${isRecapReady ? "ok" : "hint"}`;
      valRecap.innerText = isRecapReady ? "Tayyor" : "«Boshlash» sahifani bir marta yangilaydi";
    }

    const openWinBtn = $("#fOpenWindow");
    if (openWinBtn && !state.running) {
      openWinBtn.innerText = isWindowOpen ? "Flow oynasini koʻrsatish" : "Flow oynasini ochish";
      openWinBtn.classList.toggle("highlight", !isWindowOpen);
    }

    const startBtn = $("#fDlgStart");
    if (startBtn && !state.running) {
      L = allLines(project);
      withImage = L.filter(x => x.ln.image).length;
      const todoCount = totalFrames - withImage;
      startBtn.innerHTML = withImage > 0 && withImage < totalFrames
        ? `Davom ettirish · ${todoCount} rasm`
        : `Boshlash · ${totalFrames} rasm`;
    }
  }

  function attachEvents() {
    $("#fDlgClose").onclick = () => { closeDialog(); };
    const closeBtn = $("#fDlgCloseBtn");
    if (closeBtn) closeBtn.onclick = () => { closeDialog(); };

    const openSiteBtn = $("#fOpenFlowSite");
    if (openSiteBtn) openSiteBtn.onclick = () => { turon.shell?.open?.("https://flow.google.com/"); };

    // 1. Google hisobiga kirish
    const signInBtn = $("#fSignIn");
    if (signInBtn) signInBtn.onclick = async () => {
      signInBtn.disabled = true;
      signInBtn.innerText = "Brauzer ochilmoqda…";
      try {
        await turon.flow.signIn();
        isSigningInMode = true;
        renderDialog();
        toast("Brauzer ochildi. Google hisobingizga kiring.");
      } catch (er) {
        toast(errorText(er), true);
      }
      signInBtn.disabled = false;
    };

    const signInDoneBtn = $("#fSignInDone");
    if (signInDoneBtn) signInDoneBtn.onclick = async () => {
      signInDoneBtn.disabled = true;
      signInDoneBtn.innerText = "Tekshirilmoqda…";
      try {
        await turon.flow.signInDone();
        statusData = await turon.flow.status();
        isSigningInMode = false;
        renderDialog();
        if (statusData.page?.signedIn) {
          toast("✓ Google hisobiga ulandi!");
        } else {
          toast("Hali hisobga kirmagansiz. Brauzerda kirib qayta bosing.", true);
        }
      } catch (er) {
        toast(errorText(er), true);
        try {
          statusData = await turon.flow.status();
          if (statusData.page?.signedIn) {
            isSigningInMode = false;
            renderDialog();
            return;
          }
        } catch {}
      } finally {
        if (signInDoneBtn && !signInDoneBtn.isConnected) return;
        if (signInDoneBtn) {
          signInDoneBtn.disabled = false;
          signInDoneBtn.innerHTML = `${icon("check")} Kirdim — davom etish`;
        }
      }
    };

    // 2. Flow oynasini ochish
    const openWinBtn = $("#fOpenWindow");
    if (openWinBtn) openWinBtn.onclick = async () => {
      openWinBtn.disabled = true;
      openWinBtn.innerText = "Ochilmoqda…";
      try {
        await turon.flow.openWindow();
        statusData = await turon.flow.status();
        renderDialog();
        toast("Google Chrome va Flow oynasi ochildi!");
      } catch (er) {
        toast(errorText(er), true);
      }
      openWinBtn.disabled = false;
    };

    // 3. Nastroykalar: Model & Parallel
    const mSeg = $("#fModelSeg");
    if (mSeg) {
      mSeg.onclick = e => {
        const btn = e.target.closest("button[data-m]");
        if (!btn) return;
        selectedModel = btn.dataset.m;
        localStorage.setItem("turon_flow_model", selectedModel);
        mSeg.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === btn));
      };
    }

    const pChips = $("#fParallelChips");
    if (pChips) {
      pChips.onclick = e => {
        const btn = e.target.closest("button[data-p]");
        if (!btn) return;
        selectedParallel = parseInt(btn.dataset.p, 10);
        localStorage.setItem("turon_flow_parallel", String(selectedParallel));
        pChips.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === btn));
      };
    }

    const dChips = $("#fDelayChips");
    if (dChips) {
      dChips.onclick = e => {
        const btn = e.target.closest("button[data-d]");
        if (!btn) return;
        selectedDelay = btn.dataset.d;
        localStorage.setItem("turon_flow_delay", selectedDelay);
        dChips.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === btn));
      };
    }

    const copyAllBtn = $("#fDlgCopyAll");
    if (copyAllBtn) {
      copyAllBtn.onclick = () => {
        L = allLines(project);
        const text = L.map((x, k) => `${k + 1}. ${String(x.ln.prompt || x.ln.text || "").trim()}`).join("\n\n");
        copyText(text);
      };
    }

    const framesBox = $("#fDlgFrames");
    if (framesBox) {
      framesBox.onclick = async e => {
        const cp = e.target.closest("[data-fcopy]");
        if (cp) {
          L = allLines(project);
          const item = L[+cp.dataset.fcopy];
          if (item) copyText(String(item.ln.prompt || item.ln.text || "").trim());
          return;
        }
        const up = e.target.closest("[data-fup]");
        if (up) {
          L = allLines(project);
          const item = L[+up.dataset.fup];
          if (!item || !turon.media?.import) return;
          try {
            const [f] = await turon.media.import(project.id, "image", false);
            if (!f) return;
            const frameIdx = typeof item.idx === "number" ? item.idx : +up.dataset.fup;
            onFrameUpdateCallback?.(frameIdx, f.url);
            save?.();
            L = allLines(project);
            withImage = L.filter(x => x.ln.image).length;
            updateDialogProgressUI({ done: withImage, total: L.length });
            refreshFramesUI();
            updateLiveIndicators();
            toast(`${+up.dataset.fup + 1}-kadrga rasm yuklandi`);
          } catch (er) {
            toast(errorText(er), true);
          }
        }
      };
    }

    // 4. Boshlash / Davom ettirish (FlowCraft 1.8.0 Asosiy generatsiya)
    const startBtn = $("#fDlgStart");
    if (startBtn) {
      startBtn.onclick = async () => {
        startBtn.disabled = true;
        startBtn.innerHTML = `<span class="spin-sm"></span> Boshlanmoqda…`;

        L = allLines(project);
        const frames = L.map((x, pos) => ({
          index: typeof x.idx === "number" ? x.idx : pos,
          id: x.ln.id,
          name: x.ln.name || undefined,
          prompt: x.ln.prompt || x.ln.text || "",
          hasImage: !!x.ln.image,
          image: x.ln.image || null,
          aspect: x.ln.ratio || ASPECT, ...(x.target ? { pn: x.target.n, field: x.target.field } : {})
        }));

        try {
          if (isDesktop) await turon.flow?.setMode?.("chrome").catch(() => {});
          const res = await turon.flow.start({
            projectId: project.id,
            projectName: project.name || project.topic || "Turon Story",
            frames,
            modelLabel: selectedModel,
            parallel: selectedParallel,
            delayMode: selectedDelay,
            ratio: ASPECT,
            patchMedia: !noPatch,
            ...(isDesktop ? { mode: "chrome" } : {})
          });

          if (res && res.running) {
            toast("Google Flow yaratish jarayoni boshlandi!");
            statusData = await turon.flow.status();
            renderDialog();
          } else if (res && res.error) {
            toast(res.error, true);
            statusData = { ...statusData, state: res };
            renderDialog();
          } else {
            renderDialog();
          }
        } catch (er) {
          toast(errorText(er), true);
          renderDialog();
        }
      };
    }

    // 5. To'xtatish
    const stopBtn = $("#fDlgStop");
    if (stopBtn) {
      stopBtn.onclick = async () => {
        stopBtn.disabled = true;
        await turon.flow.stop();
        toast("Jarayon to'xtatildi");
        statusData = await turon.flow.status();
        renderDialog();
      };
    }

    // 6. Xatolarni qayta urinish
    const retryBtn = $("#fDlgRetry");
    if (retryBtn) {
      retryBtn.onclick = async () => {
        retryBtn.disabled = true;
        L = allLines(project);
        const frames = L.map((x, pos) => ({
          index: typeof x.idx === "number" ? x.idx : pos,
          id: x.ln.id,
          name: x.ln.name || undefined,
          prompt: x.ln.prompt || x.ln.text || "",
          hasImage: !!x.ln.image,
          image: x.ln.image || null,
          aspect: x.ln.ratio || ASPECT, ...(x.target ? { pn: x.target.n, field: x.target.field } : {})
        }));
        await turon.flow.retry({ frames, ratio: ASPECT, modelLabel: selectedModel, delayMode: selectedDelay });
        toast("Xatolik bo'lgan kadrlarga qayta so'rov yuborildi");
      };
    }
  }

  let doneResolve = null;
  const donePromise = new Promise(r => { doneResolve = r; });

  const onKey = e => { if (e.key === "Escape" && !m.hidden) closeDialog(); };
  const onBackdrop = e => { if (e.target === m && !m.hidden) closeDialog(); };
  document.addEventListener("keydown", onKey);
  m.addEventListener("click", onBackdrop);

  function closeDialog() {
    m.hidden = true;
    card.className = "modal-card";
    onStateUpdateCallback = null;
    onDialogFrameDone = null;
    document.removeEventListener("keydown", onKey);
    m.removeEventListener("click", onBackdrop);
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    try { onDone?.(); } catch {}
    doneResolve?.();
  }

  onDialogFrameDone = () => {
    if (m.hidden) return;
    refreshFramesUI();
    updateLiveIndicators();
  };

  onStateUpdateCallback = st => {
    const wasRunning = !!statusData.state?.running;
    statusData = { ...statusData, state: st };
    if (wasRunning && !st?.running && !m.hidden) {
      renderDialog();
    } else if (!m.hidden) {
      refreshFramesUI();
    }
  };

  // Dastlabki chizish
  renderDialog();
  m.hidden = false;

  // Doimiy jonli kuzatish taymeri (kirish paytida login oynasiga xalaqit bermaslik uchun pauza qilinadi)
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = setInterval(async () => {
    if (m.hidden) {
      clearInterval(pollTimer);
      pollTimer = null;
      return;
    }
    if ((isSigningInMode && !isDesktop) || statusData.unavailable) return;
    try {
      const st = await turon.flow.status().catch(() => null);
      if (st) {
        const wasSigned = !!statusData.page?.signedIn;
        const wasRunning = !!statusData.state?.running;
        statusData = st;
        if ((!wasSigned && st.page?.signedIn && isSigningInMode) || (wasRunning !== !!st.state?.running)) {
          isSigningInMode = false;
          renderDialog();
        } else {
          updateLiveIndicators();
        }
      }
    } catch {}
  }, 1500);

  return donePromise;
}

// ---------------- Boshqa yo'nalishlar uchun (Quiz, Monster, Kartochkalar…) ----------------
// slots() → [{ label, prompt, done, n, field }] — n: loyihadagi element tartibi (questions/items), field: rasm maydoni (image, image2, real…).
// onPick(i, url) — rasm tayyor bo'lganda (oyna ochiq bo'lsa) shu yo'nalishning o'z funksiyasi bilan qo'yiladi; oyna yopiq bo'lsa ham
// dastur rasmni loyiha fayliga to'g'ri maydonga yozadi (main.js: flow targets).
export function openFlowFor({ project, slots, onPick, save, aspect }) {
  const lines = () => slots().map((s, i) => ({ idx: i, ln: { id: "slot-" + i, prompt: s.prompt || s.label || "", text: s.label || "", image: s.image || (s.done ? "done" : null) }, target: { n: s.n ?? i, field: s.field || "image" } }));
  return openFlowDialog({ project, allLines: lines, save, aspect, onUpdateFrame: (i, url) => onPick(i, url) });
}
