// Hikoya videolari (Stickman Story, O'zbek) — FlowCraft tuzilmasi, Turon Gold ko'rinishida.
// 1 Mavzu → 2 Ssenariy → 3 Ovoz → 4 Kadrlar → 5 Montaj (ko'rish va eksport) → 6 SEO
import { $, $$, esc, icon, uid, toast, errorText, debounce, copyText, modal, confirmBox, fmt, paintIcons, TYPING, hasChapterBlock } from "../ui.js";
import { musicLibHTML, musicLibEvent, stopMusicPreview } from "../core/musiclib.js";
import { topicOf, cover, LANGS, langName, textModel, models, imageModel, VOICES, DEFAULT_MODELS } from "../data.js";
import { styleList, notEnglish } from "./styles.js";
import { t } from "../i18n.js";
import { Images as Resources, drawSticker, TEXT_STICKERS, loadFont, fontGrid } from "../core/gfx.js";
import { subPanelHTML, subPanelEvent, subDraggable, SUB_DUR } from "../core/subscribe.js";
import { loadBuffer, durationOf, wavFrom } from "../core/audio.js";
import { cutVoice, transcribeVoice, pace, asrLimitError } from "../voicealign.js";
import { exportVideo, exportSize, QUALITIES, runExport } from "../core/export.js";
import { renderFlowRunLine } from "../flow-dialog.js";
import { openImageStudio } from "../imggen.js";
import { rebind, rebindMsg, keepDetached, bulkAssign, bulkReport, confirmReplace, newId } from "../core/rebind.js";
import { fitCoverText } from "../core/covertext.js";
import { stAnim } from "../anim/step.js";
import { openStudioPlan } from "../anim/studio-ui.js";
import { findStyle as findAnimStyle, setProjectStyle as setAnimProjectStyle, styleOf as animStyleOf, styleName as sceneStyleName, styleSelectOptions } from "../anim/styles.js";
import { openStyleEditor as openAnimStyleEditor } from "../anim/styleui.js";
import { ANIM_STYLES as AI_ANIM_STYLES } from "../anim/runner.js";
import { Timeline } from "./timeline.js";
import { externalAI, looseJSON } from "../extai.js";
import { setAnimRedraw, prepareAnims, releaseAnimExport, storyPlan, drawStory, prepareStory, scheduleStory, defaultStoryLook, frameAt, ensureLook, loadStudioFont, sfxUrl, MOTIONS, TRANSITIONS, FILTERS, OVERLAYS, SUB_STYLES, SUB_POS, FITS, STUDIO_FONTS, SFX, FILTER_CSS, STK_POS, STK_ANIM, STICKERS, LIVE, seekVideos, pauseVideos } from "./engine.js";

// Turon Gold yo'nalishi → FlowCraft shabloni
const FC = { stickman: { history: "d_history", business: "d_finance", survival: "d_apoc", wojak: "d_wojak", brands: "d_brand", careers: "d_jobs", horror: "d_horror" },
  uzbek: { history: "d_history", agarda: "d_agarsen" },
  anim: { tale: "d_agarsen", history: "d_ancient", science: "d_medical", kids: "d_jobs" } };
// Animatsion yo'nalish: har bir kadr — qisqa animatsion video (rasm Veo bilan jonlantiriladi yoki tayyor video qo'yiladi)
const ANIM_NOTE = "This is an ANIMATED FILM channel (like popular animated YouTube stories): every line is one short animated shot with clear character action, emotion and movement (walking, turning, pointing, reacting), not a static slide. Write vivid, visual lines where something happens on screen.";
const ANIM_STYLES = { tale: "3D animated feature film style like a modern Pixar/Disney movie: expressive stylized characters with big eyes, soft global illumination, rich colors, cinematic depth of field, warm storybook atmosphere",
  history: "3D animated historical film style: stylized expressive characters in accurate period costumes, soft cinematic lighting, detailed period environments, rich colors, feature-animation quality",
  science: "3D animated educational film style: clean stylized shapes, glossy materials, soft studio lighting, vivid colors, clear readable composition, feature-animation quality",
  kids: "bright 3D cartoon style for children: round friendly characters, big eyes, saturated cheerful colors, soft lighting, simple clean backgrounds" };
const UZ_HISTORY_NOTE = "Bu O'ZBEK TARIXI yo'nalishi: mavzu O'zbekiston va Markaziy Osiyo tarixi (Temuriylar, Somoniylar, Buyuk Ipak yo'li, Samarqand, Buxoro, Xiva, jadidlar va h.k.). Video o'zbek tomoshabini uchun.";
const UZ_HISTORY_STYLE = "Rich 2D historical storybook illustration of Central Asia: warm golden light, detailed Uzbek architecture (blue-tiled domes, madrasas, caravanserais), traditional chapan robes and doppi caps, clean ink outlines with soft painted textures, cinematic composition";
// Tushuntiruvchi (pul, odatlar, psixologiya, "qanday qilib"): bitta doimiy qahramon, toza chiziqli 2D, bo'limlar "1-qadam" kartochkasi bilan
const EXPLAINER = {
  rules: "You write narration for a calm, friendly EXPLAINER YouTube video (personal finance, habits, psychology, how-to). Speak directly to the viewer (\"you\"). Start with a relatable hook in 2-3 short lines (\"Picture this…\"), then promise a clear step-by-step path. Split the video into 4-7 sections; give each section a short title like \"1-qadam\", \"2-qadam\" (or \"Xato №1\", \"Sir №1\" when it fits) — the title is shown on screen as a big card. Inside each section: one idea per line, simple words, concrete everyday examples with real numbers, a small story or common mistake, and a practical action the viewer can take today. End with a short recap and an encouraging conclusion. No stage directions, no emojis, no lists with symbols.",
  imgRules: "Each frame is ONE clean illustration for its narration line. The recurring main character appears in most frames doing what the line describes (thinking, saving money, looking at a laptop, walking, celebrating), in a calm modern home, office, street or cafe. When the line is about numbers, growth, comparison or a process, instead draw a simple hand-drawn sketch infographic on a plain white background: a line chart going up, bar chart, coins and banknotes, arrows, small groups of people, a jar of savings — with NO numbers, NO letters and NO labels. Keep the character identical in every frame. Never draw any written text.",
  style: "Clean modern 2D webtoon illustration, crisp thin black line art, soft muted pastel colors, gentle flat shading, light airy backgrounds, friendly expressive anime-like faces, high quality editorial look",
  hero: { name: "Bahrom", look: "a calm young man in his mid twenties with short messy black hair, thick eyebrows, slight smile, wearing a plain grey hoodie, dark jeans and white sneakers" }
};
const EXPLAINER_TOPICS = { money: "shaxsiy moliya: tejash, investitsiya, qarzdan chiqish, byudjet, boylik odatlari", habits: "odatlar va o'zini rivojlantirish: intizom, erta turish, diqqat, vaqtni boshqarish", psychology: "psixologiya: nega odamlar shunday qiladi, miya tuzoqlari, motivatsiya, munosabatlar", howto: "qanday qilib: bosqichma-bosqich amaliy qo'llanma", science: "oddiy tilda ilm-fan: tana, miya, kundalik hodisalar qanday ishlaydi" };
let TPLS = null;
async function templates() { if (!TPLS) { const j = await (await fetch("./assets/story/builtin.json")).json(); TPLS = Array.isArray(j) ? j : j.templates; } return TPLS; }
export const isStory = P => P.kind === "story";

// Umumiy qoidalar (o'z shabloni yoki tayyor loyiha uchun)
const GENERIC_RULES = "You write narration scripts for illustrated YouTube videos. Start with a strong hook in the first 2 lines, then tell the story step by step with concrete facts, names, places and dates, short clear sentences, one idea per line, rising tension and a satisfying ending. No stage directions, no emojis.";
const GENERIC_IMG = "Each frame is ONE full-screen illustration for its narration line, in the given visual style. Show the concrete action, people and place of the line with a clear focal point and cinematic composition. Keep recurring characters and places identical across frames. Never draw any written text, letters, captions or signs.";
export function newReadyProject() {
  return { id: uid(), version: 3, kind: "story", ready: true, template: "ready", topic: "ready", name: "Tayyor loyiha", step: "audio",
    settings: { ratio: "16:9", lang: "uz", minutes: 5, subject: "", pace: 0 }, tpl: { id: "ready", rules: GENERIC_RULES, imgRules: GENERIC_IMG, tone: "", factual: false, seo: "" },
    style: "", styleId: "", heroes: [], scenes: [], transcript: [], voice: { mode: "single", single: null }, look: defaultStoryLook(), seo: { title: "", desc: "", tags: "" }, export: { quality: "1080p" } };
}
// Foydalanuvchining o'z shabloni (FlowCraft "O'z shablonimni yaratish")
export function newCustomProject(c) {
  return { id: uid(), version: 3, kind: "story", template: "custom", topic: c.id, customName: c.name, name: c.name || "Hikoya", step: "topic",
    settings: { ratio: c.ratio || "16:9", lang: "uz", minutes: Math.max(1, Math.min(30, +c.minutes || 8)), subject: "" },
    tpl: { id: "custom", rules: (c.rules || GENERIC_RULES) + (c.factual ? "\nThe video is FACT-BASED: use only real, verifiable facts." : ""), imgRules: c.imgRules || GENERIC_IMG, tone: c.about || "", factual: !!c.factual, seo: c.seo || "", thumbs: c.thumbs || "" },
    style: c.style || "", heroes: (c.heroes || []).map(h => ({ name: h.name || "Qahramon", look: h.look || "", image: h.image || null })), cover: c.cover || "",
    scenes: [], voice: { mode: "single", name: "Charon", style: "" }, look: defaultStoryLook(), seo: { title: "", desc: "", tags: "" }, export: { quality: "1080p" } };
}
// AI Animatsiya: har bir gap — kod bilan chiziladigan animatsion sahna (stick odamlar, grafika, raqamlar)
const AISTUDIO_NOTE = { explain: "an explainer that breaks a complex idea into simple visual steps", whatif: "a 'What if…' video that follows one imaginative scenario step by step with consequences", history: "a history story told chronologically with dates, places and people", science: "a science video that explains how something works with numbers and comparisons" };
export function newAiStudioProject(topicId) {
  const tp = topicOf("aistudio", topicId);
  const presetId = topicId === "science" ? "p:blueprint" : topicId === "history" ? "p:doc" : topicId === "whatif" ? "p:neon" : "p:modern";
  const preset = findAnimStyle(presetId) || findAnimStyle("p:modern");
  const base = { id: uid(), version: 3, kind: "story", template: "aistudio", aistudio: true, animStyle: preset?.id || presetId,
    topic: topicId, name: tp?.name || "AI Animatsiya", step: "topic",
    settings: { ratio: "16:9", lang: "uz", minutes: 3, subject: "" },
    tpl: { id: "aistudio", rules: GENERIC_RULES + "\nFormat: " + (AISTUDIO_NOTE[topicId] || AISTUDIO_NOTE.explain) + ". Every line will become a short ANIMATED scene drawn with stick figures, charts, numbers and simple objects, so each line must describe something concrete and visual (an action, a number, a comparison, a place).", imgRules: GENERIC_IMG, tone: "qiziqarli, aniq", factual: topicId !== "whatif", seo: "" },
    style: "", heroes: [], scenes: [], voice: { mode: "single", name: "Charon", style: "" },
    look: { ...defaultStoryLook(), motion: "none", trans: "smooth" }, seo: { title: "", desc: "", tags: "" }, export: { quality: "1080p" } };
  if (preset) setAnimProjectStyle(base, preset);
  return base;
}
export async function newStoryProject(tplId, topicId) {
  if (tplId === "aistudio") return newAiStudioProject(topicId);
  if (tplId === "explainer") { const tp = topicOf(tplId, topicId);
    return { id: uid(), version: 3, kind: "story", template: "explainer", topic: topicId, name: tp?.name || "Tushuntiruvchi", step: "topic",
      settings: { ratio: "16:9", lang: "uz", minutes: 8, subject: "" }, tpl: { id: "explainer", rules: EXPLAINER.rules + "\nChannel direction: " + (EXPLAINER_TOPICS[topicId] || EXPLAINER_TOPICS.howto) + ". Use real, verifiable facts and numbers.", imgRules: EXPLAINER.imgRules, tone: "do'stona, tinch, amaliy", factual: true, seo: "" },
      style: EXPLAINER.style, heroes: [{ ...EXPLAINER.hero }], scenes: [], voice: { mode: "single", name: "Charon", style: "" },
      look: { ...defaultStoryLook(), titleCard: true, subStyle: "white", motion: "auto", trans: "smooth" }, seo: { title: "", desc: "", tags: "" }, export: { quality: "1080p" } }; }
  const tp = topicOf(tplId, topicId), fc = (await templates()).find(x => x.id === FC[tplId]?.[topicId]) || (await templates())[0];
  const uzHist = tplId === "uzbek" && topicId === "history", anim = tplId === "anim";
  return {
    id: uid(), version: 3, kind: "story", template: tplId, topic: topicId, name: tp?.name || "Hikoya", step: "topic",
    settings: { ratio: "16:9", lang: tplId === "uzbek" ? "uz" : "uz", minutes: Math.min(fc.minutes || 10, 12), subject: "" },
    tpl: { id: fc.id, rules: (uzHist ? UZ_HISTORY_NOTE + "\n" : "") + (anim ? ANIM_NOTE + "\n" : "") + fc.rules, imgRules: (anim ? "Each frame is the FIRST FRAME of a short animated shot: show a clear action pose with room for movement. " : "") + fc.imgRules, tone: fc.tone, factual: !!fc.factual && topicId !== "tale" && topicId !== "kids", seo: fc.seo || "" }, animated: anim,
    style: uzHist ? UZ_HISTORY_STYLE : anim ? ANIM_STYLES[topicId] || ANIM_STYLES.tale : fc.customStyle || "",
    heroes: (fc.heroes || []).map(h => ({ name: h.name || "Qahramon", look: h.look || h.dna || "" })),
    scenes: [], voice: { mode: "single", name: "Charon", style: "" }, look: defaultStoryLook(), seo: { title: "", desc: "", tags: "" }, export: { quality: "1080p" }
  };
}
// Har bir hikoya ssenariysi uchun sifat qoidalari (tomoshabin videoni oxirigacha ko'rsin)
const QUALITY = `QUALITY RULES (very important):
- Line 1 is a gripping HOOK: a shocking fact, a bold question or a dramatic moment in the middle of the action. Never start with greetings, "in this video" or the channel name.
- Within the first 3 lines promise what the viewer will discover by the end.
- Every 6-8 lines add an open loop or a mini cliffhanger ("but nobody expected what happened next"), so the viewer keeps watching.
- Use concrete names, numbers, years, places and sensory details instead of general words.
- Short spoken sentences (8-16 words), varied rhythm, no filler, no repeating the same idea.
- End with a satisfying payoff and one line that invites viewers to comment.`;
const STORY_STEPS = [["topic", "Mavzu"], ["script", "Ssenariy"], ["voice", "Ovoz"], ["frames", "Kadrlar"], ["montage", "Montaj"], ["seo", "SEO"]];
const READY_STEPS = [["audio", "Audio"], ["frames", "Kadrlar"], ["montage", "Montaj"], ["seo", "SEO"]];
const allLines = P => P.scenes.flatMap((s, si) => s.lines.map((l, li) => ({ s: si, l: li, ln: l })));
const JSONof = looseJSON;
// Kadrga bog'langan media va sozlamalar — kadr bilan birga ko'chadi (qator raqami bilan emas)
const LINE_MEDIA = ["image", "video", "clip", "prompt", "anim", "animOk", "animSfx", "animErr", "studioVisual", "studioSecs", "stk", "motion", "trans", "caption", "sfx", "voice"];
// AI/tashqi javobdan ssenariyni tekshirish (hech narsani o'zgartirmaydi). Xato bo'lsa tushunarli xabar bilan to'xtaydi.
export function parseScript(j) {
  if (!j || typeof j !== "object" || Array.isArray(j)) throw new Error("Javob ssenariy emas: { \"scenes\": [...] } ko'rinishidagi JSON kutilgan. Eski ssenariy o'zgarmadi.");
  if (!Array.isArray(j.scenes)) throw new Error("Javobda \"scenes\" ro'yxati yo'q. Eski ssenariy o'zgarmadi.");
  const scenes = j.scenes.map(s => ({ title: String(s?.title || ""), lines: (Array.isArray(s?.lines) ? s.lines : []).map(x => ({ text: String(typeof x === "object" && x ? x.text ?? "" : x ?? "").trim() })).filter(x => x.text) })).filter(s => s.lines.length);
  if (!scenes.length) throw new Error("Javobdagi sahnalar bo'sh — birorta gap topilmadi. Eski ssenariy o'zgarmadi.");
  return scenes;
}
// Qatorlarni qo'lda tahrirlash: bir xil matnli qator o'z kadrini saqlaydi; faqat O'SHA joyda o'zgargan qator (qatorlar soni o'zgarmagan)
// rasmini saqlaydi, lekin ovoz kesimi (clip) o'chadi — matn o'zgardi. Boshqa holatda yangi qator bo'sh boshlanadi.
export function editLines(old, texts) {
  const used = new Set(), byText = new Map(); old.forEach(o => { const k = o.text; if (!byText.has(k)) byText.set(k, []); byText.get(k).push(o); });
  const pick = texts.map(t => { const c = (byText.get(t) || []).find(o => !used.has(o)); if (c) used.add(c); return c || null; });
  return texts.map((text, k) => {
    if (pick[k]) return pick[k];
    const same = texts.length === old.length && old[k] && !used.has(old[k]) ? old[k] : null;
    if (same) { used.add(same); const r = { ...same, text }; delete r.clip; return r; }
    return { id: newId(), text, prompt: "", image: null, clip: null };
  });
}

export function openStory(view, P, ctx) {
  (P.scenes || []).forEach(s => (s.lines || []).forEach(l => { if (!l.id) l.id = newId(); }));   // barqaror kadr ID (media ID ga bog'lanadi)
  P.look = { ...defaultStoryLook(), ...P.look, vol: { ...defaultStoryLook().vol, ...(P.look?.vol || {}) }, mute: { ...(P.look?.mute || {}) } };
  const S = () => ctx.settings();
  const STEPS = P.ready ? READY_STEPS : P.aistudio ? STORY_STEPS.map(x => x[0] === "frames" ? ["frames", "Animatsiya"] : x) : STORY_STEPS;
  let cleanupStep = null, saving = 0;
  const save = debounce(async () => { const my = ++saving; status(t("Saqlanmoqda…"), true); renderSteps(); try { await turon.projects.save(P); if (my === saving) status(t("Saqlandi")); } catch (e) { toast(errorText(e), true); } }, 500);
  view.innerHTML = `<div class="qflow"><header class="qtop">
      <div class="qtop-left"><button class="btn sm ghost" id="sBack">${icon("chevL")} ${t("Loyihalar")}</button>
        <div class="crumb"><span class="crumb-topic">${esc(P.ready ? "Tayyor loyiha" : P.template === "custom" ? "Mening shablonim · " + (P.customName || "") : ({ uzbek: "O'zbek · ", anim: "Animatsiya · ", explainer: "Tushuntiruvchi · ", aistudio: "AI Animatsiya" }[P.template] || "Stickman · ") + (P.aistudio ? "" : topicOf(P.template, P.topic)?.name || ""))}</span><input class="crumb-name" id="sName" value="${esc(P.name)}"></div></div>
      <nav class="steps" id="sSteps"></nav><div class="qtop-right" id="qTopRight"><span class="saved" id="sSaved">${icon("check")} ${t("Saqlandi")}</span></div></header>
    <div class="qbody" id="sBody"></div></div>`;
  function status(txt, busy) { const s = $("#sSaved"); if (s) s.innerHTML = (busy ? '<span class="spin"></span> ' : icon("check")) + esc(txt); }
  $("#sBack").onclick = async () => { await turon.projects.save(P); ctx.exit(); };
  $("#sName").oninput = e => { P.name = e.target.value.trim() || "Hikoya"; save(); };
  const can = st => st === "topic" || st === "script" || st === "audio" || allLines(P).length > 0;
  function renderSteps() {
    const cur = STEPS.findIndex(s => s[0] === P.step);
    const nav = $("#sSteps");
    nav.innerHTML = STEPS.map(([id, l], i) => `<button class="step${id === P.step ? " on" : ""}${i < cur ? " done" : ""}" data-st="${id}" ${can(id) ? "" : "disabled"}><b>${i < cur ? "✓" : i + 1}</b>${t(l)}</button>`).join("");
    nav.querySelector(".step.on")?.scrollIntoView({ inline: "center", block: "nearest" });
  }
  $("#sSteps").onclick = e => { const b = e.target.closest("[data-st]"); if (b && !b.disabled) go(b.dataset.st); };
  const foot = (back, next, label = next ? t("Keyingi") + ": " + t((STEPS.find(x => x[0] === next) || [, "Davom etish"])[1]) : "Davom etish") => `<footer class="qfoot"><div>${back ? `<button class="btn ghost" data-go2="${back}">${icon("chevL")} ${t("Orqaga")}</button>` : ""}</div><div class="qfoot-msg" id="footMsg"></div><div>${next ? `<button class="btn gold" data-go2="${next}">${label} ${icon("chevR")}</button>` : ""}</div></footer>`;
  function go(st) {
    if (!STEPS.some(x => x[0] === st)) st = STEPS[0][0];
    if (!can(st)) { toast(P.ready ? "Avval audioni yuklab, rejani tuzing" : "Avval ssenariyni yozing", true); st = P.ready ? "audio" : "script"; }
    if (cleanupStep) { try { cleanupStep(); } catch {} cleanupStep = null; }
    P.step = st; save(); renderSteps();
    const body = $("#sBody"); body.className = "qbody qbody-" + (st === "montage" ? "studio" : st);
    $("#qTopRight").querySelectorAll(".studio-only").forEach(x => x.remove());
    cleanupStep = { audio: stReady, topic: stTopic, script: stScript, voice: stVoice, frames: stFrames, montage: stMontage, seo: stSeo }[st](body) || null;
    body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); });
    paintIcons(body);
  }

  // Bir nechta audio (bo'lak-bo'lak yozilgan ovoz) → bitta WAV: nomidagi raqam tartibida (1, 2, … 10), orasida 0.3 s jimlik.
  // Mono 16-bit; uzun ovozda 32 kHz (xotira tejaladi, nutq sifati o'zgarmaydi).
  async function joinAudio(pid, files) {
    const list = [...files].sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { numeric: true, sensitivity: "base" }));
    const bufs = []; for (const x of list) bufs.push(await loadBuffer(x.url));
    const total = bufs.reduce((t, b) => t + b.duration, 0), rate = total > 20 * 60 ? 32000 : 44100, gap = Math.round(.3 * rate);
    const parts = [];
    for (const b of bufs) {   // har bo'lak kerakli chastotaga va monoga
      const oc = new OfflineAudioContext(1, Math.max(1, Math.ceil(b.duration * rate)), rate), src = oc.createBufferSource(); src.buffer = b; src.connect(oc.destination); src.start();
      parts.push((await oc.startRendering()).getChannelData(0));
    }
    const len = parts.reduce((t, p) => t + p.length, 0) + gap * (parts.length - 1), mono = new Float32Array(len);
    let o = 0; parts.forEach((p, i) => { mono.set(p, o); o += p.length + (i < parts.length - 1 ? gap : 0); });
    const wav = wavFrom({ numberOfChannels: 1, sampleRate: rate, length: len, getChannelData: () => mono }, len / rate);
    const name = list[0].name.replace(/\.[^.]+$/, "") + `-${list.length}-qism.wav`;
    const saved = await turon.media.save(pid, name, wav);
    return { url: saved.url, name };
  }
  /* ---------- Tayyor loyiha: 1. Audio (FlowCraft "Tayyor loyiha") ---------- */
  // 1 Ovoz → 2 O'qish va reja → 3 Davr va joy (AI topadi, siz tasdiqlaysiz) → 4 Uslub (rasmsiz ro'yxat, AI tavsiyasi, o'z uslubi, saqlash, sinov rasmi)
  function stReady(body) {
    let styles = [], saved = [], busy = false, status = "", eraBusy = false, aiBusy = false, testBusy = false, transBusy = false;
    const PACES = [[0, "Har gapda"], [3, "~3 soniya"], [5, "~5 soniya"], [8, "~8 soniya"]];
    const B = () => (P.bible = P.bible || {});
    const allStyles = () => [...saved.map(s => ({ ...s, mine: true })), ...styles];
    const scriptText = (max = 6000) => (P.transcript || []).map(s => s.text).join(" ").slice(0, max);
    const styleCard = s => `<button class="sty-card${P.styleId === s.id ? " on" : ""}" data-sty="${esc(s.id)}">
        ${P.styleAi === s.id ? `<em class="sty-ai">${icon("sparkle")} AI tavsiyasi</em>` : ""}${s.mine ? `<em class="sty-mine">Saqlangan</em><i class="sty-del" data-sdel="${esc(s.id)}" title="O'chirish">${icon("x")}</i>` : ""}
        <b>${esc(s.name)}</b><span>${esc(s.desc || s.prompt.slice(0, 90))}</span></button>`;
    const render = () => {
      const a = P.voice.single, L = allLines(P), b = B(), own = P.styleId === "own", hasT = (P.transcript || []).length > 0;
      body.innerHTML = `<div class="qpage"><div class="ready-wrap">
        <section class="box stack"><div class="ready-h"><span class="qnum">1</span><div><b>Tayyor ovoz</b><p class="faint">Ovozni yuklang — dastur uni tinglab, qayerga qanday rasm kerakligini o'zi aniqlaydi va har bir gap vaqtini aniq topadi.</p></div></div>
          <div class="row wrap"><button class="btn ${a ? "" : "gold"}" id="rImp">${icon("upload")} ${a ? "Boshqa audio" : "Audio tanlash"}</button><span class="faint">Bir nechta fayl tanlasangiz, nomidagi raqam tartibida bitta ovozga ulanadi.</span>${a ? `<span class="m-file grow">${icon("music")}<span>${esc(a.name)} · ${fmt(a.dur || 0, false)}</span></span><audio controls src="${esc(a.url)}" class="ready-audio"></audio>` : ""}</div>
          <div class="row wrap"><div class="field grow"><label>${t("Video tili")} (ovoz tili)</label><select class="input" id="rLang">${LANGS.map(([v, l]) => `<option value="${v}" ${P.settings.lang === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
            <div class="field"><label>${t("Video formati")}</label><div class="seg" id="rRatio"><button data-v="16:9" class="${P.settings.ratio === "16:9" ? "on" : ""}">16:9</button><button data-v="9:16" class="${P.settings.ratio === "9:16" ? "on" : ""}">9:16</button></div></div></div>
          <div class="field"><label>Rasmlar qanchalik tez almashsin</label><div class="seg" id="rPace">${PACES.map(([v, l]) => `<button data-v="${v}" class="${(P.settings.pace || 0) === v ? "on" : ""}">${l}</button>`).join("")}</div></div></section>
        <section class="box stack"><div class="ready-h"><span class="qnum">2</span><div><b>Ovozni o'qish va rasmlar rejasini tuzish</b><p class="faint">Ovoz kompyuterning o'zida o'qiladi (internet va Gemini kerak emas). Matningiz bo'lsa, quyiga qo'ying — gaplar ovozga aniq moslanadi.</p></div></div>
          <div class="field"><label>Audio matni (ixtiyoriy, eng aniq natija)</label><textarea class="input" id="rText" rows="4" placeholder="Diktor o'qigan matnni shu yerga qo'ying. Bo'sh qolsa, ovoz o'zi tinglanadi.">${esc(P.readyText || "")}</textarea></div>
          <div class="row"><button class="btn gold" id="rPlan" ${a && !busy ? "" : "disabled"}>${busy ? `<span class="spin"></span> ${esc(status)}` : `${icon("sparkle")} Ovozni o'qish va rejani tuzish`}</button>${L.length ? `<span class="muted">${L.length} ta kadr · ${fmt(P.voice.single?.dur || 0, false)}</span>` : ""}</div>
          ${L.length ? `<div class="ready-lines">${L.map((x, n) => `<div class="rl"><span class="qnum">${n + 1}</span><span class="rl-t">${fmt(x.ln.clip?.off || 0)}</span><span class="rl-x">${esc(x.ln.text)}</span><button class="icon-btn sm" data-rp="${n}" title="Tinglash">${icon("play")}</button></div>`).join("")}</div>` : ""}</section>
        <section class="box stack"><div class="ready-h"><span class="qnum">3</span><div><b>Davr va joy</b><p class="faint">AI ovozdan voqea qayerda va qachon bo'lganini topadi. Tasdiqlasangiz, hamma rasm shu davr va joyda chiziladi — zamonlar aralashmaydi.</p></div></div>
          ${b.settingUz || b.setting ? `<textarea class="input" id="rEra" rows="2" placeholder="Masalan: XIV asr, Samarqand, Amir Temur davri">${esc(b.settingUz || b.setting)}</textarea>` : `<p class="faint" style="margin:0">${hasT ? "Hali aniqlanmagan." : "Avval 2-qadamda ovozni o'qing."}</p>`}
          <div class="row wrap"><button class="btn${b.setting ? "" : " gold"}" id="rEraFind" ${hasT && !eraBusy ? "" : "disabled"}>${eraBusy ? '<span class="spin"></span> Aniqlanmoqda…' : `${icon("sparkle")} ${b.setting ? "Qayta aniqlash" : "Ovozdan aniqlash"}`}</button>
            ${b.settingUz || b.setting ? (b.locked ? `<span class="era-ok">${icon("check")} Tasdiqlangan</span>` : `<button class="btn gold" id="rEraOk" ${eraBusy ? "disabled" : ""}>${icon("check")} Tasdiqlash</button>`) : ""}</div></section>
        <section class="box stack"><div class="ready-h"><span class="qnum">4</span><div><b>Uslub</b><p class="faint">Rasmlar shu uslubda chiziladi. AI ovozni o'qib, mosini tavsiya qiladi — xohlasangiz o'zingiz tanlaysiz yoki yozasiz.</p></div></div>
          <div class="row wrap"><button class="btn" id="rStyAi" ${hasT && !aiBusy ? "" : "disabled"}>${aiBusy ? '<span class="spin"></span> Tanlanmoqda…' : `${icon("sparkle")} Ovozga mos uslubni AI tanlasin`}</button>${hasT ? "" : '<span class="faint">Avval ovozni o\'qing</span>'}</div>
          <div class="sty-grid"><button class="sty-card own${own ? " on" : ""}" data-sty="own"><b>${icon("font")} O'z uslubim</b><span>O'zbekcha yoki inglizcha yozing</span></button>${allStyles().map(styleCard).join("")}</div>
          ${own ? `<div class="field"><label>O'z uslubingiz <span class="faint">— o'zbekcha yozsangiz, AI inglizchaga o'girib qo'yadi</span></label>
            <textarea class="input" id="rOwn" rows="3" placeholder="Masalan: qalin qora konturli, yorqin ranglardagi oddiy multfilm, odamlar dumaloq boshli">${esc(P.styleText ?? P.style)}</textarea>
            ${P.styleText && P.style && P.style !== P.styleText ? `<p class="faint sty-en">Inglizcha: ${esc(P.style)}</p>` : ""}</div>` : ""}
          <div class="row wrap">${own && (P.styleText || P.style) ? `<button class="btn" id="rStySave">${icon("download")} Uslubni saqlash</button>` : ""}
            <button class="btn" id="rTest" ${P.style && !testBusy ? "" : "disabled"}>${testBusy ? '<span class="spin"></span> Chizilmoqda…' : `${icon("image")} 1 ta sinov rasmi`}</button>${transBusy ? '<span class="faint"><span class="spin"></span> O\'girilmoqda…</span>' : ""}</div>
          ${P.styleTest ? `<div class="sty-test"><img src="${esc(P.styleTest)}" alt=""><p class="faint">Sinov rasmi${P.styleTestLine ? ": «" + esc(P.styleTestLine.slice(0, 120)) + "»" : ""}. Yoqmasa, boshqa uslub tanlab qayta chizing.</p></div>` : ""}
        </section>
      </div></div>${foot(null, "frames", "Kadrlarga o'tish")}`;
      body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => { if (!P.style) return toast("Avval uslubni tanlang", true); go(b.dataset.go2); }; });
      paintIcons(body);
    };
    Promise.all([styleList(), turon.settings.get()]).then(([list, st]) => { styles = list; saved = Array.isArray(st.savedStyles) ? st.savedStyles : []; render(); });
    render();
    const build = () => {
      const old = allLines(P), segs = pace(P.transcript || [], P.settings.pace || 0), url = P.voice.single.url;
      P.scenes = [{ title: "", lines: segs.map((s, k) => ({ text: s.text, prompt: old[k]?.ln.prompt || "", image: old[k]?.ln.image || null, clip: { url, off: s.off, dur: s.dur, cont: true } })) }];
      if (!P.settings.subject) P.settings.subject = (P.transcript || []).slice(0, 3).map(s => s.text).join(" ").slice(0, 220);
      save();
    };
    // Davr va joyni ovozdan aniqlash (o'zbekcha ko'rsatiladi, inglizchasi promptga)
    async function findEra() {
      eraBusy = true; render();
      try {
        const txt = await turon.ai.text({ ...textModel(S()), json: true, temperature: .2, prompt: `Read this narration of a YouTube video and decide the exact real place and era where its story happens.\nNARRATION (${langName(P.settings.lang)}):\n${scriptText()}\n\nReturn only JSON {"uz":"one short Uzbek (Latin) sentence: years/century, country/city, who (for example: XIV asr oxiri, Samarqand, Amir Temur saroyi va bozorlari)","en":"one English sentence with the exact place(s), country, years or era, people, typical clothing, architecture and technology of that time"}. If the story is about today, say so.` });
        const j = JSONof(txt); Object.assign(B(), { setting: String(j.en || "").trim(), settingUz: String(j.uz || "").trim(), locked: false }); save();
      } catch (er) { toast(errorText(er), true); }
      eraBusy = false; render();
    }
    async function confirmEra() {
      const b = B(), ta = $("#rEra"), uz = (ta?.value || "").trim(); if (!uz) return toast("Davr va joyni yozing", true);
      if (uz !== b.settingUz || !b.setting) {
        eraBusy = true; render();
        try { b.setting = (await turon.ai.text({ ...textModel(S()), temperature: .2, prompt: `Translate into one clear English sentence describing the place and era for an illustrator (keep all names, years and places). Answer with the sentence only:\n${uz}` })).trim().replace(/^["“]|["”]$/g, ""); }
        catch (er) { b.setting = uz; toast("Tarjima qilinmadi — matn o'zicha ishlatiladi", true); }
        b.settingUz = uz; eraBusy = false;
      }
      b.locked = true; save(); render(); toast("Davr va joy tasdiqlandi — hamma rasm shunda chiziladi");
    }
    async function aiStyle() {
      aiBusy = true; render();
      try {
        const list = allStyles(), txt = await turon.ai.text({ ...textModel(S()), json: true, temperature: .3, prompt: `You choose the best illustration style for a YouTube video from its narration.\nNARRATION (${langName(P.settings.lang)}):\n${scriptText(4000)}\n\nSTYLES:\n${list.map(s => `${s.id}: ${s.name} — ${s.desc || ""}`).join("\n")}\n\nPick the one style that fits the topic, mood and audience best (for example serious history → documentary or oriental styles, funny explainers → flat cartoon, horror → horror). Return only JSON {"id":"style id","why":"one short Uzbek (Latin) sentence"}` });
        const j = JSONof(txt), s = list.find(x => x.id === j.id);
        if (!s) throw new Error("AI mos uslub topa olmadi");
        P.styleAi = s.id; P.styleId = s.id; P.style = s.prompt; P.styleText = ""; save(); toast(`AI tanladi: ${s.name}${j.why ? " — " + j.why : ""}`);
      } catch (er) { toast(errorText(er), true); }
      aiBusy = false; render();
    }
    // O'z uslubi: o'zbekcha bo'lsa inglizchaga o'giriladi
    async function ownChanged(v) {
      P.styleText = v; P.styleId = "own";
      if (!v.trim()) { P.style = ""; save(); return render(); }
      if (!notEnglish(v)) { P.style = v.trim(); save(); return render(); }
      transBusy = true; render();
      try { P.style = (await turon.ai.text({ ...textModel(S()), temperature: .2, prompt: `Turn this description of a picture style into one English image-generation style prompt (40-70 words: technique, lines, colors, light, mood). Keep every detail the user asked for, add nothing about subject matter. Answer with the prompt only:\n${v}` })).trim().replace(/^["“]|["”]$/g, ""); }
      catch (er) { P.style = v.trim(); toast("Inglizchaga o'girilmadi — matn o'zicha ishlatiladi", true); }
      transBusy = false; save(); render();
    }
    async function saveStyle() {
      const name = await askName(); if (!name) return;
      const st = await turon.settings.get(), list = Array.isArray(st.savedStyles) ? st.savedStyles : [];
      const s = { id: "my_" + uid(), name, desc: (P.styleText || P.style).slice(0, 90), prompt: P.style };
      list.unshift(s); await turon.settings.set({ savedStyles: list }); saved = list;
      P.styleId = s.id; P.styleText = ""; save(); render(); toast(`«${name}» saqlandi — keyingi loyihalarda ham ro'yxatda turadi`);
    }
    const askName = async () => {
      let val = "";
      const v = await modal(`<h3>Uslubga nom bering</h3><input class="input" id="snName" placeholder="Masalan: Mening kanal uslubim" maxlength="40">`, [{ v: "cancel", l: "Bekor", cls: "ghost" }, { v: "ok", l: "Saqlash", cls: "gold" }],
        card => { const i = card.querySelector("#snName"); i.focus(); i.oninput = () => { val = i.value; }; i.onkeydown = e => { if (e.key === "Enter") card.querySelector('[data-mv="ok"]').click(); }; });
      return v === "ok" ? val.trim() : "";
    };
    async function testImage() {
      const L = allLines(P), x = L[Math.floor(L.length / 3)]?.ln, line = x?.text || P.settings.subject || "";
      const b = B(), prompt = `${P.style}. ${b.setting ? "Setting: " + b.setting + ". " : ""}Scene: ${line || "a typical scene of this story"}. Cinematic composition, clear focal point, no text, no letters, no words, no captions, no titles, no signs, no watermark`;
      await openImageStudio({
        project: P,
        ratio: P.settings.ratio,
        settings: S,
        noPatch: true,
        title: "Uslub sinov rasmi",
        jobs: [{ index: 0, label: "Sinov rasmi", prompt, name: "uslub-sinov-" + Date.now(), hasImage: false, image: P.styleTest }],
        onEach: (_, url) => { P.styleTest = url; P.styleTestLine = line; save(); },
        onDone: () => render()
      });
    }
    let audio = null;
    body.onclick = async e => {
      const tg = e.target;
      if (tg.closest("#rImp")) {
        // Audio almashtirish: avval nima qayta qurilishi ko'rsatiladi; fayl tanlanmasa yoki ochilmasa — eski audio va kadrlar joyida qoladi.
        // Eski holat P.readyBackup da saqlanadi (bitta oldingi nusxa).
        const nFrames = allLines(P).length, withImg = allLines(P).filter(x => x.ln.image || x.ln.video).length;
        if (P.voice?.single && (nFrames || P.transcript?.length) && !window.confirm(`Yangi audio tanlansa qayta quriladi:\n• ${nFrames} ta kadr${withImg ? ` (${withImg} tasida rasm/video)` : ""}\n• matn va gaplar vaqti\n• davr/joy tahlili va AI uslubi\nEski audio va kadrlar zaxiraga olinadi. Davom etilsinmi?`)) return;
        try { const files = await turon.media.import(P.id, "audio", true); if (!files?.length) return;
          let f = files[0];
          if (files.length > 1) { toast(`${files.length} ta audio bitta faylga ulanmoqda…`); f = await joinAudio(P.id, files); }
          const dur = await durationOf(f.url); if (!(dur > 0)) throw new Error("Audio faylni o'qib bo'lmadi — eski audio o'zgarmadi.");
          if (P.voice?.single) P.readyBackup = JSON.parse(JSON.stringify({ voice: P.voice, transcript: P.transcript || [], scenes: P.scenes || [], bible: P.bible || {}, styleAi: P.styleAi || "", at: Date.now() }));
          P.voice = { mode: "single", single: { url: f.url, name: f.name, dur } }; P.transcript = []; P.scenes = []; P.bible = {}; P.styleAi = ""; if (P.name === "Tayyor loyiha") P.name = f.name.replace(/\.[^.]+$/, ""); save(); render(); asrLimitError(f.url).then(lim => { if (lim) toast(lim, true); }); }
        catch (er) { toast(errorText(er), true); }
      }
      const r = tg.closest("#rRatio button"); if (r) { P.settings.ratio = r.dataset.v; save(); render(); }
      const pc = tg.closest("#rPace button"); if (pc) { P.settings.pace = +pc.dataset.v; if (P.transcript?.length) { if (allLines(P).some(x => x.ln.image) && !await confirmBox("Kadrlar qayta tuziladi", "Rasmlar almashish tezligi o'zgarsa, kadrlar soni o'zgaradi. Qo'yilgan rasmlar tartib bo'yicha saqlanadi.", "Davom etish")) return; build(); } save(); render(); }
      const sd = tg.closest("[data-sdel]");
      if (sd) { e.stopPropagation(); if (!await confirmBox("Uslubni o'chirish", "Saqlangan uslub ro'yxatdan o'chiriladi.", "O'chirish")) return; saved = saved.filter(s => s.id !== sd.dataset.sdel); await turon.settings.set({ savedStyles: saved }); render(); return; }
      const st = tg.closest("[data-sty]");
      if (st) { P.styleId = st.dataset.sty; const s = allStyles().find(x => x.id === P.styleId); if (s) { P.style = s.prompt; P.styleText = ""; } else { P.styleText = P.styleText || ""; P.style = P.styleText ? P.style : ""; } save(); render(); if (P.styleId === "own") $("#rOwn")?.focus(); }
      if (tg.closest("#rEraFind")) findEra();
      if (tg.closest("#rEraOk")) confirmEra();
      if (tg.closest("#rStyAi")) aiStyle();
      if (tg.closest("#rStySave")) saveStyle();
      if (tg.closest("#rTest")) testImage();
      const rp = tg.closest("[data-rp]"); if (rp) { const c = allLines(P)[+rp.dataset.rp].ln.clip; try { audio?.pause(); audio = new Audio(c.url); audio.currentTime = c.off; audio.play(); const stopAt = c.off + c.dur; audio.ontimeupdate = () => { if (audio.currentTime >= stopAt) audio.pause(); }; } catch {} }
      if (tg.closest("#rPlan") && !busy) {
        busy = true; status = "Ovoz o'qilmoqda…"; render();
        try {
          // Gemini audioni tinglamaydi (noto'g'ri eshitib bo'laklarni chalkashtirardi): matn bo'lsa — moslash, bo'lmasa — kompyuterdagi Vosk
          const m = models(S()), res = await transcribeVoice(P.voice.single.url, P.settings.lang, null, txt => { status = txt; const b = $("#rPlan"); if (b) b.innerHTML = `<span class="spin"></span> ${esc(txt)}`; }, P.readyText);
          P.transcript = res.sentences; P.voice.single.dur = res.total || P.voice.single.dur; P.voice.single.exact = true;
          build(); toast(`${allLines(P).length} ta kadr tayyor — har biri o'z gapi vaqtida`);
          if (!res.fromText) toast("Matn ovozdan o'qildi — xato so'z bo'lsa, matnni yuqoriga qo'yib qayta bosing");
          busy = false; render();
          // ovoz o'qilgach: davr/joy va uslub tavsiyasi o'zi boshlanadi (kalit bo'lsa)
          if (m.text && (await turon.keys.list().catch(() => [])).some(k => k.provider === "gemini")) { if (!B().locked) await findEra(); if (!P.style) await aiStyle(); }
        } catch (er) { toast(errorText(er), true); }
        busy = false; render();
      }
    };
    body.oninput = e => { if (e.target.id === "rText") { P.readyText = e.target.value; save(); } if (e.target.id === "rEra" && B().locked) { B().locked = false; save(); const ok = body.querySelector(".era-ok"); if (ok) { ok.outerHTML = `<button class="btn gold" id="rEraOk">${icon("check")} Tasdiqlash</button>`; paintIcons(body); } } };
    body.onchange = e => { if (e.target.id === "rLang") { P.settings.lang = e.target.value; save(); } if (e.target.id === "rOwn") ownChanged(e.target.value); };
    return () => { try { audio?.pause(); } catch {} };
  }

  /* ---------- 1. Mavzu ---------- */
  // mavzu maydonidagi misol — shablon va yo'nalishga qarab
  function topicHint(P) {
    const H = {
      stickman: { history: "Masalan: Rim imperiyasi qanday qulagan", business: "Masalan: Amazon garajdan trillion dollargacha", survival: "Masalan: Antarktidada bir oy omon qolish", wojak: "Masalan: 30 yoshli dasturchining bir kuni", brands: "Masalan: Coca-Cola brendining tarixi", careers: "Masalan: uchuvchi bo'lish uchun nima kerak", horror: "Masalan: tashlandiq kasalxonadagi tun" },
      uzbek: { history: "Masalan: Amir Temur imperiyasining butun tarixi", agarda: "Masalan: agarda sen Ulug'bek zamonida yashaganingda" },
      anim: { tale: "Masalan: dono qariya va ochko'z savdogar ertagi", history: "Masalan: piramidalar qanday qurilgan", science: "Masalan: yurak qanday ishlaydi", kids: "Masalan: kichkina ayiqchaning do'stlik sarguzashti" },
      explainer: { money: "Masalan: oylikdan qanday tejab, investitsiya qilish mumkin", habits: "Masalan: erta turishni qanday odat qilish mumkin", psychology: "Masalan: nega biz ishlarni keyinga suramiz", howto: "Masalan: qanday qilib tez o'qishni o'rganish mumkin", science: "Masalan: nega osmon ko'k" }, custom: {}
    };
    return H[P.template]?.[P.topic] || ({ stickman: "Masalan: Titanik halokati soatma-soat", uzbek: "Masalan: Buyuk Ipak yo'li tarixi", custom: "Masalan: " + (P.customName || "video") + " mavzusi" })[P.template] || "Video mavzusini yozing";
  }
  function stTopic(body) {
    const tp = topicOf(P.template, P.topic);
    body.innerHTML = `<div class="qpage"><div class="setup-grid"><section class="box stack">
      <div class="field"><label>Video mavzusi</label><div class="row"><input class="input grow" id="tSub" value="${esc(P.settings.subject)}" placeholder="${esc(topicHint(P))}"><button class="btn" id="tIdeas">${icon("sparkle")} 5 ta g'oya</button></div><div id="ideas" class="idea-list"></div></div>
      <div class="row"><div class="field grow"><label>${t("Video tili")}</label><select class="input" id="tLang">${LANGS.map(([v, l]) => `<option value="${v}" ${P.settings.lang === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="field"><label>Davomiyligi (daqiqa)</label><input class="input" type="number" id="tMin" min="${P.aistudio ? ".17" : "1"}" max="30" step="${P.aistudio ? ".01" : "1"}" value="${P.aistudio ? Math.round(P.settings.minutes * 1000) / 1000 : P.settings.minutes}" style="width:120px"></div>
        <div class="field"><label>${t("Video formati")}</label><div class="seg" id="tRatio"><button data-v="16:9" class="${P.settings.ratio === "16:9" ? "on" : ""}">16:9</button><button data-v="9:16" class="${P.settings.ratio === "9:16" ? "on" : ""}">9:16</button></div></div></div>
      ${P.aistudio ? `<div class="field"><label>Animatsiya uslubi (Style)</label><div class="row" id="tAnimStyle"><select class="input grow" id="tAnimStyleSel">${styleSelectOptions(P.animStyle || "p:modern", AI_ANIM_STYLES)}</select><button type="button" class="btn sm gold" id="aStNewTop">${icon("plus")} Yangi</button><button type="button" class="btn sm ghost" id="aStEditTop">${icon("font")} Tahrirlash</button></div></div>` : `<div class="field"><label>Rasm uslubi (har bir kadr promptiga qo'shiladi)</label><textarea class="input" id="tStyle" rows="4">${esc(P.style)}</textarea></div>`}
      ${P.aistudio ? "" : `<button type="button" class="btn ghost m-only" id="tMore">${icon("gear")} ${t("Qo'shimcha: rasm uslubi va qahramonlar")}</button>`}
      <div class="field m-more"${P.aistudio ? ' style="display:none"' : ""}><label>Doimiy qahramonlar <span class="faint">— har kadrda bir xil ko'rinadi (pasport)</span></label><div id="heroes"></div><button class="btn sm" id="hAdd">${icon("plus")} Qahramon qo'shish</button></div>
    </section><aside class="setup-side"><div class="setup-cover" style="background-image:url('${P.cover ? P.cover : P.template === "explainer" ? "./assets/covers/explainer-" + P.topic + ".jpg" : P.template === "custom" ? "./assets/story/d_history.jpg" : P.template === "uzbek" && P.topic === "history" ? "./assets/story/tarix_ill.jpg" : "./assets/story/" + P.tpl.id + ".jpg"}')"></div>
      <div class="box"><b>${esc(tp?.name || P.customName || "")}</b><p class="muted" style="margin:6px 0 0">Ohang: ${esc(P.tpl.tone || "")}. ${P.tpl.factual ? "Faktlarga asoslangan." : ""}</p></div></aside></div></div>${foot(null, "script")}`;
    const heroes = () => { $("#heroes").innerHTML = P.heroes.map((h, i) => `<div class="hero-row"><button class="hero-pic" data-hpic="${i}" title="Rasm orqali kiritish — AI tashqi ko'rinishini o'zi yozadi">${h.image ? `<img src="${esc(h.image)}" alt="">` : icon("image") + "<span>Rasmdan</span>"}</button><input class="input" data-hn="${i}" value="${esc(h.name)}" style="width:170px" placeholder="Ismi"><textarea class="input grow" data-hl="${i}" rows="2" placeholder="Tashqi ko'rinishi (inglizcha) yoki chapda rasm yuklang — AI o'zi yozadi">${esc(h.look)}</textarea><button type="button" class="btn xs ghost" data-hgen="${i}" title="Qahramon rasmini dastur ichida yaratish (Flow / AI)">${icon("sparkle")}</button><button class="icon-btn sm" data-hd="${i}">${icon("trash")}</button></div>`).join("") || '<p class="faint" style="margin:0">Qahramon yo\'q — har kadr mustaqil.</p>'; paintIcons($("#heroes")); };
    heroes();
    body.oninput = e => {
      const tg = e.target;
      if (tg.id === "tSub") P.settings.subject = tg.value; if (tg.id === "tStyle") P.style = tg.value; if (tg.id === "tMin") P.settings.minutes = Math.max(P.aistudio ? .17 : 1, Math.min(30, +tg.value || 5));
      if (tg.dataset.hn) P.heroes[+tg.dataset.hn].name = tg.value; if (tg.dataset.hl) P.heroes[+tg.dataset.hl].look = tg.value; save();
    };
    body.onchange = e => {
      const tg = e.target;
      if (tg.id === "tLang") { P.settings.lang = tg.value; save(); }
      if (tg.id === "tAnimStyleSel") {
        const sid = tg.value, found = findAnimStyle(sid);
        if (found) setAnimProjectStyle(P, found);
        else { P.animStyle = sid; delete P.animSpec; }
        save();
      }
    };
    body.querySelector("#tMore")?.addEventListener("click", () => body.querySelector(".qpage").classList.toggle("show-more"));
    body.onclick = async e => {
      const tg = e.target;
      if (tg.closest("#aStNewTop") || tg.closest("#aStEditTop")) {
        const curSpec = tg.closest("#aStEditTop") && typeof animStyleOf(P) === "object" ? animStyleOf(P) : null;
        const r = await openAnimStyleEditor({ spec: curSpec, ratio: P.settings.ratio, S });
        if (!r) return;
        if (r.deleted) {
          const fallback = findAnimStyle("p:modern");
          if (fallback) setAnimProjectStyle(P, fallback);
          save(); return stTopic(body);
        }
        setAnimProjectStyle(P, r); save(); stTopic(body);
        toast(`«${r.name}» uslubi saqlandi va tanlandi`);
        return;
      }
      const r = tg.closest("#tRatio button"); if (r) { P.settings.ratio = r.dataset.v; $$("#tRatio button").forEach(b => b.classList.toggle("on", b === r)); save(); }
      if (tg.closest("#hAdd")) { P.heroes.push({ name: "", look: "" }); heroes(); save(); }
      const hp = tg.closest("[data-hpic]");
      if (hp) {
        const i = +hp.dataset.hpic;
        try {
          const [f] = await turon.media.import(P.id, "image", false); if (!f) return;
          P.heroes[i].image = f.url; heroes(); save();
          const ta = $(`[data-hl="${i}"]`); if (ta) { ta.value = "Rasm tasvirlanmoqda…"; ta.disabled = true; }
          const m = models(S()), look = await turon.ai.describe({ model: m.text, url: f.url, style: P.style });
          P.heroes[i].look = look; if (!P.heroes[i].name) P.heroes[i].name = "Qahramon " + (i + 1); heroes(); save(); toast("Qahramon tasvirlandi");
        } catch (er) { heroes(); toast(errorText(er), true); }
      }
      const hd = tg.closest("[data-hd]"); if (hd) { P.heroes.splice(+hd.dataset.hd, 1); heroes(); save(); }
      const hg = tg.closest("[data-hgen]");
      if (hg) {
        const i = +hg.dataset.hgen, h = P.heroes[i];
        if (!h) return;
        const prompt = `${P.style ? P.style + ". " : ""}Character design portrait of ${h.look || h.name || "main character"}, clean simple background, centered, no text, no letters, no watermark`;
        await openImageStudio({
          project: P,
          ratio: P.settings.ratio === "9:16" ? "9:16" : "16:9",
          settings: S,
          noPatch: true,
          title: `Qahramon rasmi · ${h.name || (i + 1)}`,
          jobs: [{ index: i, label: h.name || `Qahramon ${i + 1}`, prompt, name: `qahramon-${i + 1}`, hasImage: false, image: h.image }],
          onEach: (_, url) => { P.heroes[i].image = url; save(); },
          onDone: () => heroes()
        });
      }
      const id = tg.closest("[data-idea]"); if (id) { P.settings.subject = id.dataset.idea; $("#tSub").value = id.dataset.idea; save(); }
      if (tg.closest("#tIdeas")) {
        const b = tg.closest("#tIdeas"); b.innerHTML = '<span class="spin"></span>';
        try {
          const txt = await turon.ai.text({ ...textModel(S()), json: true, prompt: `${P.tpl.rules.slice(0, 1800)}\n\nSuggest 5 strong, clickable YouTube video topics for this channel direction${P.settings.subject ? ` close to: "${P.settings.subject}"` : ""}. Language: ${langName(P.settings.lang)}. Return JSON {"ideas":["...","...","...","...","..."]}` });
          $("#ideas").innerHTML = (JSONof(txt).ideas || []).map(x => `<button class="chip" data-idea="${esc(x)}">${esc(x)}</button>`).join("");
        } catch (er) { toast(errorText(er), true); }
        b.innerHTML = icon("sparkle") + " 5 ta g'oya";
      }
    };
  }

  /* ---------- 2. Ssenariy ---------- */
  function stScript(body) {
    const nLines = Math.round(P.settings.minutes * 60 / 4.2);
    body.innerHTML = `<div class="qpage"><div class="box gen-box" style="max-width:none;padding:18px">
      <div class="row" style="justify-content:space-between;width:100%"><div style="text-align:left"><b>Mavzu:</b> ${esc(P.settings.subject || "— (1-qadamda yozing)")}<br><span class="faint">~${P.settings.minutes} daqiqa · taxminan ${nLines} ta kadr · ${esc(langName(P.settings.lang))}</span></div>
        <div class="row"><button class="btn" id="cHook" ${allLines(P).length ? "" : "hidden"}>${icon("zoomIn")} Kuchli boshlanish (3 variant)</button><button class="btn" id="cExt">${icon("ext")} Tashqi AI orqali</button><button class="btn gold" id="cGen">${icon("sparkle")} Ssenariy yozish</button></div></div>
      <div class="err-msg" id="cErr"></div></div>

      <div id="scenes"></div></div>${foot("topic", "voice")}`;
    const prompt = () => `${P.tpl.rules}\n\nVIDEO TOPIC: ${P.settings.subject}\nLANGUAGE of all spoken text and scene titles: ${langName(P.settings.lang)}.\nLENGTH: about ${P.settings.minutes} minutes ≈ ${nLines} short spoken lines in total. Each line is ONE frame (one picture).\nSplit into scenes (chapters) following the structure rules above. Do not write stage directions or symbols in lines — only words that are spoken.\n${QUALITY}\nReturn only JSON: {"title":"...","scenes":[{"title":"...","lines":["...","..."]}]}`;
    const render = () => {
      $("#scenes").innerHTML = P.scenes.map((sc, i) => `<div class="box scene-box"><div class="row"><span class="qnum">${i + 1}</span><input class="input grow" data-st="${i}" value="${esc(sc.title)}" placeholder="Bo'lim nomi (ekranda chiqadi, o'qilmaydi)"><span class="faint">${sc.lines.length} kadr</span></div>
        <textarea class="input" data-sl="${i}" rows="${Math.min(14, sc.lines.length + 1)}" placeholder="Har bir qator — bitta kadr">${esc(sc.lines.map(l => l.text).join("\n"))}</textarea></div>`).join("") || '<div class="empty-state box"><h3>Ssenariy yo\'q</h3><p>"Ssenariy yozish" ni bosing yoki ChatGPT javobini qo\'ying.</p></div>';
      $("#footMsg").textContent = P.scenes.length ? `${allLines(P).length} ta kadr` : "";
    };
    // Ssenariy importi: avval BUTUN javob tekshiriladi ({} yoki bo'sh sahnalar — xato, eski ssenariy/rasm/ovoz joyida qoladi),
    // keyin natija bitta amal bilan qo'llanadi. Kadrlar matni bo'yicha eski kadrga bog'lanadi (rasm/ovoz boshqa kadrga o'tmaydi).
    const apply = txt => {
      const scenes = parseScript(JSONof(txt));
      const j = JSONof(txt), old = allLines(P).map(x => x.ln);
      const rb = rebind(old, scenes.flatMap(s => s.lines), { key: x => x.text, media: LINE_MEDIA });
      let k = 0; const next = scenes.map(s => ({ title: s.title, lines: s.lines.map(() => rb.list[k++]) }));
      confirmReplace("kadr", old.length, rb.list.length, rb);
      P.scenes = next; keepDetached(P, rb.detached);
      if (j.title && P.name === topicOf(P.template, P.topic)?.name) { P.name = String(j.title); $("#sName").value = P.name; }
      save(); render(); toast(allLines(P).length + " ta kadr tayyor" + (rebindMsg(rb) ? ". " + rebindMsg(rb) : ""), !!rb.lost); const hb = $("#cHook"); if (hb) hb.hidden = false;
    };
    render();
    body.oninput = e => {
      const tg = e.target;
      if (tg.dataset.st) { P.scenes[+tg.dataset.st].title = tg.value; save(); }
      if (tg.dataset.sl) { const sc = P.scenes[+tg.dataset.sl]; sc.lines = editLines(sc.lines, tg.value.split("\n").map(s => s.trim()).filter(Boolean)); save(); $("#footMsg").textContent = `${allLines(P).length} ta kadr`; }
    };
    body.onclick = async e => {
      const tg = e.target;
      if (tg.closest("#cHook")) {
        const b = tg.closest("#cHook"), first = P.scenes[0]?.lines.slice(0, 3).map(l => l.text) || []; b.disabled = true; b.innerHTML = '<span class="spin"></span> Yozilmoqda…';
        try {
          const j = JSONof(await turon.ai.text({ ...textModel(S()), json: true, temperature: .9, prompt: `You are a top YouTube scriptwriter. Rewrite ONLY the opening of this video so viewers cannot stop watching.\nVIDEO TOPIC: ${P.settings.subject}\nLANGUAGE: ${langName(P.settings.lang)}\nCURRENT OPENING:\n${first.join("\n")}\nNEXT LINES (for context):\n${allLines(P).slice(3, 10).map(x => x.ln.text).join("\n")}\nWrite 3 different openings, each exactly ${first.length} short spoken lines that flow into the next lines: 1) a shocking fact, 2) a bold question, 3) a dramatic moment in the middle of the action. No greetings.\nReturn only JSON {"hooks":[{"kind":"...","lines":["..."]}]}` }));
          const hooks = (j.hooks || []).filter(h => Array.isArray(h.lines) && h.lines.length).slice(0, 3);
          if (!hooks.length) throw new Error("AI variant qaytarmadi");
          const v = await modal(`<h3>Kuchli boshlanish</h3><p class="muted">Birini tanlang — ssenariyning birinchi ${first.length} qatori shu bilan almashadi.</p>${hooks.map((h, i) => `<label class="hook-opt"><input type="radio" name="hk" value="${i}" ${i ? "" : "checked"}><span><b>${esc(["Hayratli fakt", "Keskin savol", "Voqea o'rtasidan"][i] || h.kind || "")}</b>${h.lines.map(x => `<br>${esc(x)}`).join("")}</span></label>`).join("")}`, [{ v: "cancel", l: "Bekor", cls: "ghost" }, { v: "ok", l: "Shuni qo'yish", cls: "gold" }]);
          if (v === "ok") { const k = +(document.querySelector('input[name="hk"]:checked')?.value || 0), h = hooks[k]; const sc = P.scenes[0];
            sc.lines.splice(0, first.length, ...h.lines.map(x => ({ id: newId(), text: String(x).trim(), prompt: "", image: null, clip: null }))); save(); render(); toast("Boshlanish yangilandi — rasm va ovozni shu qatorlar uchun qayta yarating"); }
        } catch (er) { $("#cErr").textContent = errorText(er); }
        b.disabled = false; b.innerHTML = icon("zoomIn") + " Kuchli boshlanish (3 variant)";
      }
      if (tg.closest("#cExt")) { if (!P.settings.subject.trim()) return toast("Avval mavzuni yozing", true); externalAI({ title: "Ssenariyni tashqi AI'da yozish", blocks: [{ label: "Ssenariy", text: prompt() }], placeholder: "AI javobini (JSON) shu yerga qo'ying", apply: txt => { apply(txt); return true; } }); }
      if (tg.closest("#cGen")) {
        if (!P.settings.subject.trim()) { toast("Avval mavzuni yozing", true); return; }
        const b = tg.closest("#cGen"); b.disabled = true; b.innerHTML = '<span class="spin"></span> Yozilmoqda…'; $("#cErr").textContent = "";
        try { apply(await turon.ai.text({ ...textModel(S()), json: true, temperature: .8, prompt: prompt() })); } catch (er) { $("#cErr").textContent = errorText(er); }
        b.disabled = false; b.innerHTML = icon("sparkle") + " Ssenariy yozish";
      }
    };
  }

  /* ---------- 3. Ovoz ---------- */
  function stVoice(body) {
    let busy = false; const ctxA = new AudioContext(); let src = null;
    const play = async c => { try { src?.stop(); const b = await loadBuffer(c.url); src = ctxA.createBufferSource(); src.buffer = b; src.connect(ctxA.destination); src.start(0, c.off || 0, c.dur); } catch (er) { toast(errorText(er), true); } };
    const render = () => {
      const L = allLines(P), have = L.filter(x => x.ln.clip).length;
      body.innerHTML = `<div class="qpage"><div class="box voice-top"><div class="field"><label>Ovoz manbai</label><div class="seg" id="vM">
        <button data-v="single" class="${P.voice.mode === "single" ? "on" : ""}">${icon("mic")} Tayyor ovoz (avto kesish)</button><button data-v="gemini" class="${P.voice.mode === "gemini" ? "on" : ""}">${icon("sparkle")} Gemini ovozi</button><button data-v="none" class="${P.voice.mode === "none" ? "on" : ""}">${icon("volX")} Ovozsiz</button></div></div>
        <span class="muted">${have}/${L.length} kadrda ovoz</span></div>
        ${P.voice.mode === "single" ? `<div class="box stack" style="margin:12px 0"><b>1. Matnni nusxalang → istalgan dasturda o'qib yozdiring (gaplar orasida qisqa pauza)</b>
          <div class="row"><button class="btn" id="vCopy">${icon("copy")} Matnni nusxalash</button><button class="btn gold" id="vImp">${icon("upload")} 2. Audio import</button>${P.voice.single ? `<span class="muted">${esc(P.voice.single.name)} · ${fmt(P.voice.single.dur)}</span><button class="btn sm" id="vRecut">${icon("refresh")} Qayta kesish</button>` : ""}</div>
          <p class="faint" style="margin:0">Dastur ovozni pauzalar bo'yicha kadrlarga o'zi bo'ladi — har qanday tilda.</p></div>` : ""}
        ${P.voice.mode === "gemini" ? `<div class="box stack" style="margin:12px 0"><div class="row"><label class="lbl-sm">Ovoz</label><select class="input" id="vName" style="width:240px">${VOICES.map(([n, d]) => `<option value="${n}" ${P.voice.name === n ? "selected" : ""}>${n.startsWith("az:") ? d : n + " — " + d}</option>`).join("")}</select>
          <button class="btn gold" id="vGen">${icon("sparkle")} Yetishmaganlarini yaratish</button></div><div class="err-msg" id="vErr"></div></div>` : ""}
        <div class="box"><div class="vlines">${L.map((x, n) => `<div class="vline"><span class="qnum">${n + 1}</span><span class="vtext">${esc(x.ln.text)}</span><span class="vdur">${x.ln.clip ? fmt(x.ln.clip.dur) : '<span class="faint">—</span>'}</span>
          <button class="icon-btn sm" data-vp="${n}" ${x.ln.clip ? "" : "disabled"}>${icon("play")}</button></div>`).join("")}</div></div></div>${foot("script", "frames")}`;
      body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); });
    };
    const cut = async () => {
      const L = allLines(P), b = $("#vImp"); if (b) { b.disabled = true; b.innerHTML = `<span class="spin"></span> Gaplarga bo'linmoqda…`; }
      try {
        const r = await cutVoice(P.voice.single.url, L.map(x => x.ln.text), P.settings.lang, txt => { const e = $("#vImp"); if (e) e.innerHTML = '<span class="spin"></span> ' + txt; });
        const studioAudio = P.aistudio && L.every(({ ln }) => !!ln.studioVisual);
        L.forEach((x, n) => { x.ln.clip = { url: P.voice.single.url, off: r.segs[n].off, dur: r.segs[n].dur, cont: r.exact || studioAudio }; });
        P.voice.single.dur = r.total || P.voice.single.dur; P.voice.single.exact = r.exact;
        save(); render(); toast(r.exact ? `${L.length} ta gap aniq bo'lindi — subtitr va rasmlar ovoz bilan bir vaqtda` : r.note, !r.exact);
        if (r.exact && r.note) toast(r.note);
      } catch (er) { render(); toast(errorText(er), true); }
    };
    render();
    body.onchange = e => { if (e.target.id === "vName") { P.voice.name = e.target.value; save(); } };
    body.onclick = async e => {
      const tg = e.target, L = allLines(P);
      const m = tg.closest("#vM button"); if (m) { P.voice.mode = m.dataset.v; save(); render(); return; }
      if (tg.closest("#vCopy")) copyText(L.map(x => x.ln.text).join("\n"));
      if (tg.closest("#vImp")) { try { const [f] = await turon.media.import(P.id, "audio", false); if (!f) return; P.voice.single = { url: f.url, name: f.name, dur: await durationOf(f.url) }; await cut(); } catch (er) { toast(errorText(er), true); } }
      if (tg.closest("#vRecut")) cut();
      const vp = tg.closest("[data-vp]"); if (vp) play(L[+vp.dataset.vp].ln.clip);
      if (tg.closest("#vGen") && !busy) {
        busy = true; const b = tg.closest("#vGen"), todo = L.filter(x => !x.ln.clip);
        try { for (const [n, x] of todo.entries()) { b.innerHTML = `<span class="spin"></span> ${n + 1}/${todo.length}`; const r = await turon.ai.tts({ model: models(S()).tts, text: x.ln.text, voice: P.voice.name, style: `Narrate like a documentary storyteller, in ${langName(P.settings.lang)}`, projectId: P.id, name: "k" + n }); x.ln.clip = { url: r.url, off: 0, dur: r.duration }; save(); } render(); }
        catch (er) { render(); const v = $("#vErr"); if (v) v.textContent = errorText(er); }
        busy = false;
      }
    };
    return () => { try { src?.stop(); ctxA.close(); } catch {} };
  }

  /* ---------- 4. Kadrlar ---------- */
  // Promptlarni dastur ichida yozish jarayoni (qadamlar almashsa ham davom etadi)
  const gen = { running: false, done: 0, total: 0, cancel: false, err: "", token: 0, phase: "" };
  const NO_TEXT = "no text, no letters, no words, no captions, no titles, no signs, no watermark";
  const withNoText = p => /no text/i.test(p) ? p : p.replace(/[.\s]+$/, "") + ", " + NO_TEXT;
  function stFrames(body) {
    if (P.aistudio) return stAnim(body, { P, save, go, foot, S, allLines });
    let target = allLines(P).findIndex(x => !x.ln.image), alive = true;
    const genBtn = () => gen.running
      ? `<button class="btn sm gold busy" id="fPrompts" title="Bekor qilish uchun bosing"><span class="spin"></span> ${gen.phase || "Promptlar yozilmoqda…"} ${gen.done}/${gen.total}</button>`
      : `<button class="btn sm ${allLines(P).some(x => x.ln.prompt) ? "ghost" : "gold"}" id="fPrompts">${icon("sparkle")} Promptlarni yozish</button>`;
    const render = () => {
      if (!alive) return;
      const L = allLines(P), withP = L.filter(x => x.ln.prompt).length, withI = L.filter(x => x.ln.image).length;
      body.innerHTML = `<div class="qpage"><div class="qtools"><div><b>${withI}/${L.length} rasm</b> <span class="faint">· prompt: ${withP}/${L.length}</span></div>
        <div class="row wrap">${genBtn()}<button class="btn sm ${withP && withI < L.length ? "gold" : "ghost"}" id="fGen">${icon("sparkle")} Rasm yaratish</button><button class="btn sm ghost" id="fCopy" title="Barcha promptlarni nusxalash">${icon("copy")} Promptlarni nusxalash</button><button class="btn sm ghost" id="fFiles">${icon("image")} ${P.animated ? "Rasm/video" : "Rasmlarni tanlash"}</button>${P.animated ? `<button class="btn sm ${withI && L.some(x => x.ln.image && !x.ln.video) ? "gold" : "ghost"}" id="fAnim">${icon("film")} Jonlantirish · ${L.filter(x => x.ln.video).length}/${L.length}</button>` : ""}</div></div>
        ${gen.running ? `<div class="progress sm" style="margin:-4px 0 12px"><i style="width:${gen.total ? Math.round(gen.done / gen.total * 100) : 0}%"></i></div>` : ""}
        <div class="err-msg" id="fErr">${esc(gen.err)}</div>
        <div class="frame-grid">${L.map((x, n) => `<div class="fcard${n === target ? " target" : ""}" data-fi="${n}"><div class="fimg">${x.ln.video ? `<video src="${esc(x.ln.video)}" muted loop preload="metadata" onmouseenter="this.play()" onmouseleave="this.pause()"></video><i class="vid-badge">${icon("film")}</i>` : x.ln.image ? `<img src="${esc(x.ln.image)}" alt="">` : `<span>${n + 1}</span>`}<div class="fcard-btns"><button type="button" class="btn xs" data-fone="${n}" title="Shu kadrga dastur ichida rasm yaratish (Flow / AI)">${icon("sparkle")}</button><button type="button" class="btn xs" data-fcp="${n}" title="Promptni nusxalash">${icon("copy")}</button>${x.ln.image ? `<button type="button" class="btn xs" data-frm="${n}" title="Rasmni olib tashlash">${icon("x")}</button>` : ""}</div></div>
          <div class="fmeta"><b>${n + 1}.</b> ${esc(x.ln.text)}</div><div class="fprompt${x.ln.prompt ? " has" : ""}" title="${esc(x.ln.prompt)}">${esc(x.ln.prompt || "prompt yo'q")}</div></div>`).join("")}</div></div>${foot(P.ready ? "audio" : "voice", "montage", "Montajga o'tish")}`;
      body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); });
      paintIcons(body);
      renderFlowRunLine(body.querySelector(".qpage"), {
        project: P,
        onOpen: () => openFramesStudio(null)
      });
    };
    async function openFramesStudio(onlyIdx = null) {
      const L = allLines(P);
      if (!L.length) return toast("Avval ssenariy qatorlarini kiriting", true);
      const ratio = P.settings.ratio === "9:16" ? "9:16" : "16:9";
      const targetList = onlyIdx != null
        ? [{ n: onlyIdx, x: L[onlyIdx] }].filter(it => it.x)
        : L.map((x, n) => ({ n, x }));
      const jobs = targetList.map(({ n, x }) => ({
        index: n,
        label: `${n + 1}-kadr: ${String(x.ln.text || "").slice(0, 40)}`,
        prompt: withNoText(x.ln.prompt || `${P.style ? P.style + ". " : ""}${x.ln.text || ""}`),
        name: `kadr-${n + 1}`,
        hasImage: onlyIdx != null ? false : !!(x.ln.image || x.ln.video),
        image: x.ln.image || null,
        ratio
      }));
      await openImageStudio({
        project: P,
        ratio,
        settings: S,
        title: onlyIdx != null ? `${onlyIdx + 1}-kadr uchun rasm` : "Rasmlar yaratish · Dastur ichida",
        subtitle: P.template === "stickman" ? "Stickman Story" : "",
        jobs,
        onEach: (idx, url) => {
          const allL = allLines(P);
          if (!allL[idx]) return;
          allL[idx].ln.image = url;
          save();
          const cardImg = body.querySelector(`.fcard[data-fi="${idx}"] .fimg`);
          if (cardImg) {
            cardImg.innerHTML = `<img src="${esc(url)}" alt=""><div class="fcard-btns"><button type="button" class="btn xs" data-fone="${idx}" title="Shu kadrga dastur ichida rasm yaratish">${icon("sparkle")}</button><button type="button" class="btn xs" data-fcp="${idx}" title="Promptni nusxalash">${icon("copy")}</button><button type="button" class="btn xs" data-frm="${idx}" title="Rasmni olib tashlash">${icon("x")}</button></div>`;
            paintIcons(cardImg);
          }
        },
        onDone: () => {
          target = allLines(P).findIndex(x => !x.ln.image);
          render();
        }
      });
    }
    gen.onChange = render;
    render();
    body.onclick = async e => {
      const tg = e.target, L = allLines(P);
      const rm = tg.closest("[data-frm]"); if (rm) { const ln = L[+rm.dataset.frm].ln; if (ln.video) delete ln.video; else ln.image = null; save(); render(); return; }
      const fone = tg.closest("[data-fone]"); if (fone) { return openFramesStudio(+fone.dataset.fone); }
      const fcp = tg.closest("[data-fcp]"); if (fcp) { const x = L[+fcp.dataset.fcp]; if (x) copyText(withNoText(x.ln.prompt || `${P.style ? P.style + ". " : ""}${x.ln.text || ""}`)); return; }
      if (tg.closest("#fAnim")) return animateFrames();
      const fi = tg.closest("[data-fi]"); if (fi) { target = +fi.dataset.fi; body.querySelectorAll(".fcard").forEach(c => c.classList.toggle("target", +c.dataset.fi === target)); }
      if (tg.closest("#fCopy")) { copyText(L.map((x, n) => `${n + 1}. ${withNoText(x.ln.prompt || `${P.style ? P.style + ". " : ""}${x.ln.text || ""}`)}`).join("\n\n")); return; }
      if (tg.closest("#fGen")) { return openFramesStudio(null); }
      if (tg.closest("#fFiles")) {
        try {
          const files = await turon.media.import(P.id, P.animated ? "visual" : "image", true);
          if (!files.length) return;
          // raqamli fayllar kadr raqamiga; takror/chegaradan tashqari raqam jim qo'yilmaydi — hisobot ko'rsatiladi
          const r = bulkAssign(files, L.length, { start: target >= 0 ? target : 0 }); let replaced = 0;
          r.assign.forEach(({ idx, file }) => { const ln = L[idx].ln; if (ln.image || ln.video) replaced++; if (/\.(mp4|webm|mov|m4v)$/i.test(file.name || file.url)) ln.video = file.url; else { ln.image = file.url; delete ln.video; } });
          save(); target = allLines(P).findIndex(x => !x.ln.image); render(); const rep = bulkReport(r, replaced); toast(rep.text, rep.problem);
        } catch (er) { toast(errorText(er), true); }
      }
      if (tg.closest("#fPrompts")) {
        if (gen.running) { if (await confirmBox("Promptlar yozilmoqda", `${gen.done}/${gen.total} tayyor. Jarayonni to'xtatasizmi? Yozilganlari saqlanib qoladi.`, "To'xtatish", true)) { gen.cancel = true; gen.token++; gen.running = false; gen.phase = ""; gen.onChange?.(); toast("To'xtatildi — yozilganlari saqlandi"); } return; }
        const how = await modal(`<h3>Promptlarni yozish</h3><p class="muted">${L.length} ta kadr uchun rasm promptlari.</p>
          <div class="pw-choice"><button class="pw-big" data-mv="out">${icon("ext")}<b>Tashqarida yozish</b><span>ChatGPT, Claude yoki Gemini saytida — kalit kerak emas</span></button>
          <button class="pw-big" data-mv="in">${icon("sparkle")}<b>Ichkarida yozish</b><span>Dastur o'zi yozadi (Sozlamalardagi API kalit bilan)</span></button></div>`, [{ v: "cancel", l: t("Bekor qilish"), cls: "ghost" }]);
        if (how === "out") return outsidePrompts();
        if (how === "in") return insidePrompts();
      }
    };
    // Ko'rsatma (ichki va tashqi AI uchun bir xil qoidalar)
    // Ko'rsatma: uslub + davr/joy qulfi + qahramon/joy pasportlari + "rasmda matn yo'q"
    function bibleText() {
      const b = P.bible || {}, heroes = [...P.heroes.filter(h => h.look).map(h => `${h.name}: ${h.look}`), ...(b.characters || []).filter(c => !P.heroes.some(h => h.name === c.name)).map(c => `${c.name}: ${c.look}`)];
      return (b.setting ? `SETTING LOCK (put this exact place and era into EVERY prompt, never drift to another country or century): ${b.setting}\n` : "") +
        (heroes.length ? "CHARACTER PASSPORTS (copy word for word whenever the character appears):\n" + heroes.join("\n") + "\n" : "") +
        ((b.places || []).length ? "PLACE PASSPORTS (copy when the place appears):\n" + b.places.map(p => `${p.name}: ${p.look}`).join("\n") + "\n" : "");
    }
    const RULES = `RULES FOR EVERY PROMPT:
- Start with the VISUAL STYLE text, then describe the concrete scene of THIS line: who, doing what, where, when, camera angle, light, mood.
- The picture must match the video topic and its real historical place and time (country, region, years, people's ethnicity, clothing, architecture, tools and transport of that era). Never use modern or foreign (for example American or European) settings unless the line says so.
- STRICT ERA ACCURACY (most important for realistic styles): never mix the past and the present. In a historical scene show ONLY things that existed in that exact year — no modern cars, trucks, asphalt roads, power lines, phones, plastic, modern clothes, glasses, watches or buildings. If the line is about today, show only today. When the line compares past and present, choose one era per frame and say it explicitly ("in 1939", "today").
- For realistic or photographic styles describe it as an authentic photograph or film still OF THAT YEAR (for example "1939 black-and-white documentary photograph" or "period-accurate 1930s film still").
- NEVER put any written text into the picture: no titles, no captions, no subtitles, no labels, no signs, no letters, no numbers. Do not copy the spoken line or the chapter title into the image.
- End every prompt with: "${NO_TEXT}".
- Consecutive frames should feel like one film: keep the same characters and places consistent, vary the shot (wide, medium, close-up).`;
    function promptReq(L, i, chunk, json) {
      return `${P.tpl.imgRules}\n\nVISUAL STYLE (start every prompt with it): ${P.style}\nVIDEO TOPIC: ${P.settings.subject}. Spoken language of the video: ${langName(P.settings.lang)}. Aspect ratio ${P.settings.ratio}.\n${bibleText() || "First silently decide the exact real place and era of this story from the topic and lines, and use it in every prompt.\n"}${RULES}\n\nWrite one English image prompt for each numbered frame line below (frames ${i + 1}-${i + chunk.length}). The chapter name in brackets is only context, never draw it:\n${chunk.map((x, k) => `${i + k + 1}. ${P.scenes[x.s].title ? `(chapter: ${P.scenes[x.s].title}) ` : ""}${x.ln.text}`).join("\n")}\n` +
        (json ? `Return only JSON {"prompts":[{"n":${i + 1},"prompt":"..."}]}` : `Answer ONLY with the ${chunk.length} prompts as plain text, one per line, each line starting with its frame number like "${i + 1}. ...". No markdown, no headings, no extra text.`);
    }
    // 1-bosqich (FlowCraft: "Personajlar, joylar va narsalar aniqlanmoqda"): davr, joy, qahramonlar, joylar
    async function makeBible(L) {
      const script = L.map((x, n) => `${n + 1}. ${x.ln.text}`).join("\n").slice(0, 14000);
      const txt = await turon.ai.text({ ...textModel(S()), json: true, temperature: .3, prompt: `You prepare a visual bible for an illustrated YouTube video.\nVIDEO TOPIC: ${P.settings.subject}\nVISUAL STYLE: ${P.style}\nSCRIPT (language: ${langName(P.settings.lang)}):\n${script}\n\nReturn only JSON {"setting":"one English sentence with the exact real place(s), country, years or era, people, typical clothing, architecture and technology of that time","characters":[{"name":"...","look":"35-50 English words: body, face, hair, age, clothing with colors, in the visual style"}],"places":[{"name":"...","look":"20-35 English words"}]}\nInclude only recurring characters and places (max 6 each). Be historically accurate for the topic.` });
      const j = JSONof(txt); P.bible = { ...(P.bible?.locked ? { setting: P.bible.setting, settingUz: P.bible.settingUz, locked: true } : { setting: String(j.setting || "").trim() }), characters: (j.characters || []).slice(0, 6), places: (j.places || []).slice(0, 6) }; save();
    }
    // Javobni o'qish: JSON yoki "12. prompt" qatorlari (markdown belgilari, "12\." kabi yozuvlar ham)
    function readAnswer(txt, L) {
      let n = 0;
      try { const j = JSONof(txt); (j.prompts || []).forEach(p => { const x = L[(+p.n) - 1]; if (x && p.prompt) { x.ln.prompt = String(p.prompt).trim(); n++; } }); if (n) return n; } catch {}
      let cur = null;
      String(txt).replace(/\r/g, "").split("\n").forEach(raw => {
        const line = raw.replace(/\\([.)\-*_#:\[\]])/g, "$1").replace(/^\s*[-•>]\s+/, "");
        const m = /^\s*(?:\*\*|__)?(?:frame\s*|kadr\s*|#\s*)?(\d{1,4})\s*[.):\-–]\s*(?:\*\*|__)?\s*(.+)$/i.exec(line);
        if (m && L[+m[1] - 1]) { if (cur) cur.ln.prompt = withNoText(cur.ln.prompt); cur = L[+m[1] - 1]; cur.ln.prompt = m[2].replace(/\*\*|__/g, "").replace(/^["“]|["”]$/g, "").trim(); n++; }
        else if (cur && line.trim() && !/^\s*```/.test(line)) cur.ln.prompt += " " + line.replace(/\*\*|__/g, "").trim();
      });
      if (cur) cur.ln.prompt = withNoText(cur.ln.prompt);
      return n;
    }
    async function outsidePrompts() {
      const L = allLines(P), SZ = 100, blocks = [];
      for (let i = 0; i < L.length; i += SZ) blocks.push({ label: `${i + 1}–${Math.min(L.length, i + SZ)}`, text: promptReq(L, i, L.slice(i, i + SZ), false) });
      await externalAI({ title: "Promptlarni tashqarida yozish", blocks, placeholder: "AI javobini shu yerga qo'ying (1. ... 2. ...) — promptlar darhol kadrlarga tushadi",
        apply: txt => { const n = readAnswer(txt, allLines(P)); if (n) { save(); render(); } return n || "Javobdan prompt topilmadi. Har bir qator raqam bilan boshlansin: 1. ..."; },
        done: () => allLines(P).every(x => x.ln.prompt) });
      render();
    }
    // Rasmlarni jonlantirish: Google Veo (rasm → 5–8 soniyalik animatsion video), ketma-ket
    async function animateFrames() {
      const L = allLines(P), jobs = L.map((x, n) => ({ n, x })).filter(j => j.x.ln.image && !j.x.ln.video);
      if (!jobs.length) return toast(L.some(x => x.ln.image) ? "Hamma kadr jonlantirilgan" : "Avval rasmlarni qo'ying", !L.some(x => x.ln.image));
      if (!await confirmBox("Rasmlarni jonlantirish", `${jobs.length} ta rasm Google Veo orqali qisqa animatsion videoga aylantiriladi (Sozlamalardagi Gemini kaliti bilan; Veo pullik bo'lishi mumkin, har biri 1–3 daqiqa). Boshlaymizmi?`, "Boshlash")) return;
      const m = $("#modal"), card = $("#modalCard"); let stop = false, ok = 0, fail = 0, last = "";
      card.innerHTML = `<h3>Kadrlar jonlantirilmoqda</h3><p class="muted" id="vaStep">0/${jobs.length}</p><div class="progress"><i id="vaBar"></i></div><p class="faint" id="vaErr" style="font-size:12px"></p><div class="modal-actions"><button class="btn ghost" id="vaStop">${icon("x")} To'xtatish</button></div>`;
      m.hidden = false; m.onclick = null; $("#vaStop").onclick = () => { stop = true; $("#vaStep").textContent = "Joriy video tugagach to'xtaydi…"; };
      for (const [i, j] of jobs.entries()) {
        if (stop) break;
        $("#vaStep").textContent = `${i + 1}/${jobs.length} — ${j.n + 1}-kadr`;
        try {
          const r = await turon.ai.video({ model: models(S()).video, imageUrl: j.x.ln.image, ratio: P.settings.ratio, projectId: P.id, name: `anim-${j.n + 1}`,
            prompt: `Animate this exact picture as a short shot of an animated film. ${j.x.ln.prompt || j.x.ln.text}. Natural character movement and facial expression, gentle cinematic camera motion, keep the same art style and characters, no text, no subtitles.` });
          j.x.ln.video = r.url; ok++; save();
        } catch (er) { fail++; last = errorText(er); const e = $("#vaErr"); if (e) e.textContent = last; if (/kalit|key|quota|kvota|billing|403|401|429/i.test(last)) break; }
        const b = $("#vaBar"); if (b) b.style.width = Math.round((i + 1) / jobs.length * 100) + "%";
      }
      m.hidden = true; render();
      toast(fail ? `${ok} ta jonlantirildi, ${fail} ta xato: ${last}` : `${ok} ta kadr jonlantirildi`, !!fail);
    }
    async function insidePrompts() {
      if (gen.running) return;
      const L = allLines(P), my = ++gen.token, live = () => gen.token === my;
      Object.assign(gen, { running: true, done: 0, total: L.length, cancel: false, err: "", phase: "Davr, joy va qahramonlar aniqlanmoqda…" }); gen.onChange?.();
      try {
        await makeBible(L); if (!live()) return;
        gen.phase = "Promptlar yozilmoqda…"; gen.onChange?.();
        for (let i = 0; i < L.length; i += 20) {
          const chunk = L.slice(i, i + 20);
          const txt = await turon.ai.text({ ...textModel(S()), json: true, temperature: .6, prompt: promptReq(L, i, chunk, true) });
          if (!live()) return;
          (JSONof(txt).prompts || []).forEach(p => { const x = L[(+p.n) - 1]; if (x && p.prompt) x.ln.prompt = withNoText(String(p.prompt).trim()); });
          gen.done = Math.min(L.length, i + chunk.length); save(); gen.onChange?.();
        }
        toast("Promptlar yozildi");
      } catch (er) { if (live()) gen.err = errorText(er); }
      if (live()) { gen.running = false; gen.phase = ""; gen.onChange?.(); }
    }
    return () => { alive = false; gen.onChange = null; };
  }

  /* ---------- 5. Montaj (FlowCraft montaji, Turon Gold ko'rinishida) ---------- */
  function stMontage(body) {
    body.innerHTML = `<div class="studio-loading"><span class="spin"></span> Yuklanmoqda…</div>`;
    let alive = true, stop = () => {};
    loadFont("Montserrat").then(() => { if (alive) stop = mountMontage(body); }).catch(er => { body.innerHTML = `<div class="empty-state box"><h3>${esc(errorText(er))}</h3></div>`; });
    return () => { alive = false; stop(); };
  }
  function mountMontage(body) {
    const L = ensureLook(P), res = new Resources(() => { if (!playing) draw(); });
    let stkCat = "panda", stkKind = "live", stkSel = 0, stkText = "OBUNA BO'LING";
    let plan = storyPlan(P), tNow = Math.min(.5, plan.total), playing = false, raf = 0, wall0 = 0, t0 = 0, actx = null, srcs = [], tab = "ai", curK = -1, prevAudio = null, scope = "one", aiBusy = false;

    const RAIL = [["ai", "sparkle", "AI montaj"], "-", ["frame", "film", "Kadr"], ["motion", "zoomIn", "Harakat"], ["trans", "trans", "O'tish"], ["filter", "bg", "Filtr"], ["overlay", "eye", "Overlay"], ["subs", "font", "Subtitr"], ["stk", "sticker", "Stikerlar"], ["subbtn", "youtube", "Obuna"], "-", ["music", "music", "Musiqa"], ["sfx", "sfx", "Ovoz effekt"], ["brand", "broadcast", "Brend"]];
    const TITLES = { ai: ["AI montaj", "AI har bir kadrni mazmuniga qarab montaj qiladi — oddiy slayd-shou bo'lib qolmaydi"], frame: ["Kadr", "Tanlangan kadr: rasm va kadrga matn"], motion: ["Harakat", "Kamera harakati"], trans: ["O'tish", "Kadrlar orasidagi o'tish"], filter: ["Filtr va sozlash", "Butun videoning rangi"], overlay: ["Overlay", "Kino effektlari — bir nechtasini yoqish mumkin"], subs: ["Subtitr", "Diktor gapi ekranda"], music: ["Musiqa", "Diktor gapirganda musiqa o'zi pasayadi"], sfx: ["Ovoz effektlari", "O'tishlar va kadrlardagi ovozlar"], stk: ["Stikerlar", "Turon Gold animatsiyali stikerlari — kadrga qo'shing"], subbtn: ["Obuna tugmasi", "Animatsiyali «Obuna bo'ling» — kursor bosadi, qo'ng'iroqcha jiringlaydi"], brand: ["Brend", "Kanal nomi va logo"], export: ["Eksport", "Tayyor MP4"] };
    const sw = (key, on, label) => `<div class="p-row"><label>${label}</label><button class="switch${on ? " on" : ""}" data-sw="${key}"></button></div>`;
    const slider = (key, val, min, max, unit = "%") => `<div class="slider"><input type="range" data-sl="${key}" min="${min}" max="${max}" value="${val}"><output>${val > 0 && min < 0 ? "+" : ""}${val}${unit}</output></div>`;
    const selN = () => tl?.sel?.size || 0;
    const scopeSeg = () => `<div class="seg full" id="mScope" style="margin-bottom:10px"><button data-v="one" class="${scope === "one" ? "on" : ""}">Shu kadrga</button>${selN() > 1 ? `<button data-v="sel" class="${scope === "sel" ? "on" : ""}">Belgilangan (${selN()})</button>` : ""}<button data-v="all" class="${scope === "all" ? "on" : ""}">Hammasiga</button></div>`;
    const targets = () => scope === "all" ? plan.frames : scope === "sel" && selN() > 1 ? [...tl.sel].sort((a, b) => a - b).map(k => plan.frames[k]).filter(Boolean) : [cur()].filter(Boolean);
    body.innerHTML = `<div class="studio2 story2"><aside class="rail" id="rail">${RAIL.map(x => x === "-" ? `<div class="rail-sep"></div>` : `<button class="rail-btn${x[0] === "ai" ? " ai" : ""}${tab === x[0] ? " on" : ""}" data-tab="${x[0]}">${icon(x[1])}<span>${t(x[2])}</span></button>`).join("")}</aside>
      <section class="lib"><div class="lib-head"><div class="lib-title"><h2 id="libTitle"></h2></div><p class="lib-hint" id="libHint"></p></div><div class="lib-body" id="libBody"></div></section>
      <main class="center m-center"><div class="stage-wrap" id="stageWrap"><div class="stage" id="stage"><canvas id="cv"></canvas></div></div></main>
      <section class="stl" id="tl"></section></div>`;
    // Eksport — o'ng yuqorida; tugagach SEO bosqichi ochiladi
    const top = $("#qTopRight"), ex = document.createElement("div"); ex.className = "studio-only exp-top";
    const exHtml = () => `<div class="seg sm" id="mQ">${Object.keys(QUALITIES).map(q => `<button data-v="${q}" class="${P.export.quality === q ? "on" : ""}">${q}</button>`).join("")}</div><button class="m-qual m-only" id="mQual">${esc(P.export.quality || "1080p")}</button><button class="btn gold sm" id="mExp">${icon("download")} Eksport</button>`;
    ex.innerHTML = exHtml(); top.prepend(ex);
    let tl = null;
    const cur = () => frameAt(plan, tNow);
    const thumb = () => cur()?.ln.image || plan.frames.find(f => f.ln.image)?.ln.image || "";
    const tile = (attr, v, label, on, inner = "") => `<button class="mt-tile${on ? " on" : ""}" data-${attr}="${v}">${inner}<span>${esc(label)}</span></button>`;
    function panel() {
      const f = cur(), ln = f?.ln || {}, el = $("#libBody"); if (!el) return;
      const [ti, hi] = TITLES[tab] || ["", ""]; $("#libTitle").textContent = ti; $("#libHint").textContent = hi;
      const img = thumb(), bg = img ? `style="background-image:url('${esc(img)}')"` : "";
      let h = "";
      if (tab === "ai") h = `<div class="ai-box"><p>AI ssenariyni o'qib, har bir kadrga mos <b>harakat</b>, <b>o'tish</b>, muhim sana va raqamlar uchun <b>kadrga matn</b>, kerakli joylarga <b>ovoz effekti</b> tanlaydi; butun video uchun filtr va subtitr uslubini taklif qiladi.</p>
          <button class="btn gold wide" id="aiRun" ${aiBusy ? "disabled" : ""}>${aiBusy ? `<span class="spin"></span> AI montaj qilmoqda…` : `${icon("sparkle")} AI bilan montaj qilish`}</button>
          <button class="btn wide" id="aiQuick" style="margin-top:8px">${icon("refresh")} Tez avto-montaj (kalitsiz)</button>
          <button class="btn ghost wide" id="aiReset" style="margin-top:8px">${icon("x")} Montajni tozalash</button>
          <p class="faint" style="margin-top:10px">Natijani istalgan bo'limda qo'lda o'zgartirishingiz mumkin.</p></div>`;
      if (tab === "frame" && f) h = `<div class="p-head"><div><h3>${f.k + 1}-kadr · ${fmt(f.s)}</h3><p>${esc(ln.text)}</p></div></div>
          <div class="m-img">${ln.image ? `<img src="${esc(ln.image)}" alt="">` : `<span>Rasm yo'q</span>`}</div><button class="btn sm wide" id="mRep">${icon("image")} Rasmni almashtirish</button>
          <div class="p-sec"><h4>Kadrga matn</h4><input class="input" id="mCap" value="${esc(ln.caption || "")}" placeholder="Masalan: 1939-yil"></div>
          <div class="p-sec"><h4>Shu kadr</h4><p class="faint" style="margin:0">Harakat: <b>${esc((MOTIONS.find(x => x[0] === (ln.motion || L.motion)) || [])[1] || "")}</b>${ln.motion ? "" : " (umumiy)"} · O'tish: <b>${esc((TRANSITIONS.find(x => x[0] === (ln.trans || L.trans)) || [])[1] || "")}</b>${ln.trans ? "" : " (umumiy)"}${ln.sfx ? ` · Ovoz: <b>${esc(ln.sfx)}</b>` : ""}</p></div>`;
      if (tab === "motion") h = scopeSeg() + `<div class="mt-grid">${MOTIONS.map(([v, l]) => tile("mo", v, l, (scope === "one" ? (ln.motion || L.motion) : L.motion) === v, `<i class="mt-prev mo-${v}" ${bg}></i>`)).join("")}</div>`;
      if (tab === "trans") h = scopeSeg() + `<div class="mt-grid">${TRANSITIONS.map(([v, l]) => tile("tr", v, l, (scope === "one" ? (ln.trans || L.trans) : L.trans) === v, `<i class="mt-prev tr-${v}" ${bg}><em></em></i>`)).join("")}</div>
          <div class="p-sec"><h4>Bo'limlar orasidagi o'tish</h4><select class="input" id="mScTr"><option value="auto" ${L.sceneTrans === "auto" ? "selected" : ""}>Avto (har xil)</option><option value="same" ${L.sceneTrans === "same" ? "selected" : ""}>Kadrlardagidek</option><option value="none" ${L.sceneTrans === "none" ? "selected" : ""}>Yo'q</option>${TRANSITIONS.filter(x => x[0] !== "none").map(([v, l]) => `<option value="${v}" ${L.sceneTrans === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></div>`;
      if (tab === "filter") h = `<div class="mt-grid">${FILTERS.map(([v, l]) => tile("fl", v, l, L.filter === v, `<i class="mt-prev" ${bg} data-fcss="${v}"></i>`)).join("")}</div>
          <div class="p-sec"><h4>Sozlash</h4><label class="lbl-sm">Yorqinlik</label>${slider("adj.b", L.adj.b, -50, 50)}<label class="lbl-sm">Kontrast</label>${slider("adj.c", L.adj.c, -50, 50)}<label class="lbl-sm">To'yinganlik</label>${slider("adj.s", L.adj.s, -50, 50)}</div>
          <div class="p-sec"><h4>Fon (rasm o'lchami mos kelmasa)</h4><div class="seg full" id="mFit">${FITS.map(([v, l]) => `<button data-v="${v}" class="${L.fit === v ? "on" : ""}">${l}</button>`).join("")}</div></div>`;
      if (tab === "overlay") h = `<div class="mt-grid">${OVERLAYS.map(([v, l]) => tile("ov", v, l, L.ov[v], `<i class="mt-prev ov-${v}" ${bg}><em></em></i>`)).join("")}</div>`;
      if (tab === "subs") h = `<div class="p-sec">${sw("subs", L.subs, "Ko'rinsin")}${sw("sceneTitle", L.sceneTitle, "Sahna nomi yorlig'i")}${sw("titleCard", L.titleCard, "Bo'lim nomi katta kartochkada («4-qadam»)")}</div>
          <div class="mt-grid">${SUB_STYLES.map(([v, l]) => tile("ss", v, l, L.subStyle === v, `<i class="mt-prev sub-${v}" ${bg}><em>Salom dunyo</em></i>`)).join("")}</div>
          <div class="p-sec"><h4>Joyi</h4><div class="seg full" id="mPos">${SUB_POS.map(([v, l]) => `<button data-v="${v}" class="${L.subPos === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
          <div class="p-sec"><h4>O'lcham</h4>${slider("subSize", L.subSize, 60, 170)}</div>
          <div class="p-sec"><h4>Shrift</h4>${fontGrid(L.font)}</div>`;
      if (tab === "music") h = musicLibHTML("any", L.musicUrl) + `${L.musicUrl ? `<div class="m-file">${icon("music")}<span>${esc(L.musicName || "O'z musiqam")}</span><button class="icon-btn sm" id="mMusX">${icon("x")}</button></div>` : ""}
          <div class="row" style="margin:8px 0"><button class="btn sm" id="mMusImp">${icon("upload")} O'z musiqam</button><button class="btn sm ghost" id="mMusNone">Musiqasiz</button></div>
          <p class="faint" style="margin:0 0 10px">O'z musiqangizni qo'shing (mp3, wav, m4a). Mualliflik huquqi muammosiz musiqa uchun YouTube Audio Library'dan foydalaning.</p>${L.musicUrl ? `<button class="btn sm" id="mMusP">${icon("play")} Eshitish</button>` : ""}
          <div class="p-sec"><h4>Balandlik</h4><label class="lbl-sm">Diktor</label>${slider("vol.voice", L.vol.voice, 0, 150)}<label class="lbl-sm">Musiqa</label>${slider("vol.music", L.vol.music, 0, 100)}</div>`;
      if (tab === "sfx") h = `<div class="p-sec"><h4>O'tish ovozi</h4>${sw("whooshAll", L.whooshAll, "Har kadr almashganda (aks holda faqat bo'limlarda)")}<label class="lbl-sm">Effektlar balandligi</label>${slider("vol.sfx", L.vol.sfx, 0, 100)}</div>
          <div class="p-sec"><h4>Tanlang: ${scope === "one" ? `${(f?.k ?? 0) + 1}-kadrga` : "o'tishlarga"}</h4>${scopeSeg()}<div class="sfx-list"><button class="mus-row${(scope === "one" ? !ln.sfx : L.whoosh === "none") ? " on" : ""}" data-sx="none"><span class="mus-play">${icon("volX")}</span><span>Yo'q</span></button>${SFX.map(id => `<button class="mus-row${(scope === "one" ? ln.sfx === id : L.whoosh === id) ? " on" : ""}" data-sx="${id}"><span class="mus-play" data-sp="${id}">${icon("play")}</span><span>${id.replace(/_\d+$/, "").replace(/_/g, " ")}</span></button>`).join("")}</div></div>`;
      if (tab === "stk") {
        const my = (ln.stk || []).filter(x => x.type === "st" || x.type === "sub"), cs = my[stkSel], nm = id => (STICKERS.find(x => x[0] === id) || [, id])[1];
        h = scopeSeg() + (my.length ? `<div class="p-sec"><h4>Shu kadrdagi stikerlar</h4><div class="stk-mine">${my.map((st, i) => `<button class="chip${i === stkSel ? " on" : ""}" data-stksel="${i}">${esc(st.type === "sub" ? "Obuna" : nm(st.id))}${st.text ? " · " + esc(st.text) : ""}<span class="x" data-stkrm="${i}">✕</span></button>`).join("")}</div>
          ${cs ? `<label class="lbl-sm">Joyi</label><div class="seg full" id="stkPos">${STK_POS.map(([v, l]) => `<button data-v="${v}" class="${cs.pos === v ? "on" : ""}">${l}</button>`).join("")}</div>
          <label class="lbl-sm">Animatsiya</label><div class="m-chips" id="stkAnim">${STK_ANIM.map(([v, l]) => `<button class="chip${cs.anim === v ? " on" : ""}" data-v="${v}">${l}</button>`).join("")}</div>
          <label class="lbl-sm">O'lchami</label><div class="slider"><input type="range" id="stkSize" min="40" max="200" value="${Math.round((cs.size || 1) * 100)}"><output>${Math.round((cs.size || 1) * 100)}%</output></div>` : ""}</div>` : "")
          + `<div class="field"><label class="lbl-sm">Yozuv (matnli stikerlar uchun)</label><input class="input" id="stkText" value="${esc(cs && cs.text ? cs.text : stkText)}" placeholder="Masalan: OBUNA BO'LING"></div>
          <div class="stk-grid">${STICKERS.map(([id, l]) => `<button class="stk-tile" data-stk="${id === "sub" ? "sub:sub" : "st:" + id}" title="${esc(l)}"><canvas data-stkcv="${id}" width="120" height="120"></canvas></button>`).join("")}</div>`;
      }
      if (tab === "subbtn") { const sb = L.subBtn; h = `<div class="p-sec">${sw("subBtn.on", sb.on, "Videoda ko'rsatish")}</div>
          <div class="p-sec"><h4>Qachon chiqsin</h4><div class="m-chips">${[[.08, "Boshida"], [.2, "20%"], [.35, "35%"], [.5, "O'rtada"], [.75, "75%"], [.9, "Oxirida"]].map(([v, l]) => `<button class="chip${sb.times.some(x => Math.abs(x - v) < .01) ? " on" : ""}" data-sbt="${v}">${l}</button>`).join("")}</div>
            <button class="btn sm wide" id="sbHere" style="margin-top:6px">${icon("plus")} Hozirgi joyga qo'shish (${fmt(tNow, false)})</button></div>
          <p class="faint">Vaqtini pastdagi lentada (qizil «obuna» belgisi) sudrab o'zgartirasiz.</p>
          <button class="btn gold wide" id="sbPrev">${icon("play")} Ko'rib chiqish</button>` + subPanelHTML(sb); }
      if (tab === "brand") h = `<div class="p-sec"><h4>Kanal nomi (chap tepada)</h4><input class="input" id="mChan" value="${esc(L.chan)}" placeholder="Ixtiyoriy"></div>
          <div class="p-sec"><h4>Logo (o'ng tepada)</h4>${L.logo ? `<div class="m-logo"><img src="${esc(L.logo)}" alt=""><button class="btn sm ghost" id="mLogoX">${icon("trash")} Olib tashlash</button></div>` : `<p class="faint" style="margin:0 0 6px">Logo (PNG) yo'q</p>`}<button class="btn sm" id="mLogo">${icon("upload")} Logo tanlash</button></div>`;
      if (tab === "export") { const sz = exportSize(P); h = `<div class="p-head"><div><h3>${plan.frames.length} kadr · ${fmt(plan.total, false)}</h3><p>${plan.cont ? "Ovoz, subtitr va kadrlar aniq mos" : ""}</p></div></div>
          <div class="p-sec"><h4>O'lcham</h4><div class="seg full" id="mQ">${Object.keys(QUALITIES).map(q => `<button data-v="${q}" class="${P.export.quality === q ? "on" : ""}">${q}</button>`).join("")}</div><p class="faint" style="margin:6px 0 0">${sz.w}×${sz.h} · MP4 (H.264 + AAC)</p></div>
          <div class="p-sec"><button class="btn gold wide" id="mExp">${icon("download")} MP4 yaratish</button>${plan.frames.some(x => !x.ln.image && !x.ln.anim && !x.ln.video) ? `<p class="faint" style="margin:6px 0 0">${plan.frames.filter(x => !x.ln.image && !x.ln.anim && !x.ln.video).length} ta kadr hali tayyor emas.</p>` : ""}</div>`; }
      el.innerHTML = h; paintIcons(el);
      el.querySelectorAll("[data-fcss]").forEach(i => { i.style.filter = FILTER_CSS[i.dataset.fcss] || "none"; });
      el.querySelectorAll("[data-stkcv]").forEach(c => { const g = c.getContext("2d"); g.clearRect(0, 0, 120, 120); g.save(); g.translate(60, 60); try { drawSticker(g, c.dataset.stkcv, c.dataset.stkcv === "sub" ? 60 : 80, 2, TEXT_STICKERS.has(c.dataset.stkcv) ? stkText : ""); } catch {} g.restore(); });
    }
    const cv = $("#cv"), g = cv.getContext("2d"); let surf = null;
    const fit = () => { const r = $("#stageWrap").getBoundingClientRect(), b = P.settings.ratio === "9:16" ? [1080, 1920] : [1920, 1080], sc = Math.min((r.width - 24) / b[0], (r.height - 16) / b[1]); if (sc <= 0) return; const w = Math.floor(b[0] * sc), h = Math.floor(b[1] * sc); $("#stage").style.width = w + "px"; $("#stage").style.height = h + "px"; const D = Math.min(devicePixelRatio || 1, 2, 1600 / Math.max(w, h)), W2 = Math.round(w * D), H2 = Math.round(h * D); cv.width = W2; cv.height = H2; surf = document.createElement("canvas"); surf.width = W2; surf.height = H2; draw(); };
    function draw() {
      if (!surf) return; LIVE.exporting = false; drawStory(surf, tNow, P, plan, res); g.drawImage(surf, 0, 0);
      tl?.setTime(tNow);
      const f = cur(); if (f && f.k !== curK) { curK = f.k; if (!playing && ["frame", "motion", "trans", "sfx"].includes(tab)) panel(); }
    }
    const seekK = k => { const f = plan.frames[Math.max(0, Math.min(plan.frames.length - 1, k))]; if (!f) return; if (playing) pause(); tNow = Math.min(plan.total, f.s + Math.min(.6, (f.end - f.s) / 2)); draw(); };
    const stopAudio = () => { srcs.forEach(s => { try { s.stop(); } catch {} }); srcs = []; };
    async function play() { if (tNow >= plan.total - .1) tNow = 0; actx = actx || new AudioContext(); await actx.resume(); stopAudio(); srcs = await scheduleStory(actx, P, plan, tNow, actx.destination); playing = true; LIVE.playing = true; t0 = tNow; wall0 = performance.now(); tl?.setPlaying(true); raf = requestAnimationFrame(loop); }
    function pause() { const was = playing; playing = false; LIVE.playing = false; pauseVideos(); cancelAnimationFrame(raf); stopAudio(); tl?.setPlaying(false); if (was) panel(); }
    function loop(n) { if (!playing) return; tNow = Math.min(plan.total, t0 + (n - wall0) / 1000); draw(); if (tNow >= plan.total) return pause(); raf = requestAnimationFrame(loop); }
    const changed = (redrawPanel = false) => { save(); draw(); if (redrawPanel) panel(); if (tl) { tl.render(); tl.refreshMusic(); } };
    const stopPrev = () => { try { prevAudio?.pause(); } catch {} prevAudio = null; stopMusicPreview(); };
    const strip = () => tl?.render();
    // Tez avto-montaj (kalitsiz): mazmunga qarab qoidalar
    function quickMontage() {
      const cycle = ["in", "right", "out", "zoomL", "left", "zoomR", "up", "in", "down", "out"]; let c = 0;
      plan.frames.forEach((f, k) => {
        const tx = f.ln.text || "", ln = f.ln, yr = tx.match(/\b(1[0-9]{3}|20[0-9]{2})\b/);
        delete ln.motion; delete ln.trans; delete ln.sfx;
        ln.motion = /[!]$/.test(tx.trim()) ? "shake" : /\?$/.test(tx.trim()) ? "in" : cycle[c++ % cycle.length];
        ln.trans = k === 0 ? "none" : f.first ? "zoom" : /\?$/.test((plan.frames[k - 1]?.ln.text || "").trim()) ? "flash" : k % 7 === 0 ? "slide" : "smooth";
        if (yr && !ln.caption) ln.caption = yr[1] + (P.settings.lang === "uz" ? "-yil" : "");
        if (/[!]$/.test(tx.trim())) ln.sfx = "impact_hit"; else if (/\?$/.test(tx.trim())) ln.sfx = "riser_reveal"; else if (ln.caption) ln.sfx = "pop_soft";
      });
      L.whoosh = "whoosh_soft_06"; L.ov.vignette = true; if (L.subStyle === "white") L.subStyle = "karaoke";
    }
    async function aiMontage() {
      const fr = plan.frames.map(f => `${f.k + 1}. ${f.ln.text}`).join("\n").slice(0, 16000);
      const txt = await turon.ai.text({ ...textModel(S()), json: true, temperature: .5, prompt: `You are a professional YouTube video editor. Plan the edit of an illustrated narration video so it is dynamic, emotional and NOT a boring slideshow.
VIDEO TOPIC: ${P.settings.subject}
FRAMES (one picture per narration line):
${fr}
For EVERY frame choose:
- "motion": one of ${MOTIONS.map(x => x[0]).filter(x => x !== "auto").join(", ")} (vary them; use "shake" only for shocking moments, "in" for tension, "out" for reveals, pans for travel/landscape)
- "trans": transition INTO this frame, one of ${TRANSITIONS.map(x => x[0]).join(", ")} (mostly "smooth"; "black" for time jumps, "flash" for shocks, "zoom" for new chapters, slides for movement)
- "caption": optional very short on-screen text (max 3 words) ONLY for key dates, numbers, names or places, in ${langName(P.settings.lang)}; otherwise ""
- "sfx": optional sound effect for strong moments, one of ${SFX.join(", ")} or ""
Also choose for the whole video: "filter" (one of ${FILTERS.map(x => x[0]).join(", ")}), "overlays" (array from ${OVERLAYS.map(x => x[0]).join(", ")}), "subStyle" (one of ${SUB_STYLES.map(x => x[0]).join(", ")}).
Return only JSON {"filter":"...","overlays":["..."],"subStyle":"...","frames":[{"n":1,"motion":"...","trans":"...","caption":"","sfx":""}]}` });
      const j = JSONof(txt), ok = (list, v) => list.some(x => x[0] === v);
      (j.frames || []).forEach(x => { const f = plan.frames[(+x.n) - 1]; if (!f) return; const ln = f.ln;
        if (ok(MOTIONS, x.motion)) ln.motion = x.motion; if (ok(TRANSITIONS, x.trans)) ln.trans = f.k === 0 ? "none" : x.trans;
        ln.caption = String(x.caption || "").trim().slice(0, 30) || ln.caption || ""; if (!ln.caption) delete ln.caption;
        if (SFX.includes(x.sfx)) ln.sfx = x.sfx; else delete ln.sfx; });
      if (ok(FILTERS, j.filter)) L.filter = j.filter;
      if (Array.isArray(j.overlays)) OVERLAYS.forEach(([k]) => { L.ov[k] = j.overlays.includes(k); });
      if (ok(SUB_STYLES, j.subStyle)) L.subStyle = j.subStyle;
    }
    body.addEventListener("click", e => { if (tab === "music") musicLibEvent(e, L, rd => { if (rd) changed(true); else panel(); }); });
    body.onclick = async e => {
      const tg = e.target, f = cur(), ln = f?.ln;
      const tb = tg.closest("[data-tab]"); if (tb) { tab = tb.dataset.tab; $$("#rail .rail-btn").forEach(b => b.classList.toggle("on", b === tb)); panel(); return; }
      const fo = tg.closest("[data-font]"); if (fo) { L.font = fo.dataset.font; await loadStudioFont(L.font); changed(); return; }

      const sc = tg.closest("#mScope button"); if (sc) { scope = sc.dataset.v; panel(); return; }
      const mo = tg.closest("[data-mo]"); if (mo && ln) { if (scope === "all") { L.motion = mo.dataset.mo; plan.frames.forEach(x => delete x.ln.motion); } else targets().forEach(x => { x.ln.motion = mo.dataset.mo; }); changed(true); }
      const tr = tg.closest("[data-tr]"); if (tr && ln) { if (scope === "all") { L.trans = tr.dataset.tr; plan.frames.forEach(x => delete x.ln.trans); } else targets().forEach(x => { x.ln.trans = tr.dataset.tr; }); changed(true); const f0 = targets()[0] || f; if (f0.k > 0) { tNow = f0.s + .02; draw(); } }
      const fl = tg.closest("[data-fl]"); if (fl) { L.filter = fl.dataset.fl; changed(true); }
      const ov = tg.closest("[data-ov]"); if (ov) { L.ov[ov.dataset.ov] = !L.ov[ov.dataset.ov]; changed(true); }
      const ss = tg.closest("[data-ss]"); if (ss) { L.subStyle = ss.dataset.ss; changed(true); }
      const s = tg.closest("[data-sw]"); if (s) { const [a, b] = s.dataset.sw.split("."); if (b) L[a][b] = !L[a][b]; else L[a] = !L[a]; s.classList.toggle("on"); changed(); }
      const ft = tg.closest("#mFit button"); if (ft) { L.fit = ft.dataset.v; changed(true); }
      const ps = tg.closest("#mPos button"); if (ps) { L.subPos = ps.dataset.v; changed(true); }

      const mu = tg.closest("[data-mus]"); if (mu) { stopPrev(); L.musicUrl = ""; L.musicName = ""; L.music = mu.dataset.mus; changed(true); }
      if (tg.closest("#mMusNone")) { stopPrev(); L.musicUrl = ""; L.music = "none"; changed(true); }
      if (tg.closest("#mMusP") && L.musicUrl) { if (prevAudio) stopPrev(); else { prevAudio = new Audio(L.musicUrl); prevAudio.volume = L.vol.music / 100; prevAudio.play().catch(() => {}); } }
      if (tg.closest("#mMusImp")) { try { const [m] = await turon.media.import(P.id, "audio", false); if (m) { stopPrev(); L.musicUrl = m.url; L.musicName = m.name; changed(true); } } catch (er) { toast(errorText(er), true); } }
      if (tg.closest("#mMusX")) { stopPrev(); L.musicUrl = ""; L.musicName = ""; changed(true); }
      const sp = tg.closest("[data-sp]"); if (sp) { e.stopPropagation(); try { const a = new Audio(sfxUrl(sp.dataset.sp)); a.volume = L.vol.sfx / 100; a.play(); } catch {} return; }
      const sx = tg.closest("[data-sx]"); if (sx && ln) { const v = sx.dataset.sx; if (scope === "all") L.whoosh = v; else targets().forEach(x => { if (v === "none") delete x.ln.sfx; else x.ln.sfx = v; }); changed(true); }
      // stikerlar
      const sc2 = tg.closest("#stkCat button"); if (sc2) { stkCat = sc2.dataset.v; panel(); return; }
      const sk = tg.closest("#stkKind button"); if (sk) { stkKind = sk.dataset.v; panel(); return; }
      const add = tg.closest("[data-stk]"); if (add && ln) { const [type, id] = add.dataset.stk.split(":"), txt = $("#stkText")?.value || stkText;
        targets().forEach(x => { x.ln.stk = (x.ln.stk || []).filter(q => q.type === "st" || q.type === "sub"); x.ln.stk.push({ type, id, text: TEXT_STICKERS.has(id) ? txt : "", pos: type === "sub" ? "bl" : "tr", size: 1, anim: type === "sub" ? "pop" : "bounce", at: .15 }); });
        stkSel = (ln.stk || []).length - 1; changed(true); toast(targets().length > 1 ? `${targets().length} ta kadrga qo'shildi` : "Stiker qo'shildi"); }
      const sr = tg.closest("[data-stkrm]"); if (sr && ln) { ln.stk = (ln.stk || []).filter(x => x.type === "st" || x.type === "sub"); ln.stk.splice(+sr.dataset.stkrm, 1); if (!ln.stk.length) delete ln.stk; stkSel = 0; changed(true); }
      const ss2 = tg.closest("[data-stksel]"); if (ss2) { stkSel = +ss2.dataset.stksel; panel(); }
      const sp2 = tg.closest("#stkPos button"); if (sp2 && ln?.stk?.[stkSel]) { ln.stk[stkSel].pos = sp2.dataset.v; changed(true); }
      const sa2 = tg.closest("#stkAnim button"); if (sa2 && ln?.stk?.[stkSel]) { ln.stk[stkSel].anim = sa2.dataset.v; changed(true); tNow = f.s + .05; draw(); }
      // obuna tugmasi
      if (tab === "subbtn" && subPanelEvent(e, L.subBtn, rd => { save(); seeSub(); draw(); if (rd) panel(); })) return;
      const sbt = tg.closest("[data-sbt]"); if (sbt) { const v = +sbt.dataset.sbt, a = L.subBtn.times; const i = a.findIndex(x => Math.abs(x - v) < .01); if (i >= 0) a.splice(i, 1); else a.push(v); a.sort((x, y) => x - y); changed(true); }
      const sbp = tg.closest("#sbPos button"); if (sbp) { L.subBtn.pos = sbp.dataset.v; changed(true); }
      if (tg.closest("#sbHere")) { const r = Math.round(tNow / plan.total * 100) / 100; if (!L.subBtn.times.some(x => Math.abs(x - r) < .01)) L.subBtn.times.push(r); L.subBtn.times.sort((x, y) => x - y); L.subBtn.on = true; changed(true); }
      if (tg.closest("#sbPrev")) { const r = L.subBtn.times[0] ?? .2; tNow = Math.max(.3, Math.min(plan.total - 3.4, r * plan.total)) + .1; draw(); play(); }
      if (tg.closest("#mRep") && ln) { try { const [fl2] = await turon.media.import(P.id, "image", false); if (fl2) { ln.image = fl2.url; strip(); changed(true); } } catch (er) { toast(errorText(er), true); } }
      if (tg.closest("#mLogo")) { try { const [m] = await turon.media.import(P.id, "image", false); if (m) { L.logo = m.url; await res.waitImg(m.url); changed(true); } } catch (er) { toast(errorText(er), true); } }
      if (tg.closest("#mLogoX")) { L.logo = ""; changed(true); }
      if (tg.closest("#aiQuick")) { quickMontage(); strip(); changed(true); toast("Avto-montaj tayyor — ▶ bilan ko'ring"); }
      if (tg.closest("#aiReset")) { plan.frames.forEach(x => { delete x.ln.motion; delete x.ln.trans; delete x.ln.sfx; }); L.motion = "auto"; L.trans = "smooth"; strip(); changed(true); }
      if (tg.closest("#aiRun") && !aiBusy) {
        aiBusy = true; panel();
        try { await aiMontage(); strip(); save(); draw(); toast("AI montaj tayyor — ▶ bilan ko'ring"); }
        catch (er) { toast("AI montaj: " + errorText(er) + ". Tez avto-montaj ishlatildi.", true); quickMontage(); strip(); save(); draw(); }
        aiBusy = false; panel();
      }
    };
    async function doExport() {
      pause(); stopPrev();
      runExport(P, Ps => { const P = Ps, L = Ps.look, plan = storyPlan(Ps); const mobile = document.documentElement.classList.contains("mobile"); return { plan, draw: async (c, tt) => { LIVE.exporting = true; await seekVideos(plan, tt); if (P.aistudio) await prepareAnims(P, plan, tt, c.width, c.height); drawStory(c, tt, P, plan, res); }, prepare: async () => prepareStory(P, res), audio: async () => { const rate = mobile ? 24000 : plan.total > 15 * 60 ? 32000 : 48000, channels = mobile ? 1 : 2, oc = new OfflineAudioContext(channels, Math.ceil(plan.total * rate) + rate, rate); await scheduleStory(oc, P, plan, 0, oc.destination); return wavFrom(await oc.startRendering(), plan.total); } }; }, { save, after: () => { LIVE.exporting = false; releaseAnimExport(); }, seo: () => go("seo") });
    }
    ex.onclick = e => { const q = e.target.closest("#mQ button"); if (q) { P.export.quality = q.dataset.v; save(); ex.innerHTML = exHtml(); paintIcons(ex); } if (e.target.closest("#mExp, #mQual")) doExport(); };
    body.oninput = e => {
      const tg = e.target;
      if (tg.dataset.sl) { const [a, b] = tg.dataset.sl.split("."), v = +tg.value; if (b) L[a][b] = v; else L[a] = v; tg.nextElementSibling.textContent = (v > 0 && +tg.min < 0 ? "+" : "") + v + "%"; changed(); }
      if (tg.id === "mCap") { const ln = cur()?.ln; if (ln) { ln.caption = tg.value; changed(); } }
      if (tg.id === "mChan") { L.chan = tg.value; changed(); }
      if (tg.id === "stkText") { stkText = tg.value; const ln = cur()?.ln, my = (ln?.stk || []).filter(x => x.type === "st" || x.type === "sub"); if (my[stkSel] && TEXT_STICKERS.has(my[stkSel].type === "sub" ? "sub" : my[stkSel].id)) { my[stkSel].text = tg.value; changed(); } }
      if (tg.id === "stkSize") { const ln = cur()?.ln; if (ln?.stk?.[stkSel]) { ln.stk = ln.stk.filter(x => x.type === "st" || x.type === "sub"); ln.stk[stkSel].size = +tg.value / 100; tg.nextElementSibling.textContent = tg.value + "%"; changed(); } }
      if (tg.id === "sbText") { L.subBtn.text = tg.value; changed(); }
      if (tab === "subbtn") subPanelEvent(e, L.subBtn, rd => { save(); seeSub(); draw(); if (rd) panel(); });
    };
    // obuna tugmasi ko'rinib turgan paytga o'tish (sozlayotganda ko'rinsin)
    const subOn = () => { const sb = L.subBtn; return sb?.on && (sb.times || []).some(r => { const s0 = subStartOf(r); return tNow >= s0 && tNow <= s0 + SUB_DUR; }); };
    const subStartOf = r => Math.max(.3, Math.min(plan.total - SUB_DUR, r * plan.total));
    const seeSub = () => { if (playing || !L.subBtn?.on || !L.subBtn.times?.length || subOn()) return; tNow = subStartOf(L.subBtn.times[0]) + 1.9; };
    const offSub = subDraggable(cv, () => L.subBtn?.on ? L.subBtn : null, subOn, () => draw(), () => { save(); if (tab === "subbtn") panel(); });
    body.onchange = async e => {
      const tg = e.target;
      if (tg.id === "mScTr") { L.sceneTrans = tg.value; changed(); }
      if (tg.id === "mFont") { L.font = tg.value; await loadStudioFont(L.font); changed(); }
    };
    const onKey = e => { if (e.target.closest?.(TYPING)) return; if (e.code === "Space") { e.preventDefault(); playing ? pause() : play(); } if (e.key === "ArrowLeft") seekK(cur().k - 1); if (e.key === "ArrowRight") seekK(cur().k + 1); if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") { e.preventDefault(); tl?.selectAll(); } if (e.key === "Escape") tl?.clearSel(); };
    document.addEventListener("keydown", onKey);
    const ro = new ResizeObserver(fit); ro.observe($("#stageWrap"));
    tl = new Timeline($("#tl"), { P, plan: () => plan,
      onSeek: tt => { if (playing) pause(); tNow = tt; draw(); },
      onSelect: k => seekK(k),
      onTrans: k => { seekK(k); tab = "trans"; scope = "one"; $$("#rail .rail-btn").forEach(b => b.classList.toggle("on", b.dataset.tab === "trans")); panel(); tNow = plan.frames[k].s + .02; draw(); },
      onBoundary: (k, nt) => { const f = plan.frames[k], pv = plan.frames[k - 1], end = f.ln.clip.off + f.ln.clip.dur; f.ln.clip.off = nt; f.ln.clip.dur = Math.max(.2, end - nt); pv.ln.clip.dur = Math.max(.2, nt - pv.ln.clip.off); plan = storyPlan(P); save(); tl.render(); tNow = nt + .02; draw(); toast(`${k + 1}-kadr endi ${fmt(nt)} da boshlanadi`); },
      onSubTime: (i, tt) => { const a = L.subBtn.times; a[i] = Math.max(0, Math.min(1, tt / plan.total)); a.sort((x, y) => x - y); save(); tNow = tt + 1.9; draw(); tl.render(); if (tab === "subbtn") panel(); },
      onSelChange: sel => { if (sel.size > 1) { scope = "sel"; } else if (scope === "sel") scope = "one"; if (["motion", "trans", "sfx", "stk"].includes(tab)) panel(); },
      onPlay: () => playing ? pause() : play(), onPrev: () => seekK(cur().k - 1), onNext: () => seekK(cur().k + 1) });
    tl.render();
    panel();
    setAnimRedraw(() => { if (!playing) draw(); });
    prepareStory(P, res).then(() => { curK = -1; draw(); }).catch(() => draw());
    if (!L.autoDone && plan.frames.length && plan.frames.every(f => f.ln.image || f.ln.video)) {
      L.autoDone = true; aiBusy = true; panel(); toast("AI montajni o'zi qilyapti…");
      aiMontage().then(() => toast("AI montaj tayyor — ▶ bilan ko'ring. Xohlasangiz istalgan kadrni o'zgartiring."))
        .catch(() => { quickMontage(); toast("Avto-montaj qilindi (AI kaliti yo'q yoki javob bermadi)"); })
        .finally(() => { aiBusy = false; strip(); save(); draw(); panel(); });
    }
    return () => { offSub(); pause(); stopPrev(); ro.disconnect(); tl?.destroy(); ex.remove(); document.removeEventListener("keydown", onKey); try { actx?.close(); } catch {} };
  }

  /* ---------- 6. SEO + muqova ---------- */
  function chaptersText() { const plan = storyPlan(P), ch = []; plan.frames.forEach(f => { if (f.first && P.scenes[f.si]?.title) ch.push(`${fmtTime(f.s)} ${P.scenes[f.si].title}`); }); if (ch.length && !ch[0].startsWith("0:00")) ch.unshift("0:00 Kirish"); return ch.length > 1 ? ch.join("\n") : ""; }
  const fmtTime = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
  function stSeo(body) {
    P.seo = { title: "", titles: [], desc: "", tags: "", thumb: "", ...(P.seo || {}) };
    let thBusy = false;
    const frameImgs = () => allLines(P).map(x => x.ln.image).filter(Boolean);
    const render = () => {
      body.innerHTML = `<div class="qpage"><div class="seo-grid"><div class="box stack">
        <div class="row" style="justify-content:space-between"><h3 style="margin:0">YouTube SEO</h3><div class="row"><button class="btn" id="oExt">${icon("ext")} Tashqi AI orqali</button><button class="btn gold" id="oGen">${icon("sparkle")} AI bilan yozish</button></div></div>
        ${P.seo.titles?.length ? `<div class="field"><label>Sarlavha variantlari — birini bosing</label><div class="cd-titles">${P.seo.titles.map((x, i) => `<button class="chip${P.seo.title === x ? " on" : ""}" data-ti="${i}">${esc(x)}</button>`).join("")}</div></div>` : ""}
        <div class="field"><label>Sarlavha</label><div class="row"><input class="input grow" id="oT" value="${esc(P.seo.title)}"><button class="btn sm" data-oc="oT">${icon("copy")}</button></div></div>
        <div class="field"><label>Tavsif</label><textarea class="input" id="oD" rows="9">${esc(P.seo.desc)}</textarea><div class="row"><button class="btn sm" data-oc="oD">${icon("copy")} Nusxalash</button><button class="btn sm ghost" id="oChap">${icon("timer")} Taymkodlarni qo'shish</button></div></div>
        <div class="field"><label>Teglar</label><div class="row"><input class="input grow" id="oG" value="${esc(P.seo.tags)}"><button class="btn sm" data-oc="oG">${icon("copy")}</button></div></div>
        <div class="err-msg" id="oErr"></div></div>
        <div class="box stack"><h3 style="margin:0">Muqova (thumbnail)</h3>
          <div class="thumb-prev">${P.thumb ? `<img src="${esc(P.thumb)}" alt="">` : `<span>${icon("image")} Muqova hali yo'q</span>`}</div>
          <div class="field"><label>Muqova matni <span class="faint">— 2–4 so'z, katta harflarda chiqadi</span></label><input class="input" id="oM" value="${esc(P.seo.thumb || "")}" placeholder="Masalan: U QAYTMADI"></div>
          <div class="row wrap"><button class="btn gold" id="thAi" ${thBusy ? "disabled" : ""}>${thBusy ? '<span class="spin"></span> Chizilmoqda…' : icon("sparkle") + " AI bilan chizish"}</button><button class="btn" id="thFrame" ${frameImgs().length ? "" : "disabled"}>${icon("film")} Kadrdan</button><button class="btn" id="thFile">${icon("upload")} Rasm</button></div>
          ${P.thumbBg ? `<div class="row wrap"><button class="btn sm" id="thRedo">${icon("refresh")} Matnni yangilash</button>${P.thumbFile ? `<button class="btn sm ghost" id="thShow">${icon("download")} Papkada ko'rsatish</button>` : ""}</div>` : ""}
          <p class="faint" style="margin:0">1280×720 JPG. Rasm ustiga katta matn dastur o'zi yozadi (AI rasmida yozuv bo'lmaydi).</p></div></div></div>${foot("montage", null)}`;
      body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); }); paintIcons(body);
    };
    const seoPrompt = () => `Write YouTube SEO for this video in ${langName(P.settings.lang)}. ${P.tpl.seo || ""}\nTopic: ${P.settings.subject}\nScript start: ${allLines(P).slice(0, 14).map(x => x.ln.text).join(" ")}\nReturn only JSON {"titles":["5 different clickable titles, max 70 chars each, curiosity without clickbait lies"],"description":"hook (2 sentences) + what the viewer will learn + call to subscribe; do NOT write timestamps","tags":"comma separated, 15-25 tags","thumb":"2-4 word thumbnail text, emotional, in ${langName(P.settings.lang)}"}`;
    const applySeo = txt => { const j = JSONof(txt), titles = (Array.isArray(j.titles) ? j.titles : [j.title]).filter(Boolean).map(String).slice(0, 5), ch = chaptersText();
      P.seo = { ...P.seo, titles, title: titles[0] || P.seo.title, desc: (j.description || "") + (ch ? "\n\n" + ch : ""), tags: Array.isArray(j.tags) ? j.tags.join(", ") : j.tags || "", thumb: j.thumb || P.seo.thumb || "" }; save(); render(); return true; };
    // muqova: fon rasm + chap tomonda katta matn
    let coverOver = false;
    async function compose(bgUrl) {
      coverOver = false;
      const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("Rasm ochilmadi")); i.src = bgUrl; });
      await loadFont("Montserrat");
      const W = 1280, H = 720, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
      const sc = Math.max(W / im.naturalWidth, H / im.naturalHeight); g.drawImage(im, (W - im.naturalWidth * sc) / 2, (H - im.naturalHeight * sc) / 2, im.naturalWidth * sc, im.naturalHeight * sc);
      const txt = String(P.seo.thumb || "").trim().toUpperCase();
      if (txt) { const gr = g.createLinearGradient(0, 0, W * .62, 0); gr.addColorStop(0, "rgba(0,0,0,.72)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
        // sig'masa: shrift kichrayadi → uzun so'z bo'linadi → oxiri "…" (fitCoverText) va foydalanuvchiga xabar
        const fit = fitCoverText((s, f) => { g.font = `900 ${f}px Montserrat`; return g.measureText(s).width; }, txt, W * .52);
        const fs = fit.fs, lines = fit.lines; g.font = `900 ${fs}px Montserrat`; coverOver = !fit.fits;
        const lh = fs * 1.02, y0 = H / 2 - (lines.length * lh) / 2 + lh / 2; g.textBaseline = "middle"; g.lineJoin = "round";
        lines.forEach((l, i) => { const y = y0 + i * lh; g.lineWidth = fs * .16; g.strokeStyle = "#000"; g.strokeText(l, 56, y); g.fillStyle = i === lines.length - 1 ? "#ffd23f" : "#fff"; g.fillText(l, 56, y); }); }
      const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .92)), r = await turon.media.save(P.id, "muqova.jpg", await blob.arrayBuffer());
      P.thumbBg = bgUrl; P.thumb = r.url; P.thumbFile = r.file || ""; save(); render();
      if (coverOver) toast(`Muqova matni juda uzun (${txt.length} belgi) — to'liq sig'madi, uzun so'z bo'lindi${txt.split(/\s+/).length > 6 ? " va oxiri qisqartirildi" : ""}. 2–5 so'zga qisqartirib qayta yarating.`, true);
    }
    render();
    body.oninput = e => { const m = { oT: "title", oD: "desc", oG: "tags", oM: "thumb" }[e.target.id]; if (m) { P.seo[m] = e.target.value; save(); } };
    body.onclick = async e => {
      const tg = e.target;
      const c = tg.closest("[data-oc]"); if (c) copyText($("#" + c.dataset.oc).value);
      const ti = tg.closest("[data-ti]"); if (ti) { P.seo.title = P.seo.titles[+ti.dataset.ti]; save(); render(); }
      if (tg.closest("#oChap")) { const ch = chaptersText(); if (!ch) return toast("Bo'lim nomlari yo'q — taymkod uchun ssenariyda bo'limlarga nom bering", true); if (hasChapterBlock(P.seo.desc)) return toast("Taymkodlar allaqachon bor"); P.seo.desc = (P.seo.desc ? P.seo.desc + "\n\n" : "") + ch; save(); render(); toast("Taymkodlar qo'shildi"); }
      if (tg.closest("#oExt")) externalAI({ title: "SEO'ni tashqi AI'da yozish", blocks: [{ label: "SEO", text: seoPrompt() }], placeholder: "AI javobini (JSON) shu yerga qo'ying", apply: applySeo });
      if (tg.closest("#oGen")) { const b = tg.closest("#oGen"); b.innerHTML = '<span class="spin"></span>'; try { applySeo(await turon.ai.text({ ...textModel(S()), json: true, prompt: seoPrompt() })); } catch (er) { $("#oErr").textContent = errorText(er); b.innerHTML = icon("sparkle") + " AI bilan yozish"; } }
      if (tg.closest("#thAi") && !thBusy) {
        const hero = P.heroes.filter(h => h.look).slice(0, 1).map(h => `Main character: ${h.look}. `).join("");
        const prompt = `${P.style}. YouTube thumbnail image for a video titled "${P.seo.title || P.name}" about ${P.settings.subject}. ${hero}One dramatic, emotional focal moment, close-up expressive face or striking object on the RIGHT side, high contrast, vivid saturated colors, clean simple background, the LEFT 45% of the picture calmer and darker for big text. No text, no letters, no numbers, no logos, no watermark`;
        let gotUrl = null;
        await openImageStudio({
          project: P,
          ratio: "16:9",
          settings: S,
          noPatch: true,
          title: "YouTube muqova (Thumbnail) chizish",
          jobs: [{ index: 0, label: "Muqova foni", prompt, name: "muqova-fon", hasImage: false, image: P.thumbBg }],
          onEach: (_, url) => { gotUrl = url; }
        });
        if (gotUrl) { try { await compose(gotUrl); toast("Muqova tayyor"); } catch (er) { toast(errorText(er), true); } }
      }
      if (tg.closest("#thFrame")) { const list = frameImgs(), i = (list.indexOf(P.thumbBg) + 1) % list.length; try { await compose(list[i]); } catch (er) { toast(errorText(er), true); } }
      if (tg.closest("#thFile")) { try { const [f] = await turon.media.import(P.id, "image", false); if (f) await compose(f.url); } catch (er) { toast(errorText(er), true); } }
      if (tg.closest("#thRedo") && P.thumbBg) { try { await compose(P.thumbBg); toast("Muqova yangilandi"); } catch (er) { toast(errorText(er), true); } }
      if (tg.closest("#thShow") && P.thumbFile) turon.shell.show(P.thumbFile);
    };
  }

  go(STEPS.some(s => s[0] === P.step) ? P.step : "topic");
  return () => { if (cleanupStep) cleanupStep(); turon.projects.save(P); };
}
