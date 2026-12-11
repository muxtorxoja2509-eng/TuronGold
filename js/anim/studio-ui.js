import { confirmBox, copyText, errorText, esc, fmt, icon, modal, paintIcons, toast, uid } from "../ui.js";
import { langName } from "../data.js";
import { dropAnim, renderAnim, testAnim } from "./runner.js";
import { isHtmlAnim, extractHtmlParts } from "./html-scene.js";
import { describe, styleOf } from "./styles.js";
import { studioDemos } from "./studio-demos.js";
import { parseStudioPlan, studioCameras, studioCode, studioLooks, studioPrompt, studioTypes, studioVisual } from "./studio-plan.js";

const typeName = type => studioTypes.find(([value]) => value === type)?.[1] || "Maxsus sahna";
const choices = (items, selected) => items.map(([value, label]) => `<option value="${esc(value)}"${value === selected ? " selected" : ""}>${esc(label)}</option>`).join("");
const providerLinks = {
  ChatGPT: "https://chatgpt.com/", Claude: "https://claude.ai/", Gemini: "https://gemini.google.com/app",
  Grok: "https://grok.com/", DeepSeek: "https://chat.deepseek.com/"
};

export function htmlPrompt(P, lang, styleLabel, timedShots = []) {
  const portrait = P.settings?.ratio === "9:16";
  const W = portrait ? 1080 : 1920, H = portrait ? 1920 : 1080;
  const ratio = portrait ? "9:16 vertical (1080×1920)" : "16:9 widescreen (1920×1080)";
  const hasTimeline = Array.isArray(timedShots) && timedShots.length > 0;
  const totalFromShots = hasTimeline ? timedShots.reduce((sum, s) => Math.max(sum, s.end ?? (s.start || 0) + (s.d || 0)), 0) : 0;
  const mins = Math.max(.17, +P.settings?.minutes || 1);
  const secs = Math.max(3, Math.round((totalFromShots || mins * 60) * 10) / 10);
  const spec = styleOf(P);
  const styleDesc = typeof spec === "object" ? describe(spec) : `Style: ${styleLabel || P.animStyle || "Custom rich 2D animated illustration"}`;
  const timelineBlock = hasTimeline
    ? `\n\nNARRATION SCRIPT & EXACT AUDIO TIMESTAMPS (MATCH EVERY SCENE TO THESE EXACT SECONDS — COVER EVERY SINGLE TIMESTAMP FROM 0.00s TO ${secs}s):\n${timedShots.map(s => `${s.n}. [${(s.start ?? 0).toFixed(2)}s – ${(s.end ?? ((s.start ?? 0) + s.d)).toFixed(2)}s] "${s.text}"`).join("\n")}`
    : "";
  return `You are an elite 2D animated film director & HTML5 Canvas artist. Create ONE complete, self-contained HTML5 file (\`<!DOCTYPE html>...\`) tailored 100% specifically to THIS story/topic, style, and narration timeline. Make it look like a richly illustrated, atmospheric, hand-crafted YouTube animated story/explainer — every video on a different topic MUST look completely unique in setting, art direction, costumes/props, lighting, and movement!

TOPIC: ${P.settings?.subject || P.name || "2D Story Animation"}
TOTAL DURATION: ${secs} seconds
COORDINATE SYSTEM: ${W}×${H} (${ratio})
LANGUAGE FOR BRIEF LABELS: ${lang || "Uzbek (Latin)"}
SELECTED STYLE MOOD: ${styleLabel || ""}
${styleDesc}${timelineBlock}

STRICT ANTI-SLOP & CINEMATIC QUALITY RULES (MUST FOLLOW ALL):
1. Self-Contained HTML5: Inline \`<style>\` + inline \`<script>\` ONLY. NO external CDNs, NO \`fetch()\`, NO external images/fonts. Render cleanly on \`<canvas id="cv" width="${W}" height="${H}">\`.
2. Deterministic Engine for 30fps Scrubbing & MP4 Export (ZERO flicker):
   - Expose \`window.TURON_DURATION = ${secs};\` and \`window.renderFrame = function(t, dur, ctx, W, H) { ... };\`
   - Also include a standalone \`requestAnimationFrame\` auto-loop for direct browser preview.
   - NEVER call \`Math.random()\` inside \`renderFrame\` or any per-frame draw function! Pre-seed deterministic arrays once at startup using a small PRNG, and drive motion smoothly with \`t\`, \`Math.sin\`, \`Math.cos\`, and eased scene progress \`p\`.
   - Start \`renderFrame\` with \`ctx.save(); ctx.clearRect(0, 0, W, H);\` and finish with \`ctx.restore();\`.
3. DIVERSE CHANGING BACKGROUNDS & PARALLAX WORLDS (NO REPETITIVE CARDS/BACKDROPS):
   - NEVER reuse the same background on two consecutive scenes, and STRICTLY FORBID lazy "dark radial gradient + glowing center orb + stacked translucent glass list cards"!
   - Build a clean scene array \`SCENES = [{ s, e, cam, trans, draw(ctx, W, H, p, t) }, ...]\` covering EVERY narration timestamp above (do NOT skip or abbreviate later timestamps).
   - Every scene depicts the exact place, mood & action of its spoken line using **3-layer parallax depth**:
     * Far backdrop: painted sky/night stars/moon/sunbeams/city horizon/mountains/library shelves/cosmic vista shifting gently with camera pan.
     * Midground architecture/setting: mud-brick or modern interiors, arched doorways, rugs, windows with light cones, forest/tall grass, desert dunes, courtyard walls, lab/desk props, streets, skies, water — varied specifically for THIS topic!
     * Foreground silhouettes + living atmosphere: swaying reeds/curtains, drifting dust motes, glowing embers, rain/snow/leaves, flickering oil-lamp/neon/candlelight glow (\`0.85 + 0.15 * Math.sin(t * 11)\`), rim highlights & grounded cast shadows.
4. EXPRESSIVE CONTINUOUS CHARACTER, CREATURE & CAMERA MOTION:
   - Characters, animals, and key story objects MUST be richly layered Canvas shapes/Bezier curves with shading, rim light, and grounded shadows (never stick figures or frozen icons), and MUST move naturally every frame:
     * Living motion: subtle chest breathing (\`Math.sin(t * 2.4)\`), natural eye blinks every ~3.2s, shifting pupils, articulated gesturing arms/hands, leaning/turning head, walking cycles, flowing robes/hair/grass/water, sinuous wave motion for creatures/snakes/smoke/ribbons (\`Math.sin(t * 4.5 + i * 0.55)\`).
   - Choreograph varied camera framing per scene (\`pushIn\`, \`pullOut\`, \`panLeft\`, \`panRight\`, \`closeUp\`, \`tiltUp\`) and smoothly cross-dissolve or wipe across ~0.35s transitions between adjacent scenes.
5. ZERO TEXT OVERLAP, ZERO CLIPPING & SUBTITLE SAFE ZONE (CRITICAL):
   - Write a helper \`fitText(ctx, text, maxW, maxPx, weight)\` that shrinks font size cleanly so EVERY word fits inside \`maxW <= W * 0.78\` — text MUST NEVER touch edges or collide with another text element!
   - Do NOT put paragraphs or multi-bullet list cards on screen! Voiceover already speaks the full text. At most show ONE concise 2–5 word title/keyword badge per scene (and omit text altogether on pure dramatic/action shots), placed cleanly in a quiet upper band (\`y ≈ H * 0.10–0.14\`) away from characters, fading to alpha 0 before scene end.
   - Keep the bottom 18% (\`y > H * 0.82\`) completely clear of labels/cards so app subtitles sit cleanly without collision.
6. Keep drawing helpers compact & reusable so ALL timestamps fit cleanly in one complete answer with zero truncation. Return ONLY one \`\`\`html code block.`;
}

export async function applyHtmlVideo(P, rawHtml, updated, planInfo = null) {
  const parts = extractHtmlParts(rawHtml);
  const existing = projectLines(P);
  const existingTotal = planInfo?.total || (existing.length ? existing.reduce((s, l) => s + (l.clip?.dur || l.studioSecs || 3), 0) : 0);
  const secs = existing.length && existingTotal > 1 ? existingTotal : (parts.duration || Math.max(5, Math.round((+P.settings?.minutes || 1) * 60)));

  if (existing.length && !await confirmBox("HTML animatsiyani qo‘llash", "Mavjud ssenariy va ovoz yo‘li saqlanadi, ustiga yangi HTML 2D animatsiya qo‘yiladi.", "Qo‘llash")) return false;

  const token = uid();
  toast("HTML kodi tekshirilmoqda…");
  await testAnim("html-test-" + token, parts.html, secs, P.animSpec || P.animStyle);
  dropAnim("html-test-" + token);

  const w = 640, h = P.settings?.ratio === "9:16" ? 1138 : 360;
  let thumbUrl = null;
  try {
    const bmp = await renderAnim("html-th-" + token, parts.html, Math.min(secs * .35, 3), secs, w, h, P.animSpec || P.animStyle, 5000);
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    cv.getContext("2d").drawImage(bmp, 0, 0); bmp.close();
    dropAnim("html-th-" + token);
    const blob = await new Promise(r => cv.toBlob(r, "image/jpeg", .85));
    if (blob) {
      const saved = await turon.media.save(P.id, "sahna-1.jpg", await blob.arrayBuffer());
      thumbUrl = saved.url;
    }
  } catch {}

  if (existing.length) {
    for (const sc of (P.scenes || [])) {
      for (const ln of (sc.lines || [])) {
        ln.anim = parts.html;
        ln.animHtml = true;
        ln.animGlobal = true;
        ln.animOk = true;
        ln.useImage = false;
        if (thumbUrl && !ln.image) ln.image = thumbUrl;
        delete ln.animDraft; delete ln.animDraftErr; delete ln.animErr;
      }
    }
  } else {
    const line = {
      id: uid(),
      text: parts.title || P.settings?.subject || P.name || "HTML 2D animatsiya",
      prompt: parts.title || P.settings?.subject || "",
      studioSecs: secs,
      useImage: false,
      anim: parts.html,
      animHtml: true,
      animGlobal: true,
      animOk: true,
      animSfx: [],
      ...(thumbUrl ? { image: thumbUrl } : {})
    };
    P.scenes = [{ title: parts.title || "", lines: [line] }];
    if (P.look && (!P.voice?.single?.url)) P.look.subs = false;
  }
  if (!P.settings.subject && parts.title) P.settings.subject = parts.title;
  P.settings.minutes = Math.max(.1, Math.round((secs / 60) * 100) / 100);
  if (parts.title && (!P.name || /^AI Animatsiya|Tushuntirish|Agar|Tarix|Ilm-fan/i.test(P.name))) P.name = parts.title.slice(0, 60);
  updated?.();
  toast("HTML 2D animatsiya ovoz va ssenariyga ulandi!");
  return true;
}

export async function openHtmlImportModal(P, style, updated, timedShots = [], planInfo = null) {
  let rawCode = null;
  const prompt = htmlPrompt(P, langName(P.settings.lang), style, timedShots);
  const buttons = Object.entries(providerLinks).map(([label, url]) => `<button class="btn xs ghost" type="button" data-st-provider="${esc(url)}">${esc(label)}</button>`).join("");
  const picked = await modal(`<h3>HTML 2D animatsiya importi (shablonsiz)</h3>
    <p class="muted">Promptni tashqi AI'ga yuboring yoki tayyor HTML kodingizni (.html fayl / matn) shu yerga qo‘ying.</p>
    <div class="row wrap studio-import-buttons"><button class="btn sm gold" type="button" id="stCopyPrompt">${icon("copy")} Promptni nusxalash</button>${buttons}</div>
    <label class="studio-field" for="stResponse">HTML kodi (<!DOCTYPE html>... yoki &lt;canvas&gt;...)</label>
    <textarea class="input studio-response" id="stResponse" rows="9" spellcheck="false" placeholder="Tashqi AI yozgan HTML kodini shu yerga qo‘ying"></textarea>
    <div class="row wrap studio-import-buttons"><label class="btn xs ghost" for="stHtmlFile">${icon("upload")} HTML faylni tanlash</label><input type="file" id="stHtmlFile" accept=".html,.htm,.svg,.txt,text/html" hidden>
      <button type="button" class="btn xs ghost" id="stValidate">${icon("check")} Kodni tekshirish</button></div>
    <div id="stImportStatus" class="studio-import-status" role="status"></div>`,
  [{ v: "cancel", l: "Bekor qilish", cls: "ghost" }, { v: "import", l: "Videoni yaratish", cls: "gold" }], {
    mount(card) {
      const response = card.querySelector("#stResponse"), status = card.querySelector("#stImportStatus");
      card.querySelector("#stCopyPrompt").onclick = () => copyText(prompt);
      for (const button of card.querySelectorAll("[data-st-provider]")) {
        button.onclick = () => { copyText(prompt); turon.shell.open(button.dataset.stProvider); };
      }
      const checkHtml = () => {
        try {
          const p = extractHtmlParts(response.value);
          status.classList.remove("bad");
          status.textContent = `HTML tayyor${p.title ? " · " + p.title : ""}${p.duration ? " · " + p.duration + " s" : ""}`;
          return p.html;
        } catch (er) {
          status.classList.add("bad"); status.textContent = errorText(er); return null;
        }
      };
      card.querySelector("#stHtmlFile").onchange = async event => {
        const file = event.target.files[0]; if (!file) return;
        if (file.size > 2000000) { status.classList.add("bad"); status.textContent = "HTML fayli 2 MB dan katta."; return; }
        response.value = await file.text(); checkHtml();
      };
      card.querySelector("#stValidate").onclick = checkHtml;
      response.oninput = () => { status.textContent = ""; status.classList.remove("bad"); };
    },
    validate(value, card) {
      if (value !== "import") return true;
      try { rawCode = extractHtmlParts(card.querySelector("#stResponse").value).html; return true; }
      catch (er) { const s = card.querySelector("#stImportStatus"); s.classList.add("bad"); s.textContent = errorText(er); return false; }
    }
  });
  if (picked !== "import" || !rawCode) return false;
  return applyHtmlVideo(P, rawCode, updated, planInfo);
}

function projectLines(P) { return (P.scenes || []).flatMap(scene => scene.lines || []); }

function buildLines(plan, previous) {
  const same = previous.length === plan.scenes.length && previous.every((line, index) => line.text.trim() === plan.scenes[index].voiceover);
  return [{ title: "", lines: plan.scenes.map((scene, index) => {
    const existing = same ? previous[index] : null;
    const line = {
      ...existing, id: existing?.id || uid(), text: scene.voiceover, prompt: scene.visual.visual,
      studioSecs: scene.duration, studioVisual: scene.visual, useImage: false,
      anim: studioCode(scene.visual), animOk: true, animSfx: []
    };
    delete line.animDraft; delete line.animDraftErr; delete line.animErr;
    return line;
  }) }];
}

async function readPlan(P, style) {
  let result;
  const prompt = studioPrompt(P, langName(P.settings.lang), style);
  const buttons = Object.entries(providerLinks).map(([label, url]) => `<button class="btn xs ghost" type="button" data-st-provider="${esc(url)}">${esc(label)}</button>`).join("");
  const picked = await modal(`<h3>Sahna rejasini yaratish</h3>
    <p class="muted">Promptni tashqi chatga yuboring. Tayyor javobni shu yerga qo‘ying yoki JSON faylini tanlang.</p>
    <div class="row wrap studio-import-buttons"><button class="btn sm gold" type="button" id="stCopyPrompt">${icon("copy")} Promptni nusxalash</button>${buttons}</div>
    <label class="studio-field" for="stResponse">Sahna rejasi (JSON)</label>
    <textarea class="input studio-response" id="stResponse" rows="8" spellcheck="false" placeholder="AI javobini shu yerga qo‘ying"></textarea>
    <div class="row wrap studio-import-buttons"><label class="btn xs ghost" for="stJsonFile">${icon("upload")} JSON fayli</label><input type="file" id="stJsonFile" accept=".json,.txt,application/json" hidden>
      <button type="button" class="btn xs ghost" id="stValidate">${icon("check")} Tekshirish</button></div>
    <div id="stImportStatus" class="studio-import-status" role="status"></div>`,
  [{ v: "cancel", l: "Bekor qilish", cls: "ghost" }, { v: "import", l: "Rejani qo‘llash", cls: "gold" }], {
    mount(card) {
      const response = card.querySelector("#stResponse"), status = card.querySelector("#stImportStatus");
      card.querySelector("#stCopyPrompt").onclick = () => copyText(prompt);
      for (const button of card.querySelectorAll("[data-st-provider]")) {
        button.onclick = () => turon.shell.open(button.dataset.stProvider);
      }
      card.querySelector("#stJsonFile").onchange = async event => {
        const file = event.target.files[0]; if (!file) return;
        try {
          if (file.size > 600000) throw new Error("JSON fayli 600 KB dan katta.");
          response.value = await file.text(); check(card);
        } catch (error) { status.textContent = errorText(error); status.classList.add("bad"); }
      };
      card.querySelector("#stValidate").onclick = () => check(card);
      response.oninput = () => { status.textContent = ""; };
    },
    validate(value, card) { if (value !== "import") return true; result = check(card); return !!result; }
  });
  return picked === "import" ? result : null;
}

function check(card) {
  const status = card.querySelector("#stImportStatus");
  try {
    const plan = parseStudioPlan(card.querySelector("#stResponse").value);
    status.classList.remove("bad");
    status.textContent = `${plan.scenes.length} ta sahna · ${fmt(plan.duration)} · ${[...new Set(plan.scenes.map(scene => typeName(scene.visual.type)))].join(", ")}`;
    return plan;
  } catch (error) {
    status.classList.add("bad"); status.textContent = errorText(error);
    return null;
  }
}

async function verifyPlan(P, plan) {
  const representatives = new Map(plan.scenes.map(scene => [scene.visual.type, scene]));
  const token = uid();
  try {
    for (const [type, scene] of representatives) {
      const key = `studio-import-${token}-${type}`;
      try { await testAnim(key, studioCode(scene.visual), scene.duration, P.animSpec || P.animStyle); }
      finally { dropAnim(key); }
    }
  } catch (error) { toast(`Rejani ochib bo‘lmadi. ${errorText(error)}`, true); return false; }
  return true;
}

export async function openStudioPlan(P, style, updated, demoId) {
  const demo = Object.hasOwn(studioDemos, demoId) ? studioDemos[demoId] : null;
  const plan = demo ? parseStudioPlan(JSON.stringify(demo.plan)) : await readPlan(P, style);
  if (!plan) return false;
  return applyStudioPlan(P, plan, updated, demo ? demoId : null);
}

// Rejani loyihaga qo'llash (modal yoki Mavzu sahifasidagi ichki blokdan)
export async function applyStudioPlan(P, plan, updated, demoId = null) {
  const demo = demoId ? studioDemos[demoId] : null;
  const previous = projectLines(P);
  const sameScript = previous.length === plan.scenes.length && previous.every((line, index) => line.text.trim() === plan.scenes[index].voiceover);
  if (previous.length && !await confirmBox("Yangi rejani qo‘llash", sameScript
    ? "Shu matn uchun animatsion sahnalar yangilanadi. Biriktirilgan audio saqlanadi."
    : "Hozirgi ssenariy va sahnalar shu loyiha ichida yangi reja bilan almashtiriladi.", "Rejani qo‘llash")) return false;
  toast("Sahna turlari tekshirilmoqda…");
  if (!await verifyPlan(P, plan)) return false;
  P.scenes = buildLines(plan, previous);
  if (!sameScript) {
    P.voice = { ...P.voice, mode: "single" }; delete P.voice.single;
    delete P.transcript;
  }
  if (plan.title && (!previous.length || demo)) {
    P.name = plan.title; P.settings.subject = plan.title;
  }
  if (demo) P.settings.ratio = demoId === "route" ? "16:9" : "9:16";
  P.settings.minutes = plan.duration / 60;
  if (plan.opening) P.studioOpenings = [...new Set([...(P.studioOpenings || []), plan.opening])].slice(-5);
  updated();
  toast(`${plan.scenes.length} ta tahrirlanadigan sahna tayyor`);
  return true;
}

// 4-qadam (Animatsiya): 1) tayyor ssenariy + ovoz vaqti bilan prompt → 2) tashqi AI → 3) HTML kod (shablonsiz) → video
export function studioImportHTML(P, timedShots = []) {
  const has = projectLines(P).some(line => line.animHtml || line.studioVisual || line.animOk);
  const totalSec = timedShots.length ? timedShots.reduce((sum, s) => Math.max(sum, s.end ?? (s.start || 0) + (s.d || 0)), 0) : (+P.settings?.minutes || 1) * 60;
  return `<div class="studio-flow" id="stFlow">
    <div class="sf-step"><span class="sf-n">1</span><div class="sf-body"><b>HTML Promptni nusxalang${timedShots.length ? ` (${timedShots.length} ta kadr · ${fmt(totalSec)} ovoz vaqti bilan)` : ""}</b><small>Mavzu, ssenariy gaplari, aniq ovoz soniyalari, format, til va tanlangan uslub promptga o‘zi qo‘shiladi.</small>
      <div class="sf-row"><button type="button" class="btn gold" id="sfCopy">${icon("copy")} Promptni nusxalash</button></div></div></div>
    <div class="sf-step"><span class="sf-n">2</span><div class="sf-body"><b>Tashqi AI'ga yuboring</b><small>Promptni chatga qo‘ying — AI ovoz vaqtiga aniq moslangan HTML 2D animatsiya kodini beradi.</small>
      <div class="sf-row">${Object.entries(providerLinks).map(([label, url]) => `<button class="btn sm ghost" type="button" data-st-provider="${esc(url)}">${esc(label)}</button>`).join("")}</div></div></div>
    <div class="sf-step"><span class="sf-n">3</span><div class="sf-body"><b>HTML kodini import qiling (shablonsiz)</b>
      <div class="sf-row"><label class="btn gold" for="sfFile">${icon("upload")} HTML fayl (.html)</label><input type="file" id="sfFile" accept=".html,.htm,.svg,.json,.txt,text/html,application/json,text/plain" hidden><button type="button" class="btn ghost" id="sfPasteBtn">${icon("font")} HTML kodini qo'yish</button></div>
      <textarea class="input studio-response" id="sfText" rows="6" spellcheck="false" placeholder="<!DOCTYPE html>... HTML kodini shu yerga qo'ying (shablonsiz ham ishlaydi)" hidden></textarea>
      <button type="button" class="btn gold" id="sfApply" hidden>${icon("check")} HTML videoni yaratish</button>
      <div class="studio-import-status" id="sfStatus" role="status"></div>
      ${has ? `<button type="button" class="btn ghost" id="sfOpen">${icon("play")} Montajga o'tish</button>` : ""}</div></div>
  </div>`;
}

export function mountStudioImport(root, P, style, apply, timedShots = []) {
  const box = root.querySelector("#stFlow"); if (!box) return;
  const text = box.querySelector("#sfText"), status = box.querySelector("#sfStatus"), btn = box.querySelector("#sfApply");
  const say = (msg, bad) => { status.textContent = msg; status.classList.toggle("bad", !!bad); };
  let busy = false;
  const run = async raw => {
    if (busy) return; busy = true;
    try {
      const s = String(raw || "").trim();
      if (!s) throw new Error("Avval HTML kodini qo'ying yoki .html fayl tanlang.");
      if (isHtmlAnim(s)) {
        say("HTML 2D animatsiya tekshirilmoqda…");
        await apply({ kind: "html", raw: s });
      } else {
        const plan = parseStudioPlan(s);
        say(`${plan.scenes.length} ta sahna · ${fmt(plan.duration)} — tayyorlanmoqda…`);
        await apply({ kind: "json", plan });
      }
    } catch (error) { say(errorText(error), true); }
    finally { busy = false; }
  };
  box.querySelector("#sfCopy").onclick = () => copyText(htmlPrompt(P, langName(P.settings.lang), style(), timedShots));
  for (const b of box.querySelectorAll("[data-st-provider]")) b.onclick = () => {
    copyText(htmlPrompt(P, langName(P.settings.lang), style(), timedShots));
    turon.shell.open(b.dataset.stProvider);
  };
  box.querySelector("#sfFile").onchange = async e => {
    const file = e.target.files[0]; e.target.value = ""; if (!file) return;
    if (file.size > 2000000) return say("Fayl 2 MB dan katta.", true);
    run(await file.text());
  };
  box.querySelector("#sfPasteBtn").onclick = async () => {
    text.hidden = false; btn.hidden = false;
    try { const clip = await navigator.clipboard.readText(); if (clip && /[<\[{]/.test(clip) && !text.value) text.value = clip; } catch {}
    text.focus();
  };
  btn.onclick = () => run(text.value);
  box.querySelector("#sfOpen")?.addEventListener("click", () => apply(null));
}

export function studioStartButtons() {
  return `<div class="studio-start row wrap"><button type="button" class="btn gold" data-st-html="import">${icon("sparkle")} HTML kod importi (shablonsiz)</button><button type="button" class="btn ghost" data-st-entry="import">${icon("upload")} JSON reja importi</button>
</div>`;
}

export function studioEditorHTML(shots, selected, P) {
  const shot = shots[selected] || shots[0];
  if (!shot) return studioStartButtons();
  const spec = shot.ln.studioVisual ? studioVisual(shot.ln.studioVisual) : null;
  const portrait = P.settings.ratio === "9:16", items = spec?.items.map(item => `${item.label} | ${item.detail}${item.value == null ? "" : ` | ${item.value}`}`).join("\n") || "";
  const audioLocked = !!shot.ln.clip?.dur;
  return `<section class="studio-workbench" aria-label="Animatsiya studiyasi">
    <header class="studio-workbench-head"><div><h3>Animatsiya studiyasi</h3><span class="faint">${esc(P.settings.ratio)} · ${fmt(shots.reduce((sum, row) => sum + row.d, 0))}</span></div><div class="row wrap" style="gap:6px"><button class="btn sm gold" type="button" data-st-html="import">${icon("sparkle")} HTML importi</button><button class="btn sm ghost" type="button" data-st-entry="import">${icon("upload")} Reja importi</button></div></header>
    <div class="studio-workbench-grid">
      <div class="studio-monitor"><div class="studio-screen ${portrait ? "portrait" : "landscape"}"><canvas id="stCanvas" width="${portrait ? 450 : 700}" height="${portrait ? 800 : 394}" aria-label="Sahna ko‘rinishi"></canvas></div>
        <div class="studio-playback"><button class="icon-btn" type="button" id="stPlay" title="Ijro etish" aria-label="Sahnani ijro etish">${icon("play")}</button><input type="range" min="0" max="${shot.d.toFixed(3)}" step=".01" id="stSeek" value="${Math.min(.45, shot.d * .24).toFixed(2)}" aria-label="Sahna vaqti"><output id="stPreviewTime">${fmt(0)}</output></div>
        <p class="err-msg" id="stPreviewError" aria-live="polite"></p></div>
      <div class="studio-inspector">
        <nav class="studio-shot-list" aria-label="Sahnalar">${shots.map((row, i) => `<button class="studio-shot${i === selected ? " on" : ""}" type="button" data-st-shot="${i}" aria-current="${i === selected ? "true" : "false"}"><span>${String(row.n).padStart(2, "0")}</span><b>${esc(row.ln.studioVisual?.headline || row.text || `${row.n}-sahna`)}</b><small>${row.d.toFixed(1)} s</small></button>`).join("")}</nav>
        <div class="studio-edit"><h4>Sahna sozlamalari</h4>
          <div class="studio-fields"><label>Sahna turi<select class="input" id="stType">${choices(studioTypes, spec?.type || "title")}</select></label><label>Rakurs<select class="input" id="stAngle">${choices(studioCameras, spec?.angle)}</select></label>
          <label>Urg‘u rangi<select class="input" id="stLook">${choices(studioLooks, spec?.look)}</select></label><label>Davomiyligi (soniya)<input class="input" id="stLength" type="number" min=".5" max="180" step=".1" value="${shot.d.toFixed(1)}"${audioLocked ? ' disabled title="Davomiylik audiodan olinyapti"' : ""}></label></div>
          <label class="studio-field">Ekran yozuvi<input class="input" id="stHeadline" maxlength="82" value="${esc(spec?.headline || "")}"></label>
          <label class="studio-field" id="stPhaseField"${spec?.type === "signal" || spec?.type === "street" ? "" : " hidden"}>Chiroq holati<select class="input" id="stPhase">${choices([["red", "Qizil"], ["green", "Yashil"], ["change", "Qizildan yashilga"]], spec?.phase)}</select></label>
          <div id="stItemsField"${["process","route","comparison","timeline"].includes(spec?.type) ? "" : " hidden"}><label class="studio-field">Grafik elementlari <small>Har qator ‹nom | izoh | qiymat›</small><textarea class="input" id="stItems" rows="3" spellcheck="false">${esc(items)}</textarea></label><label class="studio-field" id="stUnitField"${spec?.type === "comparison" ? "" : " hidden"}>Birlik<input class="input" id="stUnit" maxlength="10" value="${esc(spec?.unit || "")}"></label></div>
          <div class="studio-inspector-bottom"><button class="btn sm gold" id="stApplyShot" type="button">${icon("check")} Sahnani qo‘llash</button><span class="faint">${esc(spec ? typeName(spec.type) : "Mavjud sahna")}</span></div>
        </div></div></div></section>`;
}

export function mountStudioEditor(root, shot, P) {
  const canvas = root.querySelector("#stCanvas"), slider = root.querySelector("#stSeek"), play = root.querySelector("#stPlay");
  if (!canvas || !shot?.ln.anim) return () => {};
  const clock = root.querySelector("#stPreviewTime"), message = root.querySelector("#stPreviewError"), ctx = canvas.getContext("2d");
  const key = `studio-monitor-${P.id}-${shot.ln.id || shot.i}`;
  let ended = false, running = false, scheduled = 0, drawing = false, requested = null, wallStart = 0;
  async function draw(t) {
    requested = t;
    if (drawing) return;
    drawing = true;
    while (!ended && requested !== null) {
      const next = requested; requested = null;
      try {
        const frame = await renderAnim(key, shot.ln.anim, Math.min(next, shot.d - .001), shot.d, canvas.width, canvas.height, P.animSpec || P.animStyle);
        if (!ended) ctx.drawImage(frame,0,0);
        frame.close();
      } catch (error) { if (!ended) { stop(); message.textContent = errorText(error); } }
    }
    drawing = false;
  }
  function show(t) { slider.value = t; clock.value = fmt(t); draw(t); }
  function stop() {
    running = false; cancelAnimationFrame(scheduled);
    play.innerHTML = icon("play"); play.title = "Ijro etish"; play.setAttribute("aria-label", "Sahnani ijro etish"); paintIcons(play);
  }
  function tick(stamp) {
    const t = Math.min(shot.d, (stamp - wallStart) / 1000); show(t);
    if (t < shot.d && running) scheduled = requestAnimationFrame(tick); else stop();
  }
  play.onclick = () => {
    if (running) return stop();
    const current = +slider.value >= shot.d - .04 ? 0 : +slider.value;
    running = true; wallStart = performance.now() - current * 1000;
    play.innerHTML = icon("pause"); play.title = "Pauza"; play.setAttribute("aria-label", "Sahnani pauza qilish"); paintIcons(play);
    scheduled = requestAnimationFrame(tick);
  };
  slider.oninput = () => { stop(); show(+slider.value); };
  show(+slider.value);
  return () => { ended = true; stop(); dropAnim(key); };
}

export function updateStudioFields(root, type) {
  root.querySelector("#stPhaseField").hidden = !["street", "signal"].includes(type);
  root.querySelector("#stItemsField").hidden = !["process", "route", "comparison", "timeline"].includes(type);
  root.querySelector("#stUnitField").hidden = type !== "comparison";
}

export function editedStudioShot(root, shot) {
  const value = id => root.querySelector(id).value;
  const type = value("#stType"), headline = value("#stHeadline").trim() || shot.text.slice(0,70);
  const items = value("#stItems").split(/\r?\n/).map(row => {
    const [label, detail, value] = row.split("|").map(part => part.trim());
    return { label, detail, ...(value && Number.isFinite(Number(value)) ? { value: Number(value) } : {}) };
  }).filter(row => row.label);
  if (type === "comparison" && items.filter(row => typeof row.value === "number").length < 2) throw new Error("Taqqoslash uchun kamida ikkita sonli qator yozing.");
  if (["route","process"].includes(type) && items.length < 2) throw new Error("Ushbu sahna uchun kamida ikkita element yozing.");
  if (type === "timeline" && !items.length) throw new Error("Vaqt chizig‘iga kamida bitta voqea qo‘shing.");
  const duration = +value("#stLength");
  if (!Number.isFinite(duration) || duration < .5 || duration > 180) throw new Error("Sahna davomiyligi 0,5–180 soniya oralig‘ida bo‘lsin.");
  return { duration, visual: studioVisual({ ...shot.ln.studioVisual, type, headline, angle: value("#stAngle"), look: value("#stLook"), phase: value("#stPhase"), unit: value("#stUnit"), items }) };
}
