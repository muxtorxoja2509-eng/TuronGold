// Turon Gold Quiz (noldan, sodda): 1 Sozlash → 2 Savollar → 3 Ovoz → 4 Montaj → 5 SEO
import { $, $$, esc, icon, uid, toast, errorText, debounce, copyText, modal, confirmBox, fmt, paintIcons } from "../ui.js";
import { topicOf, LANGS, langName, textModel, models, VOICES } from "../data.js";
import { t } from "../i18n.js";
import { externalAI, looseJSON } from "../extai.js";
import { rebind, rebindMsg, keepDetached, bulkAssign, bulkReport, confirmReplace } from "../core/rebind.js";
import { openImageStudio } from "../imggen.js";
import { loadBuffer, durationOf } from "../core/audio.js";
import { cutVoice } from "../voicealign.js";
import { defaultQuizLook, QTYPES, nOpts } from "./render.js";
import { mountQuizStudio } from "./studio.js";

const TYPE_OF = { car: "logo", flag: "pick3", detective: "detective", oddout: "oddout", football: "pick3", logo: "logo", country: "pick3", animal: "pick3", compare: "compare", yesno: "yesno", funny: "pick3" };
// Har bir quiz yo'nalishi qat'iy o'z turida ishlaydi («Logoni top»da faqat logo, detektiv/ha-yo'q boshqa yo'nalishlarga aralashmaydi)
const TYPES_OF = {
  car: ["logo"], flag: ["pick3"], detective: ["detective"], oddout: ["oddout"], football: ["pick3"],
  logo: ["logo"], country: ["pick3"], animal: ["pick3"], compare: ["compare"],
  yesno: ["yesno"], funny: ["pick3"]
};
const typesFor = P => TYPES_OF[P.topic] || [TYPE_OF[P.topic] || "pick3"];
const ANSWER = { uz: a => `To'g'ri javob: ${a}`, "uz-Cyrl": a => `Тўғри жавоб: ${a}`, kaa: a => `Durıs juwap: ${a}`, ru: a => `Правильный ответ: ${a}`, en: a => `The correct answer is ${a}`, kk: a => `Дұрыс жауап: ${a}`, ky: a => `Туура жооп: ${a}`, tg: a => `Ҷавоби дуруст: ${a}`, tk: a => `Dogry jogap: ${a}`, de: a => `Die richtige Antwort ist ${a}`, fr: a => `La bonne réponse est ${a}`, pt: a => `A resposta certa é ${a}`, es: a => `La respuesta correcta es ${a}`, tr: a => `Doğru cevap: ${a}`, az: a => `Düzgün cavab: ${a}` };
const ODDOUT_ANSWER = { uz: a => `Mana bu yerda ekan! ${a}`, "uz-Cyrl": a => `Мана бу ерда экан! ${a}`, kaa: a => `Mine, usı jerde eken! ${a}`, ru: a => `А вот и он! ${a}`, en: a => `There it is! ${a}`, kk: a => `Міне, осы жерде екен! ${a}`, ky: a => `Мына ушул жерде экен! ${a}`, tg: a => `Ана ҳамин ҷо будааст! ${a}`, tk: a => `Ine, şu ýerde eken! ${a}`, de: a => `Da ist es ja! ${a}`, fr: a => `Le voilà ! ${a}`, pt: a => `Está aqui! ${a}`, es: a => `¡Aquí está! ${a}`, tr: a => `İşte burada! ${a}`, az: a => `Budur, buradadır! ${a}` };
const YESNO = { uz: ["Ha", "Yo'q"], ru: ["Да", "Нет"], en: ["Yes", "No"], kk: ["Иә", "Жоқ"], ky: ["Ооба", "Жок"], tg: ["Ҳа", "Не"], tr: ["Evet", "Hayır"], de: ["Ja", "Nein"], fr: ["Oui", "Non"], es: ["Sí", "No"], pt: ["Sim", "Não"] };
export const answerText = (P, q) => P.settings.qtype === "detective" && q.explain ? q.explain : P.settings.qtype === "oddout"
  ? (ODDOUT_ANSWER[P.settings.lang] || ODDOUT_ANSWER.en)(q.o?.[q.a] ?? "")
  : (ANSWER[P.settings.lang] || ANSWER.en)(q.o?.[q.a] ?? "");
// To'g'ri javob A/B/C (yoki A/B) orasida teng va tasodifiy taqsimlanadi: AI ko'pincha hammasini A ga qo'yadi.
// Ketma-ket 3 ta savolda bir xil harf bo'lmaydi. «Ha/Yo'q» turida tartib o'zgarmaydi.
export function spreadAnswers(qs, qtype) {
  if (qtype === "yesno" || qtype === "oddout") return qs;
  const cnt = [0, 0, 0], hist = [];
  for (const q of qs) {
    const n = q.o.filter(x => x !== undefined).length; if (n < 2 || !q.o[q.a]) continue;
    let cand = [...Array(n).keys()].filter(k => !(hist.length >= 2 && hist.at(-1) === k && hist.at(-2) === k));
    const min = Math.min(...cand.map(k => cnt[k])); cand = cand.filter(k => cnt[k] === min);
    const t = cand[Math.floor(Math.random() * cand.length)];
    if (t !== q.a) {
      const right = q.o[q.a], others = q.o.filter((_, k) => k !== q.a);
      for (let k = others.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [others[k], others[j]] = [others[j], others[k]]; }
      others.splice(t, 0, right); q.o = others.slice(0, n);
      if (qtype === "compare" && n === 2) { [q.imgQ, q.imgQ2] = [q.imgQ2, q.imgQ]; [q.image, q.image2] = [q.image2, q.image]; }   // taqqoslashda rasmlar ham almashadi
      q.marks = null; q.a = t;
    }
    cnt[q.a]++; hist.push(q.a);
  }
  return qs;
}
const blankQ = () => ({ id: uid(), q: "", o: ["", "", ""], a: 0, image: null, image2: null, explain: "", imgQ: "", imgQ2: "", mask: null, marks: null, answerPoint: null });
const JSONof = looseJSON;
// AI/tashqi javobdagi savollarni tekshirish (loyihani o'zgartirmaydi). Bo'sh javob, noma'lum javob matni yoki chegaradan
// tashqari indeks ANIQ rad etiladi (sukut bo'yicha 0 ga aylantirilmaydi). n — variantlar soni (2 yoki 3).
export function parseQuiz(j, n) {
  const list = Array.isArray(j) ? j : Array.isArray(j?.questions) ? j.questions : null;
  if (!list) throw new Error("Javobda \"questions\" ro'yxati topilmadi. Savollar o'zgarmadi.");
  const bad = [], out = [];
  list.forEach((x, i) => {
    const no = i + 1, q = String(x?.q ?? x?.question ?? "").trim(), o = (Array.isArray(x?.o) ? x.o : Array.isArray(x?.options) ? x.options : []).map(v => String(v ?? "").trim());
    if (!q) return bad.push(`${no}-savol: savol matni bo'sh`);
    if (o.length < n || o.slice(0, n).some(v => !v)) return bad.push(`${no}-savol: ${n} ta to'liq variant kerak`);
    const raw = x?.a ?? x?.answer; let a = null;
    if (typeof raw === "number") a = Number.isInteger(raw) && raw >= 0 && raw < n ? raw : null;
    else if (typeof raw === "string" && raw.trim()) { const s = raw.trim(), L = /^[A-Ca-c]$/.test(s) ? "ABC".indexOf(s.toUpperCase()) : -1; a = L >= 0 && L < n ? L : (() => { const k = o.slice(0, n).findIndex(v => v.toLowerCase() === s.toLowerCase()); return k >= 0 ? k : /^\d+$/.test(s) && +s >= 0 && +s < n ? +s : null; })(); }
    if (a === null) return bad.push(`${no}-savol: to'g'ri javob ${raw === undefined || raw === null || String(raw).trim() === "" ? "ko'rsatilmagan" : `«${String(raw).slice(0, 30)}» variantlar ichida yo'q`}`);
    out.push({ q, o: [...o.slice(0, n), "", "", ""].slice(0, 3), a, explain: String(x.explain || ""), imgQ: String(x.image || ""), imgQ2: String(x.image2 || "") });
  });
  if (bad.length) throw new Error(`Javob qabul qilinmadi (${bad.length} ta xato): ${bad.slice(0, 5).join("; ")}${bad.length > 5 ? "…" : ""}. Savollar o'zgarmadi.`);
  if (!out.length) throw new Error("Javobda savol topilmadi. Savollar o'zgarmadi.");
  return out;
}

export function newQuizProject(topicId) {
  const tp = topicOf("quiz", topicId);
  return { id: uid(), version: 4, kind: "quiz", template: "quiz", topic: topicId, name: tp ? tp.name + " quiz" : "Yangi quiz", step: "setup",
    settings: { qtype: TYPE_OF[topicId] || TYPES_OF[topicId]?.[0] || "pick3", count: 10, lang: "uz", ratio: "16:9", timer: 5, level: "orta", subject: "" },
    title: tp ? tp.name : "", questions: [], voice: { mode: "gemini", name: "Kore", single: null }, look: defaultQuizLook(), seo: { title: "", desc: "", tags: "" }, export: { quality: "1080p" } };
}
// eski (Videora asosidagi) quiz loyihalarini yangi ko'rinishga o'tkazish va yo'nalish turini toza saqlash
function migrate(P) {
  const allowed = typesFor(P);
  const clampQtype = () => { if (!P.settings) P.settings = {}; if (!allowed.includes(P.settings.qtype)) P.settings.qtype = TYPE_OF[P.topic] || allowed[0] || "pick3"; };
  if (P.version >= 4) { clampQtype(); P.look = { ...defaultQuizLook(), ...P.look, vol: { ...defaultQuizLook().vol, ...(P.look?.vol || {}) } }; return P; }
  // Migratsiyadan oldin asl nusxa saqlanadi (tiklash uchun) — hech qaysi maydon jim yo'qolmasin
  if (!P.legacy) { try { P.legacy = JSON.parse(JSON.stringify({ ...P, legacy: undefined })); } catch {} }
  P.version = 4; P.kind = "quiz";
  P.settings = { ...(P.settings || {}), qtype: (allowed.includes(P.settings?.qtype) ? P.settings.qtype : TYPE_OF[P.topic] || allowed[0] || "pick3"), count: P.settings?.count || P.questions?.length || 10, lang: P.settings?.lang || "uz", ratio: P.settings?.ratio || "16:9", timer: P.settings?.timer || 5, level: P.settings?.level || "orta", subject: P.settings?.subject || "" };
  P.title = P.introTitle || P.title || P.name;
  P.questions = (P.questions || []).map(q => ({ ...blankQ(), ...q, id: q.id || uid(), q: q.q || "", o: (q.o || ["", "", ""]).slice(0, 3), a: Number.isInteger(q.a) ? q.a : 0,
    image: q.image || null, image2: q.image2 || null, marks: q.marks || null, explain: q.explain || "", mask: q.mask || null, vq: q.vq, va: q.va }));
  // eski "file" (tayyor audio) rejimi: fayl o'chirilmaydi — legacyVoice da saqlanadi va foydalanuvchiga holat ko'rsatiladi
  const oldMode = P.voice?.mode;
  if (oldMode === "file") P.legacyVoice = { ...(P.voice || {}), note: "Eski tayyor audio rejimi. Ovoz qadamida faylni qayta tanlang yoki AI ovozini yarating — eski fayl o'chirilmagan." };
  P.voice = { ...(P.voice || {}), mode: oldMode === "file" ? (P.voice?.single ? "single" : "none") : oldMode || "gemini", name: P.voice?.name || "Kore", single: P.voice?.single || null };
  P.look = defaultQuizLook(); P.seo = P.seo || { title: "", desc: "", tags: "" };
  P.step = { setup: "setup", questions: "questions", voice: "voice", studio: "studio" }[P.step] || "setup";
  return P;
}

const STEPS = [["setup", "Sozlash"], ["questions", "Savollar"], ["voice", "Ovoz"], ["studio", "Montaj"], ["seo", "SEO"]];
export function openQuiz(view, P, ctx) {
  migrate(P);
  const S = () => ctx.settings();
  let cleanupStep = null, saving = 0;
  const save = debounce(async () => { const my = ++saving; status(t("Saqlanmoqda…"), true); renderSteps(); try { await turon.projects.save(P); if (my === saving) status(t("Saqlandi")); } catch (e) { toast(errorText(e), true); } }, 500);
  view.innerHTML = `<div class="qflow"><header class="qtop"><div class="qtop-left"><button class="btn sm ghost" id="qBack">${icon("chevL")} ${t("Loyihalar")}</button>
      <div class="crumb"><span class="crumb-topic">Quiz · ${esc(QTYPES[P.settings.qtype])}</span><input class="crumb-name" id="qName" value="${esc(P.name)}"></div></div>
      <nav class="steps" id="qSteps"></nav><div class="qtop-right" id="qTopRight"><span class="saved" id="qSaved">${icon("check")} ${t("Saqlandi")}</span></div></header><div class="qbody" id="qBody"></div></div>`;
  function status(txt, busy) { const s = $("#qSaved"); if (s) s.innerHTML = (busy ? '<span class="spin"></span> ' : icon("check")) + esc(txt); }
  $("#qBack").onclick = async () => { await turon.projects.save(P); ctx.exit(); };
  $("#qName").oninput = e => { P.name = e.target.value.trim() || "Quiz"; save(); };
  const can = st => st === "setup" || st === "questions" || P.questions.length > 0;
  const oddoutReady = () => {
    if (P.settings.qtype !== "oddout") return true;
    const i = P.questions.findIndex(q => !q.image || !q.o?.[q.a]?.trim() || !Number.isFinite(q.answerPoint?.x) || !Number.isFinite(q.answerPoint?.y));
    if (i < 0) return true;
    toast(`${i + 1}-savol: rasm, javob va farqli obyekt joyini belgilang`, true);
    return false;
  };
  function renderSteps() { const cur = STEPS.findIndex(s => s[0] === P.step), nav = $("#qSteps"); nav.innerHTML = STEPS.map(([id, l], i) => `<button class="step${id === P.step ? " on" : ""}${i < cur ? " done" : ""}" data-st="${id}" ${can(id) ? "" : "disabled"}><b>${i < cur ? "✓" : i + 1}</b>${t(l)}</button>`).join(""); nav.querySelector(".step.on")?.scrollIntoView({ inline: "center", block: "nearest" }); }
  $("#qSteps").onclick = e => { const b = e.target.closest("[data-st]"); if (b && !b.disabled) go(b.dataset.st); };
  const foot = (back, next, label = next ? t("Keyingi") + ": " + t((STEPS.find(x => x[0] === next) || [, "Davom etish"])[1]) : "Davom etish") => `<footer class="qfoot"><div>${back ? `<button class="btn ghost" data-go2="${back}">${icon("chevL")} ${t("Orqaga")}</button>` : ""}</div><div class="qfoot-msg" id="footMsg"></div><div>${next ? `<button class="btn gold" data-go2="${next}">${label} ${icon("chevR")}</button>` : ""}</div></footer>`;
  function go(st) {
    if (["voice", "studio", "seo"].includes(st) && !oddoutReady()) return;
    if (!can(st)) { toast("Avval savollarni yozing", true); st = "questions"; }
    if (cleanupStep) { try { cleanupStep(); } catch {} cleanupStep = null; }
    P.step = st; save(); renderSteps();
    const body = $("#qBody"); body.className = "qbody qbody-" + (st === "studio" ? "studio" : st);
    $("#qTopRight").querySelectorAll(".studio-only").forEach(x => x.remove());
    cleanupStep = { setup: stSetup, questions: stQuestions, voice: stVoice, studio: b => mountQuizStudio(b, P, { save, go, S }), seo: stSeo }[st](body) || null;
    body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); });
    paintIcons(body);
  }

  /* ---------- 1. Sozlash ---------- */
  function stSetup(body) {
    const tp = topicOf("quiz", P.topic), st = P.settings, maxQuestions = st.qtype === "oddout" ? 50 : 40;
    body.innerHTML = `<div class="qpage"><div class="setup-grid"><section class="box stack">
      <div class="field"><label>Video sarlavhasi (kirish sahnasida chiqadi)</label><input class="input" id="sTitle" value="${esc(P.title)}" placeholder="Masalan: 10 ta mashina logosini topa olasizmi?"></div>
      <div class="field"${typesFor(P).length < 2 ? ' style="display:none"' : ""}><label>Savol turi</label><div class="seg" id="sType">${Object.entries(QTYPES).filter(([k]) => typesFor(P).includes(k)).map(([k, l]) => `<button data-v="${k}" class="${st.qtype === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <div class="field"><label>Mavzu (ixtiyoriy aniqlik)</label><input class="input" id="sSub" value="${esc(st.subject)}" placeholder="${esc(tp?.brief || "Masalan: Yevropa davlatlari bayroqlari")}"></div>
      <div class="row wrap"><div class="field grow"><label>${t("Video tili")}</label><select class="input" id="sLang">${LANGS.map(([v, l]) => `<option value="${v}" ${st.lang === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="field"><label>Savollar soni</label><input class="input" type="number" id="sCount" min="3" max="${maxQuestions}" value="${st.count}" style="width:110px"></div>
        <div class="field"><label>Taymer</label><div class="seg" id="sTimer">${[3, 5, 7, 10].map(n => `<button data-v="${n}" class="${+st.timer === n ? "on" : ""}">${n} s</button>`).join("")}</div></div></div>
      <div class="row wrap"><div class="field"><label>Qiyinlik</label><div class="seg" id="sLevel">${[["oson", "Oson"], ["orta", "O'rta"], ["qiyin", "Qiyin"]].map(([v, l]) => `<button data-v="${v}" class="${st.level === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
        <div class="field"><label>${t("Video formati")}</label><div class="seg" id="sRatio"><button data-v="16:9" class="${st.ratio === "16:9" ? "on" : ""}">16:9</button><button data-v="9:16" class="${st.ratio === "9:16" ? "on" : ""}">9:16 Shorts</button></div></div>
        <div class="field"><label>Tez rejim</label><div class="seg" id="sFast"><button data-v="0" class="${st.fast ? "" : "on"}">Oddiy</button><button data-v="1" class="${st.fast ? "on" : ""}">Tez (Shorts)</button></div></div></div>
      <p class="faint" style="margin:0">Tez rejim: taymer 3 soniya, savol va javob tezroq almashadi — 30–60 soniyalik Shorts uchun.</p>
    </section><aside class="setup-side"><div class="setup-cover" style="background-image:url('./assets/covers/${tp?.cover || "template-quiz"}.jpg')"></div>
      <div class="box"><b>${esc(tp?.name || "Quiz")}</b><p class="muted" style="margin:6px 0 0">${esc(QTYPES[st.qtype])} · har savolga ${st.timer} soniya</p></div></aside></div></div>${foot(null, "questions")}`;
    body.oninput = e => { const tg = e.target; if (tg.id === "sTitle") P.title = tg.value; if (tg.id === "sSub") st.subject = tg.value; if (tg.id === "sCount") st.count = Math.max(3, Math.min(maxQuestions, +tg.value || 10)); save(); };
    body.onchange = e => { if (e.target.id === "sLang") { st.lang = e.target.value; save(); } };
    body.onclick = e => {
      const pick = (sel, key, num) => { const b = e.target.closest(sel + " button"); if (b) { st[key] = num ? +b.dataset.v : b.dataset.v; $$(sel + " button").forEach(x => x.classList.toggle("on", x === b)); save(); return true; } };
      if (pick("#sType", "qtype")) { $(".crumb-topic").textContent = "Quiz · " + QTYPES[st.qtype]; }
      pick("#sTimer", "timer", true); pick("#sLevel", "level");
      if (pick("#sRatio", "ratio") && st.ratio === "9:16" && !st.fast) { st.fast = true; $$("#sFast button").forEach(x => x.classList.toggle("on", x.dataset.v === "1")); toast(`9:16 Shorts: tez rejim yoqildi — taymer ${st.timer} s o'rniga 3 s, savol va javob tezroq almashadi. «Oddiy» ni bossangiz taymer ${st.timer} s qoladi.`); }
      const fb = e.target.closest("#sFast button"); if (fb) { st.fast = fb.dataset.v === "1"; $$("#sFast button").forEach(x => x.classList.toggle("on", x === fb)); save(); }
    };
  }

  /* ---------- 2. Savollar ---------- */
  function instructions() {
    const st = P.settings, tp = topicOf("quiz", P.topic), n = nOpts(P), lang = langName(st.lang);
    const lvl = { oson: "easy, well-known facts", orta: "medium difficulty", qiyin: "hard, for experts, tricky but fair" }[st.level];
    const shape = { pick3: `"o": exactly 3 short answer options, "a": index (0-2) of the correct option, "explain": one short interesting fact`,
      logo: `EVERY question is about identifying a brand by its LOGO and nothing else: "q": a short question such as "Whose logo is hidden here?" / "Which brand does this logo belong to?" (vary the wording, do NOT ask about models, founders, history or products), "o": 3 brand names (only one correct, the other two from the same industry and similar looking), "a": index of the correct one, "explain": one short fact about the brand. "imgQ": English photo search query showing the product or storefront with the brand logo clearly visible (e.g. "Ford Mustang front grille logo close up")`,
      detective: `"q": a short mystery scene + the question "Who is guilty?" style, "o": exactly 3 suspects (short labels), "a": index of the guilty suspect, "explain": 1-2 sentences WHY (the clue), so viewers can reason it out`,
      compare: `"q": a comparison question (which is bigger/faster/older/more expensive…), "o": exactly 2 item names, "a": index of the correct one, "explain": the real values (e.g. "Burj Khalifa — 828 m, Eiffel — 330 m"), "image2": English stock-photo search query for the second item`,
      yesno: `"q": a surprising statement or question, "o": ${JSON.stringify(YESNO[st.lang] || YESNO.en)}, "a": 0 for yes or 1 for no, "explain": short proof`,
      oddout: `"q": a short spoken prompt such as "Farqlisini toping!", "o": exactly one short name of the odd object, "a": 0, "explain": a short clue; describe the target clearly in the image prompt` }[st.qtype];
    const imageSpec = st.qtype === "oddout"
      ? `"image": detailed English prompt for one ${st.ratio === "9:16" ? "portrait board with a 5-column grid" : "wide landscape board with a 10-column grid"} of repeated matching objects and exactly one visibly different object matching "o", no text, labels, or watermark`
      : `"image": English stock-photo search query showing the subject in a fitting real environment (never text)`;
    return `Create a YouTube quiz video script.\nTopic: ${st.subject || tp?.brief || tp?.name || "general knowledge"}.\nLanguage of all texts: ${lang}.\nDifficulty: ${lvl}.\nNumber of questions: ${st.count}.\nEvery question must be unique and fit on screen (max 90 characters).\nOrder the questions from the easiest to the hardest (the video shows levels: easy → medium → hard → impossible).\nFor each question give: "q" (question text), ${shape}, ${imageSpec}.\nAlso give a catchy video "title" (max 60 characters) in ${lang}.\nReturn only JSON: {"title":"...","questions":[{"q":"...","o":[${n === 1 ? '"..."' : n === 2 ? '"...","..."' : '"...","...","..."'}],"a":0,"explain":"...","image":"..."${st.qtype === "compare" ? ',"image2":"..."' : ""}}]}`;
  }
  function applyAI(txt) {
    const j = JSONof(txt), qs = parseQuiz(j, nOpts(P)).map(q => ({ ...blankQ(), ...q }));
    // rasm/niqob/belgilar va savol ovozi SAVOL MATNI bo'yicha o'z savoliga bog'lanadi (qator raqami bilan emas)
    const rb = rebind(P.questions, qs, { key: q => q.q, media: ["image", "image2", "mask", "marks", "answerPoint", "vq", "va"] });
    confirmReplace("savol", P.questions.length, rb.list.length, rb);
    rb.list.forEach(q => { const old = P.questions.find(o => o.id === q.id); if (q.va && old && old.o?.[old.a] !== q.o[q.a]) delete q.va; if (P.settings.qtype === "oddout" && old && old.o?.[old.a] !== q.o[q.a]) q.answerPoint = null; });
    spreadAnswers(rb.list, P.settings.qtype);
    P.questions = rb.list; keepDetached(P, rb.detached); if (j.title && !P.title) P.title = String(j.title);
    save(); const msg = rebindMsg(rb); if (msg) toast(msg, !!rb.lost); return rb.list.length;
  }
  function stQuestions(body) {
    let busy = false, placing = null;   // placing: { i, k } — detektiv belgilarini joylash
    const st = P.settings, n = () => nOpts(P), freshQ = () => ({ ...blankQ(), ...(st.qtype === "oddout" ? { q: "Farqlisini toping!" } : {}) });
    const render = () => {
      const qs = P.questions, withImg = qs.filter(q => q.image).length;
      body.innerHTML = `<div class="qpage"><div class="qtools"><div><b>${qs.length} ta savol</b> <span class="faint">· rasm: ${withImg}/${qs.length} · ${esc(QTYPES[st.qtype])}</span></div>
        <div class="row wrap"><button class="btn sm ${qs.length ? "ghost" : "gold"}" id="qAI">${busy ? '<span class="spin"></span> Yozilmoqda…' : icon("sparkle") + " AI bilan yozish"}</button><button class="btn sm ghost" id="qExt">${icon("ext")} Tashqi AI orqali</button>
          <button class="btn sm ${qs.length && withImg < qs.length ? "gold" : "ghost"}" id="qGen" title="Dastur ichida Google Flow orqali rasm yaratish">${icon("sparkle")} Rasm yaratish</button><button class="btn sm ghost" id="qCopy" title="Barcha rasm promptlarini nusxalash">${icon("copy")} Promptlarni nusxalash</button><button class="btn sm ghost" id="qFiles">${icon("image")} Rasmlarni tanlash</button><button class="btn sm ghost" id="qAdd">${icon("plus")} Savol qo'shish</button>${!["yesno", "oddout"].includes(P.settings.qtype) ? `<button class="btn sm ghost desk-only" id="qMix" title="To'g'ri javobni A/B/C orasida aralashtiradi">${icon("refresh")} Aralashtirish</button>` : ""}</div></div>
        <div class="err-msg" id="qErr"></div>
        ${qs.length ? `<div class="qz-grid">${qs.map((q, i) => card(q, i)).join("")}</div>` : `<div class="empty-state box"><h3>Savollar yo'q</h3><p>"AI bilan yozish" yoki "Tashqi AI orqali" tugmasini bosing — yoki savollarni qo'lda qo'shing.</p></div>`}</div>${foot("setup", "voice")}`;
      body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); }); paintIcons(body);
      body.querySelectorAll(".qz-img").forEach(sl => { const im = sl.querySelector("img"), mk = sl.querySelector(".qz-mask"), point = sl.querySelector(".qz-answer-point"); if (!im || (!mk && !point)) return; const i = +sl.dataset.img.split(":")[0], fix = () => { const q = P.questions[i]; if (!im.clientWidth || !im.naturalWidth) return; const bw = im.clientWidth, bh = im.clientHeight, sc = Math.min(bw / im.naturalWidth, bh / im.naturalHeight), w = im.naturalWidth * sc, h = im.naturalHeight * sc, x0 = (bw - w) / 2, y0 = (bh - h) / 2; if (mk && q?.mask) { mk.style.left = x0 + q.mask.cx * w + "px"; mk.style.top = y0 + q.mask.cy * h + "px"; mk.style.width = q.mask.size * Math.min(w, h) + "px"; } if (point && q?.answerPoint) { point.style.left = x0 + q.answerPoint.x * w + "px"; point.style.top = y0 + q.answerPoint.y * h + "px"; } }; im.complete ? fix() : im.addEventListener("load", fix); });
    };
    const imgSlot = (q, i, k) => { const url = k ? q.image2 : q.image;
      return `<div class="qz-img${placing?.i === i ? " placing" : ""}" data-img="${i}:${k}">${url ? `<img src="${esc(url)}" alt="" draggable="false">` : `<span>${icon("image")} Rasm tanlash</span>`}
        ${!k && st.qtype === "logo" && q.mask && url ? `<i class="qz-mask" style="left:${q.mask.cx * 100}%;top:${q.mask.cy * 100}%;width:${q.mask.size * 100}%"><b>?</b></i>` : ""}
        ${!k && st.qtype === "detective" && url ? (q.marks || [{ x: .22, y: .55 }, { x: .5, y: .5 }, { x: .78, y: .55 }]).map((m, j) => `<i class="qz-mark" style="left:${m.x * 100}%;top:${m.y * 100}%">${"ABC"[j]}</i>`).join("") : ""}
        ${!k && st.qtype === "oddout" && q.answerPoint && url ? `<i class="qz-answer-point" style="left:${q.answerPoint.x * 100}%;top:${q.answerPoint.y * 100}%"></i>` : ""}
        <div class="qz-imgbtns"><button class="btn xs" data-qone="${i}:${k}" title="Rasm yaratish (Flow / AI)">${icon("sparkle")} <span class="mob-only">Rasm yaratish</span></button><button class="btn xs desk-only" data-paste="${i}:${k}" title="Buferdan qo'yish">${icon("paste")}</button><button class="btn xs desk-only" data-stock="${i}:${k}" title="Pinterest'dan qidirish">${icon("search")}</button>${url ? `<button class="btn xs" data-imgx="${i}:${k}">${icon("x")}</button>` : ""}</div></div>`; };
    const card = (q, i) => `<div class="qz-card" data-i="${i}"><div class="qz-head"><span class="qnum">${i + 1}</span>${st.qtype === "oddout"
      ? `<input class="input qz-image-prompt" data-imgq="${i}" value="${esc(q.imgQ || "")}" placeholder="AI rasm prompti (inglizcha), masalan: apple grid, one green pear">`
      : `<span class="faint">${esc(q.imgQ || "")}</span>`}<button class="icon-btn sm" data-del="${i}">${icon("trash")}</button></div>
      <div class="qz-imgs${st.qtype === "compare" ? " two" : ""}">${imgSlot(q, i, 0)}${st.qtype === "compare" ? imgSlot(q, i, 1) : ""}</div>
      ${st.qtype === "logo" && q.image ? `<div class="qz-tool"><button class="btn xs gold" data-mask="${i}">${icon("eyeX")} Logoni yashirish</button><span class="faint">Rasmni bosing — katta oynada joylaysiz</span></div>` : ""}
      ${st.qtype === "detective" && q.image ? `<div class="qz-tool"><button class="btn xs${placing?.i === i ? " on" : ""}" data-place="${i}">A B C joylash</button><span class="faint">${placing?.i === i ? `Rasm ustiga bosing: ${"ABC"[placing.k]}` : "Gumondorlar ustiga harflarni qo'ying"}</span></div>` : ""}
      ${st.qtype === "oddout" && q.image ? `<div class="qz-tool"><button class="btn xs${placing?.i === i ? " on" : ""}" data-place="${i}">${q.answerPoint ? "Javob joyini o'zgartirish" : "Javob joyini belgilang"}</button><span class="faint">${placing?.i === i ? "Rasmda boshqacha obyektni bosing" : q.answerPoint ? "Belgi to'g'ri obyekt ustidami, tekshiring" : "Boshqacha obyektni rasmda belgilang"}</span></div>` : ""}
      <textarea class="input" rows="2" data-q="${i}" placeholder="${st.qtype === "oddout" ? "Ovozda aytiladigan savol" : "Savol matni"}">${esc(q.q)}</textarea>
      ${st.qtype === "oddout" ? `<label class="qz-answer-label">Boshqacha obyekt (javob)<input class="input" data-o="${i}:0" value="${esc(q.o[0] || "")}" placeholder="Masalan: ko'k olma"></label>` : `<div class="qz-opts">${q.o.slice(0, n()).map((o, k) => `<label class="qz-opt${q.a === k ? " ok" : ""}"><input type="radio" name="a${i}" data-a="${i}:${k}" ${q.a === k ? "checked" : ""}><b>${"ABC"[k]}</b><input class="input" data-o="${i}:${k}" value="${esc(o)}" placeholder="Variant ${"ABC"[k]}"></label>`).join("")}</div>`}
      <input class="input" data-ex="${i}" value="${esc(q.explain)}" placeholder="${st.qtype === "detective" ? "Nega u aybdor? (javobdan keyin chiqadi)" : "Qiziq fakt / izoh (ixtiyoriy)"}"></div>`;
    render();
    const setImg = async (i, k, url) => { const q = P.questions[i]; if (k) q.image2 = url; else { q.image = url; if (st.qtype === "oddout") q.answerPoint = null; if (st.qtype === "logo" && !q.mask) q.mask = { cx: .5, cy: .5, size: .22 }; } save(); render(); };
    const buildQuizSlots = (onlySlot = null) => {
      const NOTXT = "no text, no letters, no captions, no watermark";
      const qRatio = st.ratio === "9:16" ? "9:16" : "16:9";
      const gridLayout = qRatio === "9:16" ? "a tall portrait board with 5 columns and 7-10 rows" : "a wide landscape board with 10 columns and 4-6 rows";
      const slots = [];
      P.questions.forEach((q, n) => {
        if (!onlySlot || (onlySlot.i === n && onlySlot.k === 0)) {
          const subj = st.qtype === "oddout" ? q.o?.[q.a] || q.q || `Savol ${n + 1}` : q.imgQ || q.o?.[q.a] || q.q || `Savol ${n + 1}`;
          const pr0 = st.qtype === "oddout"
            ? q.imgQ || `Create one single visual puzzle board on a clean white background: ${gridLayout} of small copies of ${subj}, all matching except exactly one clearly different ${q.o?.[q.a] || "object"}. Keep every object fully visible and separated, use simple colorful flat illustrations, no extra objects, text, letters, labels, borders, or watermark, ${qRatio}`
            : st.qtype === "logo"
            ? `Clean high-resolution iconic emblem or recognizable subject photograph for a logo quiz: ${subj}. Centered clear subject, bright clean framing, ${qRatio}, ${NOTXT}`
            : `Vivid high quality photograph for a quiz video: ${subj}. Clear subject, cinematic light, ${qRatio}, ${NOTXT}`;
          slots.push({ n, k: 0, label: `${n + 1}. ${q.q || q.o?.[q.a] || "Savol"}`, query: subj, prompt: pr0, name: `savol-${n + 1}`, image: q.image || null });
        }
        if (st.qtype === "compare" && (!onlySlot || (onlySlot.i === n && onlySlot.k === 1))) {
          const subj2 = q.imgQ2 || q.o?.[1 - q.a] || q.q || `Savol ${n + 1} (2-rasm)`;
          slots.push({ n, k: 1, label: `${n + 1}b. ${q.o?.[1 - q.a] || "2-rasm"}`, query: subj2, prompt: `Vivid high quality photograph for a quiz video: ${subj2}. Clear subject, cinematic light, ${qRatio}, ${NOTXT}`, name: `savol-${n + 1}b`, image: q.image2 || null });
        }
      });
      return { slots, qRatio };
    };
    const openQuizImages = async (onlySlot = null) => {
      const { slots, qRatio } = buildQuizSlots(onlySlot);
      if (!slots.length) return toast("Hamma savolda rasm bor");
      const jobs = slots.map((s, pos) => ({ index: pos, pn: s.n, field: s.k ? "image2" : "image", label: s.label, query: s.query, prompt: s.prompt, ratio: qRatio, name: s.name, hasImage: onlySlot ? false : !!s.image, image: s.image }));
      await openImageStudio({
        project: P,
        ratio: qRatio,
        settings: S,
        title: onlySlot ? `${onlySlot.i + 1}-savol rasmi` : "Savollar · Rasm generatsiyasi",
        subtitle: st.qtype === "logo" ? "Logo quiz rasmlari · Google Flow yoki fayldan" : st.qtype === "oddout" ? "Bitta rasmda takroriy obyektlar va bittasi farqli · Google Flow yoki fayldan" : "Google Flow (dastur ichida) yoki fayldan",
        jobs,
        onEach: (idx, url) => {
          const s = slots[idx];
          if (!s) return;
          const q = P.questions[s.n];
          if (!q) return;
          if (s.k) q.image2 = url;
          else { q.image = url; if (st.qtype === "oddout") q.answerPoint = null; if (st.qtype === "logo" && !q.mask) q.mask = { cx: .5, cy: .5, size: .22 }; }
          save();
          render();
        },
        onDone: () => render()
      });
    };
    const pasteImg = async (i, k) => {
      try { for (const it of await navigator.clipboard.read()) { const ty = it.types.find(x => x.startsWith("image/")); if (ty) { const r = await turon.media.save(P.id, "savol.png", await (await it.getType(ty)).arrayBuffer()); return setImg(i, k, r.url); } }
        const txt = (await navigator.clipboard.readText()).trim(); if (/^https?:/.test(txt)) { const r = await turon.media.fromUrl(P.id, txt); return setImg(i, k, r.url); } toast("Buferda rasm yo'q", true); } catch (er) { toast(errorText(er), true); }
    };
    // Pinterest qidiruvi (Pixabay/Pexels o'rniga): bitta oyna qayta ishlatiladi
    let pinTarget = null;
    const offPin = turon.pin.onPicked(async ({ url }) => {
      if (!pinTarget) return; const { i, k } = pinTarget;
      try { const r = await turon.media.fromUrl(P.id, url); await setImg(i, k, r.url); toast(`${i + 1}-savolga rasm qo'yildi`);
        if (st.qtype === "logo" && !k) openMask(i);
        else { const nx = P.questions.findIndex((q, j) => j > i && !q.image); pinTarget = nx >= 0 ? { i: nx, k: 0 } : null; if (nx >= 0) { const q = P.questions[nx]; turon.pin.open(q.imgQ || q.o[q.a] || q.q); } }
      } catch (er) { toast(errorText(er), true); }
    });
    const pinSearch = (i, k) => { const q = P.questions[i], query = st.qtype === "oddout" ? q.o?.[q.a] || q.q : (k ? q.imgQ2 : q.imgQ) || q.o[q.a] || q.q; pinTarget = { i, k }; turon.pin.open(query); toast("Pinterest ochildi: rasmni o'ng tugma bilan bosing → «Turon Gold'ga qo'yish»"); };
    // logoni yashirish: katta oyna, qizil doira + «?», sudrab joylash, o'lcham
    const openMask = async i => {
      const q = P.questions[i]; if (!q.image) return; q.mask = q.mask || { cx: .5, cy: .5, size: .22 }; const m0 = { ...q.mask };
      const v = await modal(`<h3>Logoni yashirish</h3><p class="muted" style="margin:0 0 8px">Qizil doirani logo ustiga suring. Savol tugagach, u ochilib logo ko'rinadi.</p>
        <div class="mask-ed" id="mkEd"><img src="${esc(q.image)}" alt="" draggable="false"><i class="qz-mask big" id="mkC"><b>?</b></i></div>
        <div class="sl-row" style="margin-top:10px"><span style="width:auto">O'lchami</span><input type="range" min="6" max="70" id="mkS" value="${Math.round(q.mask.size * 100)}"><span id="mkV">${Math.round(q.mask.size * 100)}%</span></div>`,
        [{ v: "cancel", l: "Bekor qilish", cls: "ghost" }, { v: "ok", l: "Tayyor", cls: "gold" }],
        cc => { const ed = cc.querySelector("#mkEd"), c = cc.querySelector("#mkC"), img = ed.querySelector("img"), place = () => { c.style.left = q.mask.cx * 100 + "%"; c.style.top = q.mask.cy * 100 + "%"; c.style.width = q.mask.size * Math.min(img.clientWidth, img.clientHeight) + "px"; }; place(); img.onload = place;
          let drag = false; const at = e => { const r = ed.querySelector("img").getBoundingClientRect(); q.mask.cx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); q.mask.cy = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); place(); };
          ed.addEventListener("pointerdown", e => { drag = true; ed.setPointerCapture(e.pointerId); at(e); }); ed.addEventListener("pointermove", e => { if (drag) at(e); }); ed.addEventListener("pointerup", () => { drag = false; });
          cc.querySelector("#mkS").addEventListener("input", e => { q.mask.size = +e.target.value / 100; cc.querySelector("#mkV").textContent = e.target.value + "%"; place(); }); });
      if (v !== "ok") q.mask = m0; save(); render();
    };
    const stock = async (i, k) => {
      const q = P.questions[i]; let query = st.qtype === "oddout" ? q.o?.[q.a] || q.q : (k ? q.imgQ2 : q.imgQ) || q.o[q.a] || q.q, list = [], err = "";
      const search = async () => { list = []; err = ""; for (const provider of ["pixabay", "pexels"]) { try { list = await turon.stock.search({ provider, query, ratio: st.ratio }); if (list.length) break; } catch (er) { err = errorText(er); } } };
      await search();
      const v = await modal(`<h3>Rasm qidirish</h3><div class="row"><input class="input grow" id="skQ" value="${esc(query)}"><button class="btn" id="skGo">${icon("search")}</button></div>
        <div class="sk-grid" id="skGrid">${list.map((x, j) => `<button class="sk-item" data-sk="${j}"><img src="${esc(x.thumb)}" alt=""></button>`).join("") || `<p class="faint">${esc(err || "Hech narsa topilmadi. Sozlamalarda Pixabay yoki Pexels kalitini qo'shing.")}</p>`}</div>`, [{ v: "cancel", l: t("Yopish"), cls: "ghost" }],
        cc => { cc.addEventListener("click", async ev => {
          if (ev.target.closest("#skGo")) { query = cc.querySelector("#skQ").value; await search(); cc.querySelector("#skGrid").innerHTML = list.map((x, j) => `<button class="sk-item" data-sk="${j}"><img src="${esc(x.thumb)}" alt=""></button>`).join("") || `<p class="faint">${esc(err || "Hech narsa topilmadi")}</p>`; }
          const it = ev.target.closest("[data-sk]"); if (it) { const x = list[+it.dataset.sk]; cc.querySelector('[data-mv="cancel"]').click(); try { const r = await turon.media.fromUrl(P.id, x.full); setImg(i, k, r.url); } catch (er) { toast(errorText(er), true); } }
        }); });
      void v;
    };
    body.onclick = async e => {
      const tg = e.target;
      if (tg.closest("#qAdd")) { P.questions.push(freshQ()); save(); render(); }
      if (tg.closest("#qMix")) { spreadAnswers(P.questions, P.settings.qtype); save(); render(); toast("To'g'ri javoblar aralashtirildi"); }
      const del = tg.closest("[data-del]"); if (del) { P.questions.splice(+del.dataset.del, 1); save(); render(); return; }
      const pa = tg.closest("[data-paste]"); if (pa) { const [i, k] = pa.dataset.paste.split(":").map(Number); return pasteImg(i, k); }
      const sk = tg.closest("[data-stock]"); if (sk) { const [i, k] = sk.dataset.stock.split(":").map(Number); return pinSearch(i, k); }
      const mk = tg.closest("[data-mask]"); if (mk) return openMask(+mk.dataset.mask);
      const ix = tg.closest("[data-imgx]"); if (ix) { const [i, k] = ix.dataset.imgx.split(":").map(Number); if (k) P.questions[i].image2 = null; else { P.questions[i].image = null; P.questions[i].answerPoint = null; } save(); render(); return; }
      const pl = tg.closest("[data-place]"); if (pl) { placing = placing?.i === +pl.dataset.place ? null : { i: +pl.dataset.place, k: 0 }; render(); return; }
      const slot = tg.closest("[data-img]");
      if (slot && !tg.closest("button")) {
        const [i, k] = slot.dataset.img.split(":").map(Number), q = P.questions[i], url = k ? q.image2 : q.image, imgEl = slot.querySelector("img");
        if (url && !k && st.qtype === "logo") return openMask(i);
        if (url && imgEl && !k && (st.qtype === "detective" || st.qtype === "oddout") && placing?.i === i) {
          const r = imgEl.getBoundingClientRect(), nw = imgEl.naturalWidth || r.width, nh = imgEl.naturalHeight || r.height, scale = Math.min(r.width / nw, r.height / nh), w = nw * scale, h = nh * scale;
          const left = r.left + (r.width - w) / 2, top = r.top + (r.height - h) / 2;
          if (e.clientX < left || e.clientX > left + w || e.clientY < top || e.clientY > top + h) return;
          const x = (e.clientX - left) / w, y = (e.clientY - top) / h;
          if (st.qtype === "oddout") { q.answerPoint = { x, y }; placing = null; }
          else { q.marks = q.marks || [{ x: .22, y: .55 }, { x: .5, y: .5 }, { x: .78, y: .55 }]; q.marks[placing.k] = { x, y }; placing.k++; if (placing.k > 2) placing = null; }
          save(); render(); return;
        }
        try { const [f] = await turon.media.import(P.id, "image", false); if (f) setImg(i, k, f.url); } catch (er) { toast(errorText(er), true); }
      }
      const qone = tg.closest("[data-qone]"); if (qone) { const [i, k] = qone.dataset.qone.split(":").map(Number); return openQuizImages({ i, k }); }
      if (tg.closest("#qCopy")) {
        const { slots } = buildQuizSlots(null);
        if (!slots.length) return toast("Avval savollar qo'shing", true);
        return copyText(slots.map((s, k) => `${k + 1}. ${s.prompt}`).join("\n\n"));
      }
      if (tg.closest("#qFlow") || tg.closest("#qFlowAuto") || tg.closest("#qGen")) return openQuizImages(null);
      if (tg.closest("#qFiles")) {
        try { const files = await turon.media.import(P.id, "image", true); if (!files.length) return;
          // raqamli fayllar savol raqamiga ("3.png"), "3b.png" — taqqoslash savolining 2-rasmi; takror/chegaradan tashqari raqam qo'yilmaydi
          let k = P.questions.findIndex(q => !q.image); if (k < 0) k = P.questions.length;
          const r = bulkAssign(files, Math.max(P.questions.length, k + files.length), { start: k, second: st.qtype === "compare" }); let replaced = 0;
          r.assign.forEach(({ idx, file, second }) => { while (P.questions.length <= idx) P.questions.push(freshQ()); const q = P.questions[idx]; if (second) { if (q.image2) replaced++; q.image2 = file.url; } else { if (q.image) replaced++; q.image = file.url; if (st.qtype === "oddout") q.answerPoint = null; if (st.qtype === "logo" && !q.mask) q.mask = { cx: .5, cy: .5, size: .22 }; } });
          save(); render(); const rep = bulkReport(r, replaced); toast(rep.text, rep.problem); } catch (er) { toast(errorText(er), true); }
      }
      if (tg.closest("#qExt")) externalAI({ title: "Savollarni tashqi AI'da yozish", blocks: [{ label: "Savollar", text: instructions() }], placeholder: "AI javobini (JSON) shu yerga qo'ying", apply: txt => { const k = applyAI(txt); render(); return k; } });
      if (tg.closest("#qAI") && !busy) {
        if (P.questions.some(q => q.q) && !await confirmBox("Savollar qayta yoziladi", "Hozirgi savollar yangilariga almashadi (rasmlar tartib bo'yicha saqlanadi).", "Davom etish")) return;
        busy = true; render(); $("#qErr").textContent = "";
        try { const k = applyAI(await turon.ai.text({ ...textModel(S()), json: true, temperature: .9, prompt: instructions() })); toast(k + " ta savol tayyor"); }
        catch (er) { busy = false; render(); $("#qErr").textContent = errorText(er); return; }
        busy = false; render();
      }
    };
    body.oninput = e => {
      const tg = e.target, d = tg.dataset;
      if (d.q) P.questions[+d.q].q = tg.value;
      if (d.imgq) P.questions[+d.imgq].imgQ = tg.value;
      if (d.o) {
        const [i, k] = d.o.split(":").map(Number), q = P.questions[i];
        if (st.qtype === "oddout" && k === q.a && q.o[k] !== tg.value) {
          q.answerPoint = null; delete q.va;
          const card = tg.closest(".qz-card"); card?.querySelector(".qz-answer-point")?.remove();
          const place = card?.querySelector("[data-place]"); if (place) place.textContent = "Javob joyini belgilang";
          const hint = place?.nextElementSibling; if (hint) hint.textContent = "Boshqacha obyektni rasmda belgilang";
        }
        q.o[k] = tg.value;
      }
      if (d.ex) P.questions[+d.ex].explain = tg.value;
      if (d.msize) { const q = P.questions[+d.msize]; q.mask = { ...(q.mask || { cx: .5, cy: .5 }), size: +tg.value / 100 }; const m = tg.closest(".qz-card").querySelector(".qz-mask"); if (m) m.style.width = tg.value + "%"; }
      save();
    };
    body.onchange = e => { const d = e.target.dataset; if (d.a) { const [i, k] = d.a.split(":").map(Number); P.questions[i].a = k; save(); render(); } };
    return () => offPin();
  }

  /* ---------- 3. Ovoz ---------- */
  function stVoice(body) {
    let busy = false, actx = null, src = null;
    // diktor: savol + variantlar, keyin to'g'ri javob + qisqa izoh
    const optsText = q => ["yesno", "oddout"].includes(P.settings.qtype) ? "" : " " + (q.o || []).slice(0, nOpts(P)).map((o, k) => "ABC"[k] + ": " + String(o).replace(/[.!?]+$/, "")).join(". ") + ".";
    const ansText = q => answerText(P, q) + (P.settings.qtype !== "detective" && q.explain ? ". " + q.explain : "");
    const lines = () => P.questions.flatMap((q, i) => [{ i, k: "vq", text: q.q + optsText(q) }, { i, k: "va", text: ansText(q) }]);
    // eski diktor ovozi yangi matn yoki boshqa ovoz manbai bilan ogohlantirishsiz qolmasin
    const clipWarn = (c, x) => !c ? "" : c.text !== undefined && c.text !== x.text ? ` <span class="pill bad" title="Matn o'zgargan — eski ovoz mos emas">matn o'zgargan</span>` : (c.src || "gemini") !== P.voice.mode ? ` <span class="pill bad" title="Bu ovoz boshqa manbadan">boshqa manba</span>` : c.exact === false ? ` <span class="pill" title="Pauzalar bo'yicha taxminiy kesim">taxminiy</span>` : "";
    const play = async c => { try { src?.stop(); actx = actx || new AudioContext(); const b = await loadBuffer(c.url); src = actx.createBufferSource(); src.buffer = b; src.connect(actx.destination); src.start(0, c.off || 0, c.dur); } catch (er) { toast(errorText(er), true); } };
    const render = () => {
      const L = lines(), have = L.filter(x => P.questions[x.i][x.k]).length;
      body.innerHTML = `<div class="qpage"><div class="box voice-top"><div class="field"><label>Ovoz</label><div class="seg" id="vM">
        <button data-v="gemini" class="${P.voice.mode === "gemini" ? "on" : ""}">${icon("sparkle")} AI ovozi</button><button data-v="single" class="${P.voice.mode === "single" ? "on" : ""}">${icon("mic")} Tayyor ovoz</button><button data-v="none" class="${P.voice.mode === "none" ? "on" : ""}">${icon("volX")} Ovozsiz</button></div></div><span class="muted">${have}/${L.length} qatorda ovoz</span></div>
        ${P.voice.mode === "gemini" ? `<div class="box stack" style="margin:12px 0"><div class="row"><label class="lbl-sm">Diktor</label><select class="input" id="vName" style="width:260px">${VOICES.map(([n, d]) => `<option value="${n}" ${P.voice.name === n ? "selected" : ""}>${n.startsWith("az:") ? d : n + " — " + d}</option>`).join("")}</select>
          <button class="btn gold" id="vGen" ${busy ? "disabled" : ""}>${busy ? '<span class="spin"></span> Yaratilmoqda…' : icon("sparkle") + " Yetishmaganlarini yaratish"}</button></div><div class="err-msg" id="vErr"></div></div>` : ""}
        ${P.voice.mode === "single" ? `<div class="box stack" style="margin:12px 0"><b>Matnni nusxalang → o'qib yozdiring (gaplar orasida qisqa pauza) → audioni yuklang — dastur gaplarga o'zi bo'ladi</b>
          <div class="row"><button class="btn" id="vCopy">${icon("copy")} Matnni nusxalash</button><button class="btn gold" id="vImp" ${busy ? "disabled" : ""}>${busy ? '<span class="spin"></span> Bo\'linmoqda…' : icon("upload") + " Audio yuklash"}</button>${P.voice.single ? `<button class="btn" id="vRecut" ${busy ? "disabled" : ""}>${icon("refresh")} Qayta bo'lish</button><span class="muted">${esc(P.voice.single.name)}</span>` : ""}</div></div>` : ""}
        ${P.voice.mode !== "none" ? `<div class="box"><div class="vlines">${L.map((x, n) => { const c = P.questions[x.i][x.k]; return `<div class="vline"><span class="qnum">${x.i + 1}${x.k === "va" ? "✓" : ""}</span><span class="vtext">${esc(x.text)}</span><span class="vdur">${c ? fmt(c.dur) : '<span class="faint">—</span>'}${clipWarn(c, x)}</span><button class="icon-btn sm" data-vp="${n}" ${c ? "" : "disabled"}>${icon("play")}</button></div>`; }).join("")}</div></div>` : ""}</div>${foot("questions", "studio", "Montajga o'tish")}`;
      body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); }); paintIcons(body);
    };
    render();
    body.onchange = e => { if (e.target.id === "vName") { P.voice.name = e.target.value; P.questions.forEach(q => { delete q.vq; delete q.va; }); save(); render(); } };
    body.onclick = async e => {
      const tg = e.target, L = lines();
      const m = tg.closest("#vM button"); if (m) { const to = m.dataset.v, other = L.filter(x => { const c = P.questions[x.i][x.k]; return c && (c.src || "gemini") !== to; }).length;
        P.voice.mode = to; save(); render(); if (other && to !== "none") toast(`${other} ta qatorda boshqa manbaning ovozi qoldi — ular belgilandi. Yangilash uchun ovozni qayta yarating yoki yuklang.`, true); else if (to === "none" && other) toast("Ovozsiz rejim: eksportda diktor ovozi ishlatilmaydi (oldingi ovozlar o'chirilmadi).");
        return; }
      if (tg.closest("#vCopy")) copyText(L.map(x => x.text).join("\n"));
      const vp = tg.closest("[data-vp]"); if (vp) { const x = L[+vp.dataset.vp]; play(P.questions[x.i][x.k]); }
      if (tg.closest("#vRecut") && !busy && P.voice.single?.url) {
        busy = true; render();
        try {
          const r = await cutVoice(P.voice.single.url, L.map(x => x.text), P.settings.lang);
          L.forEach((x, n) => { P.questions[x.i][x.k] = { url: P.voice.single.url, off: r.segs[n].off, dur: r.segs[n].dur, src: "single", text: x.text, exact: !!r.exact }; });
          save(); toast(r.exact ? `${L.length} ta qator qayta aniq bo'lindi` : `Taxminiy kesim — kadrlar bilan to'liq sinxron emas. ${r.note || ""}`, !r.exact);
        } catch (er) { toast(errorText(er), true); }
        busy = false; render(); return;
      }
      if (tg.closest("#vImp") && !busy) {
        try { const [f] = await turon.media.import(P.id, "audio", false); if (!f) return; busy = true; render();
          P.voice.single = { url: f.url, name: f.name, dur: await durationOf(f.url) };
          const r = await cutVoice(f.url, L.map(x => x.text), P.settings.lang);
          L.forEach((x, n) => { P.questions[x.i][x.k] = { url: f.url, off: r.segs[n].off, dur: r.segs[n].dur, src: "single", text: x.text, exact: !!r.exact }; }); save(); toast(r.exact ? `${L.length} ta qator matn bo'yicha aniq bo'lindi` : `Taxminiy kesim (pauzalar bo'yicha) — aniq sinxron emas. ${r.note || ""}`, !r.exact);
        } catch (er) { toast(errorText(er), true); }
        busy = false; render();
      }
      if (tg.closest("#vGen") && !busy) {
        busy = true; render(); const todo = L.filter(x => { const c = P.questions[x.i][x.k]; return !c || (c.text !== undefined && c.text !== x.text) || (c.src || "gemini") !== "gemini" || (c.voice && c.voice !== P.voice.name); });   // matn, manba yoki diktor o'zgargan qatorlar ham qayta yaratiladi
        try { for (const [n, x] of todo.entries()) { const b = $("#vGen"); if (b) b.innerHTML = `<span class="spin"></span> ${n + 1}/${todo.length}`;
            const r = await turon.ai.tts({ model: models(S()).tts, text: x.text, voice: P.voice.name, style: `Say it like an energetic quiz show host, in ${langName(P.settings.lang)}`, projectId: P.id, name: `q${x.i + 1}${x.k}` });
            P.questions[x.i][x.k] = { url: r.url, off: 0, dur: r.duration, text: x.text, src: "gemini", voice: P.voice.name }; save(); }
        } catch (er) { busy = false; render(); const v = $("#vErr"); if (v) v.textContent = errorText(er); return; }
        busy = false; render(); toast("Ovozlar tayyor");
      }
    };
    return () => { try { src?.stop(); actx?.close(); } catch {} };
  }

  /* ---------- 5. SEO ---------- */
  function stSeo(body) {
    body.innerHTML = `<div class="qpage"><div class="box stack" style="max-width:1000px;margin:0 auto">
      <div class="row" style="justify-content:space-between"><h3 style="margin:0">YouTube SEO</h3><div class="row"><button class="btn" id="oExt">${icon("ext")} Tashqi AI orqali</button><button class="btn gold" id="oGen">${icon("sparkle")} AI bilan yozish</button></div></div>
      <div class="field"><label>Sarlavha</label><div class="row"><input class="input grow" id="oT" value="${esc(P.seo.title)}"><button class="btn sm" data-oc="oT">${icon("copy")}</button></div></div>
      <div class="field"><label>Tavsif</label><textarea class="input" id="oD" rows="10">${esc(P.seo.desc)}</textarea><button class="btn sm" data-oc="oD" style="align-self:flex-start">${icon("copy")} Nusxalash</button></div>
      <div class="field"><label>Teglar</label><div class="row"><input class="input grow" id="oG" value="${esc(P.seo.tags)}"><button class="btn sm" data-oc="oG">${icon("copy")}</button></div></div>
      <div class="err-msg" id="oErr"></div></div></div>${foot("studio", null)}`;
    const seoPrompt = () => `Write YouTube SEO in ${langName(P.settings.lang)} for a quiz video. Title idea: ${P.title}. Type: ${QTYPES[P.settings.qtype]}. Questions: ${P.questions.slice(0, 12).map(q => q.q).join(" | ")}.\nReturn only JSON {"title":"max 70 chars, clickable, with a challenge","description":"hook + what is inside + ask viewers to write their score in comments + subscribe call","tags":"comma separated, 15-25 tags"}`;
    const applySeo = txt => { const j = JSONof(txt); P.seo = { title: j.title || "", desc: j.description || "", tags: Array.isArray(j.tags) ? j.tags.join(", ") : j.tags || "" }; save(); stSeo(body); paintIcons(body); return true; };
    body.oninput = e => { const m = { oT: "title", oD: "desc", oG: "tags" }[e.target.id]; if (m) { P.seo[m] = e.target.value; save(); } };
    body.onclick = async e => {
      const c = e.target.closest("[data-oc]"); if (c) copyText($("#" + c.dataset.oc).value);
      if (e.target.closest("#oExt")) externalAI({ title: "SEO'ni tashqi AI'da yozish", blocks: [{ label: "SEO", text: seoPrompt() }], placeholder: "AI javobini (JSON) shu yerga qo'ying", apply: applySeo });
      if (e.target.closest("#oGen")) { const b = e.target.closest("#oGen"); b.innerHTML = '<span class="spin"></span>'; try { applySeo(await turon.ai.text({ ...textModel(S()), json: true, prompt: seoPrompt() })); } catch (er) { $("#oErr").textContent = errorText(er); b.innerHTML = icon("sparkle") + " AI bilan yozish"; } }
    };
    body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); });
  }

  go(STEPS.some(s => s[0] === P.step) ? P.step : "setup");
  return () => { if (cleanupStep) cleanupStep(); turon.projects.save(P); };
}
