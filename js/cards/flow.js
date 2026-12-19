// Turon Gold "Comparison" (kartochkalar lentasi): 1 Mavzu → 2 Ro'yxat → 3 Rasmlar → 4 Montaj (diktor, musiqa, eksport) → 5 SEO
import { capStrip } from "../core/capstrip.js";
import { $, $$, esc, icon, uid, toast, errorText, debounce, copyText, modal, confirmBox, fmt, paintIcons, TYPING, hasChapterBlock } from "../ui.js";
import { musicLibHTML, musicLibEvent, stopMusicPreview } from "../core/musiclib.js";
import { LANGS, langName, textModel, models, VOICES } from "../data.js";
import { t } from "../i18n.js";
import { externalAI, looseJSON } from "../extai.js";
import { rebind, rebindMsg, keepDetached, bulkAssign, bulkReport, confirmReplace } from "../core/rebind.js";
import { openImageStudio } from "../imggen.js";
import { Images, loadFont } from "../core/gfx.js";
import { renderWav } from "../core/audio.js";
import { exportVideo, QUALITIES, runExport } from "../core/export.js";
import { SKINS, ACCENTS, defaultCardsLook, cardsPlan, drawCards, prepareCards, scheduleCards, chapters } from "./render.js";
import { subOf, subPanelHTML, subPanelEvent, subDraggable, SUB_DUR } from "../core/subscribe.js";

const JSONof = looseJSON;
const IDEAS = {
  levels: [["every level of radiation exposure and what it does to the human body (family friendly, no gore)", "Radiatsiya darajalari"], ["how every country wakes up in the morning", "Har davlat qanday uyg'onadi"], ["every level of temperature from absolute zero to the core of the sun", "Harorat darajalari"],
    ["every day without sleep and what happens to your body", "Uyqusiz kunlar"], ["a day on every planet of the solar system", "Har sayyorada bir kun"], ["every level of wealth from 1 dollar to a trillion", "Boylik darajalari"], ["every phobia explained", "Har bir fobiya"], ["every level of ocean depth", "Okean chuqurligi"]],
  evo: [["the evolution of phones", "Telefonlar"], ["the evolution of cars", "Mashinalar"], ["the evolution of money", "Pul"], ["the evolution of computers", "Kompyuterlar"], ["the evolution of cameras", "Kameralar"], ["the evolution of watches", "Soatlar"], ["the evolution of houses", "Uylar"], ["the evolution of football balls", "Futbol to'plari"]]
};
const STYLE = {
  levels: "Bold clean 2D comic illustration, thick black outlines, flat vivid saturated colors, simple cel shading, expressive cartoon faces, detailed background",
  evo: "Photorealistic studio product photograph, 85mm lens, ultra detailed real materials and textures"
};
const HERO = "a cheerful young man with short dark curly hair, light brown skin, round face, wearing a teal hoodie and jeans";

export function newCardsProject(skin = "levels") {
  skin = skin === "evo" ? "evo" : "levels";
  return { id: uid(), version: 1, kind: "cards", template: "cards", topic: skin, skin, name: SKINS[skin].name, title: "", step: "topic",
    settings: { ratio: "16:9", lang: "uz", count: 24, subject: "", per: 4, hero: skin === "levels" ? HERO : "", style: STYLE[skin] },
    items: [], look: defaultCardsLook(skin), seo: { title: "", titles: [], desc: "", tags: "", thumb: "" }, export: { quality: "1080p" } };
}
function migrate(P) {
  P.look = { ...defaultCardsLook(P.skin), ...P.look, vol: { ...defaultCardsLook(P.skin).vol, ...(P.look?.vol || {}) } };
  P.seo = { title: "", titles: [], desc: "", tags: "", thumb: "", ...(P.seo || {}) };
  P.items = (P.items || []).map(x => ({ id: x.id || uid(), badge: "", title: "", desc: "", prompt: "", image: null, ...x }));
  return P;
}
const imgPrompt = (P, x) => P.skin === "evo"
  ? `${P.settings.style}. Subject: ${x.prompt || x.title}${x.badge ? ` (as it looked in ${x.badge})` : ""}. One single object centered, dark seamless studio background, dramatic soft rim light, subtle reflection on the floor, vertical composition, no text, no logos, no letters, no numbers, no watermark`
  : `${P.settings.style}. ${P.settings.hero ? `Recurring main character, identical in every image: ${P.settings.hero}. ` : ""}Scene: ${x.prompt || x.title}. Vertical composition, the character large in the frame with an expressive face, background that clearly shows the situation, no text, no letters, no numbers, no captions, no watermark`;

const STEPS = [["topic", "Mavzu"], ["list", "Ro'yxat"], ["images", "Rasmlar"], ["studio", "Montaj"], ["seo", "SEO"]];
export function openCards(view, P, ctx) {
  migrate(P);
  const S = () => ctx.settings();
  let cleanupStep = null, saving = 0;
  const save = debounce(async () => { const my = ++saving; status(t("Saqlanmoqda…"), true); renderSteps(); try { await turon.projects.save(P); if (my === saving) status(t("Saqlandi")); } catch (e) { toast(errorText(e), true); } }, 500);
  view.innerHTML = `<div class="qflow"><header class="qtop"><div class="qtop-left"><button class="btn sm ghost" id="cBack">${icon("chevL")} ${t("Loyihalar")}</button>
    <div class="crumb"><span class="crumb-topic" id="cTopic">Comparison · ${esc(SKINS[P.skin].name)}</span><input class="crumb-name" id="cName" value="${esc(P.name)}"></div></div><nav class="steps" id="cSteps"></nav><div class="qtop-right" id="qTopRight"><span class="saved" id="cSaved">${icon("check")} ${t("Saqlandi")}</span></div></header><div class="qbody" id="cBody"></div></div>`;
  function status(txt, busy) { const s = $("#cSaved"); if (s) s.innerHTML = (busy ? '<span class="spin"></span> ' : icon("check")) + esc(txt); }
  $("#cBack").onclick = async () => { await turon.projects.save(P); ctx.exit(); };
  $("#cName").oninput = e => { P.name = e.target.value || SKINS[P.skin].name; save(); };
  const can = st => st === "topic" || st === "list" || P.items.length > 0;
  function renderSteps() { const cur = STEPS.findIndex(s => s[0] === P.step), nav = $("#cSteps"); nav.innerHTML = STEPS.map(([id, l], i) => `<button class="step${id === P.step ? " on" : ""}${i < cur ? " done" : ""}" data-st="${id}" ${can(id) ? "" : "disabled"}><b>${i < cur ? "✓" : i + 1}</b>${t(l)}</button>`).join(""); nav.querySelector(".step.on")?.scrollIntoView({ inline: "center", block: "nearest" }); }
  $("#cSteps").onclick = e => { const b = e.target.closest("[data-st]"); if (b && !b.disabled) go(b.dataset.st); };
  const foot = (back, next, label = next ? t("Keyingi") + ": " + t((STEPS.find(x => x[0] === next) || [, "Davom etish"])[1]) : "Davom etish") => `<footer class="qfoot"><div>${back ? `<button class="btn ghost" data-go2="${back}">${icon("chevL")} ${t("Orqaga")}</button>` : ""}</div><div class="qfoot-msg" id="footMsg"></div><div>${next ? `<button class="btn gold" data-go2="${next}">${label} ${icon("chevR")}</button>` : ""}</div></footer>`;
  function go(st) {
    if (!can(st)) { toast("Avval ro'yxatni tuzing", true); st = "list"; }
    if (cleanupStep) { try { cleanupStep(); } catch {} cleanupStep = null; }
    P.step = st; save(); renderSteps();
    const body = $("#cBody"); body.className = "qbody qbody-" + (st === "studio" ? "studio" : st);
    $("#qTopRight").querySelectorAll(".studio-only").forEach(x => x.remove());
    cleanupStep = { topic: stTopic, list: stList, images: stImages, studio: stStudio, seo: stSeo }[st](body) || null;
    body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); });
    paintIcons(body);
  }

  /* ---------- 1. Mavzu ---------- */
  function stTopic(body) {
    const st = P.settings;
    const render = () => {
      body.innerHTML = `<div class="qpage"><div class="setup-grid"><section class="box stack">
        <div class="field"><label>Ko'rinish</label><div class="cd-skins">${Object.entries(SKINS).map(([k, s]) => `<button class="cd-skin${P.skin === k ? " on" : ""}" data-skin="${k}"><i class="cd-mini ${k}">${[0, 1, 2].map(n => `<span><em></em></span>`).join("")}</i><b>${s.name}</b><small>${s.desc}</small></button>`).join("")}</div></div>
        <div class="field"><label>Mavzu</label><input class="input" id="tSub" value="${esc(st.subject)}" placeholder="${P.skin === "evo" ? "Masalan: telefonlarning 1876-yildan 2100-yilgacha evolyutsiyasi" : "Masalan: har bir fobiya va u odamga nima qiladi"}"></div>
        <div class="row wrap"><div class="field grow"><label>${t("Video tili")}</label><select class="input" id="tLang">${LANGS.map(([v, l]) => `<option value="${v}" ${st.lang === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
          <div class="field"><label>Kartochkalar soni</label><input class="input" type="number" id="tCount" min="6" max="80" value="${st.count}" style="width:110px"></div>
          <div class="field"><label>Har biriga (diktorsiz)</label><div class="seg" id="tPer">${[3, 4, 5, 6, 8].map(n => `<button data-v="${n}" class="${+st.per === n ? "on" : ""}">${n} s</button>`).join("")}</div></div></div>
        ${P.skin === "levels" ? `<div class="field"><label>Doimiy qahramon <span class="faint">— har rasmda bir xil chiqadi (inglizcha yaxshiroq)</span></label><textarea class="input" id="tHero" rows="2">${esc(st.hero)}</textarea></div>` : ""}
        <div class="field"><label>Rasm uslubi</label><textarea class="input" id="tStyle" rows="2">${esc(st.style)}</textarea></div>
      </section><aside class="setup-side"><div class="setup-cover" style="background-image:url('./assets/covers/cards-${P.skin}.jpg')"></div>
        <div class="box"><b>Comparison · ${esc(SKINS[P.skin].name)}</b><p class="muted" style="margin:6px 0 0">${P.skin === "evo" ? "Buyum eng qadimgi ko'rinishidan 2100-yilgacha: har kartochkada yil, nom va surat. Lenta chapga sekin suriladi." : "Har bir daraja — alohida kartochka: rasm, rangli nishonda qiymat, pastda sarlavha va qiziq fakt. Diktor o'qigan sari lenta suriladi."}</p></div></aside></div></div>${foot(null, "list")}`;
      body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); }); paintIcons(body);
    };
    render();
    body.oninput = e => { const tg = e.target; if (tg.id === "tSub") st.subject = tg.value; if (tg.id === "tCount") st.count = Math.max(6, Math.min(80, +tg.value || 24)); if (tg.id === "tHero") st.hero = tg.value; if (tg.id === "tStyle") st.style = tg.value; save(); };
    body.onchange = e => { if (e.target.id === "tLang") { st.lang = e.target.value; save(); } };
    body.onclick = e => {
      const sk = e.target.closest("[data-skin]");
      if (sk && sk.dataset.skin !== P.skin) { const was = P.skin; P.skin = sk.dataset.skin; P.topic = P.skin; if (st.style === STYLE[was]) st.style = STYLE[P.skin]; if (P.skin === "levels" && !st.hero) st.hero = HERO;
        P.look.accent = P.skin === "evo" ? "green" : "red"; P.look.vis = SKINS[P.skin].vis; if (P.name === SKINS[was].name) { P.name = SKINS[P.skin].name; $("#cName").value = P.name; } $("#cTopic").textContent = "Comparison · " + SKINS[P.skin].name; st.subject = ""; save(); render(); }
      const i = e.target.closest("[data-idea]"); if (i) { st.subject = i.dataset.idea; $("#tSub").value = st.subject; $$("[data-idea]").forEach(b => b.classList.toggle("on", b === i)); save(); }
      const p = e.target.closest("#tPer button"); if (p) { st.per = +p.dataset.v; $$("#tPer button").forEach(b => b.classList.toggle("on", b === p)); save(); }
    };
  }

  /* ---------- 2. Ro'yxat ---------- */
  const listPrompt = () => {
    const s = P.settings, L = langName(s.lang);
    return P.skin === "evo"
      ? `Create the list for a YouTube "evolution of" video where vertical cards scroll by in chronological order.
Theme: ${s.subject || "the evolution of an everyday object"}. Count: exactly ${s.count} cards.
Each card: "badge" = the year or era (e.g. "1983", "3000 BC", "2045"), "title" = the name of that version (2-4 words), "desc" = what was new (max 8 words), "prompt" = English description of exactly how the object looked in that year, for a studio product photo (materials, colors, shape, details).
Rules: start from the earliest real version, keep real dates and real facts accurate; about the last 20% are imaginative future concepts up to the year 2100. No brand logos in prompts.
Write "title" and "desc" in ${L}. Return only JSON {"title":"catchy video title in ${L} like 'Telefonlar evolyutsiyasi | 1876–2100'","items":[{"badge":"1876","title":"...","desc":"...","prompt":"..."}]}`
      : `Create the list for a YouTube comparison video "every level of ..." where vertical cards scroll by from the mildest to the most extreme.
Theme: ${s.subject || "every level of something surprising"}. Count: exactly ${s.count} cards.
Each card: "badge" = the short value shown in a badge (max 14 characters, e.g. "5 Sv", "40°C", "Day 3", a country name), "title" = 2-5 words, "desc" = one surprising true fact, max 14 words, "prompt" = English scene for an illustration: what the recurring main character is doing or experiencing at this level, concrete and visual.
Rules: real, accurate facts only; steady growth from low to extreme; family friendly — no blood, no gore, no injuries shown.
Write "badge", "title" and "desc" in ${L}. Return only JSON {"title":"catchy video title in ${L}","items":[{"badge":"...","title":"...","desc":"...","prompt":"..."}]}`;
  };
  function applyList(txt) {
    const j = JSONof(txt), arr = (Array.isArray(j) ? j : j.items || []).map(x => ({ badge: String(x.badge ?? x.year ?? x.value ?? "").trim().slice(0, 24), title: String(x.title || x.name || "").trim(), desc: String(x.desc || x.description || "").trim(), prompt: String(x.prompt || "").trim() })).filter(x => x.title);
    if (!arr.length) throw new Error("Javobda ro'yxat topilmadi");
    if (j.title) P.title = String(j.title).trim();
    if (j.title && Object.values(SKINS).some(s => s.name === P.name)) { P.name = P.title; $("#cName").value = P.name; }
    // rasm va ovoz kartochka SARLAVHASI bo'yicha o'z kartochkasiga bog'lanadi
    const rb = rebind(P.items, arr, { key: x => x.title, media: ["image", "voice"] });
    confirmReplace("kartochka", P.items.length, rb.list.length, rb);
    P.items = rb.list; keepDetached(P, rb.detached); save(); const msg = rebindMsg(rb); if (msg) toast(msg, !!rb.lost); return P.items.length;
  }
  function stList(body) {
    let busy = false;
    const render = () => {
      body.innerHTML = `<div class="qpage"><div class="qtools"><b>${P.items.length} ta kartochka</b><div class="row wrap"><button class="btn sm ${P.items.length ? "ghost" : "gold"}" id="lGen">${busy ? '<span class="spin"></span> Yozilmoqda…' : icon("sparkle") + " AI bilan yozish"}</button><button class="btn sm ghost" id="lExt">${icon("ext")} Tashqi AI orqali</button><button class="btn sm ghost" id="lAdd">${icon("plus")} Qo'shish</button></div></div>
        <div class="field" style="margin-bottom:10px"><label>Video sarlavhasi (kirishda chiqadi)</label><input class="input" id="lTitle" value="${esc(P.title || "")}" placeholder="${esc(P.name)}"></div>
        <div class="err-msg" id="lErr"></div>
        ${P.items.length ? `<table class="mtable cd-table"><thead><tr><th>#</th><th>${P.skin === "evo" ? "Yil" : "Nishon"}</th><th>Sarlavha</th><th>Izoh</th><th>Rasm uchun (inglizcha)</th><th></th></tr></thead><tbody>${P.items.map((x, i) => `<tr>
          <td>${i + 1}</td><td><input class="input sm" data-f="badge" data-i="${i}" value="${esc(x.badge)}" placeholder="${P.skin === "evo" ? "Yil" : "Nishon"}" style="width:110px"></td><td><input class="input sm" data-f="title" data-i="${i}" value="${esc(x.title)}" placeholder="Sarlavha"></td>
          <td><input class="input sm" data-f="desc" data-i="${i}" value="${esc(x.desc)}" placeholder="Izoh"></td><td><input class="input sm" data-f="prompt" data-i="${i}" value="${esc(x.prompt)}" placeholder="Rasm uchun (inglizcha)"></td>
          <td class="cd-acts"><button class="icon-btn sm" data-mv="${i}" data-d="-1" title="Yuqoriga" ${i ? "" : "disabled"}>${icon("up")}</button><button class="icon-btn sm" data-del="${i}">${icon("trash")}</button></td></tr>`).join("")}</tbody></table>`
          : '<div class="empty-state box"><h3>Ro\'yxat yo\'q</h3><p>"AI bilan yozish" yoki "Tashqi AI orqali" ni bosing.</p></div>'}</div>${foot("topic", "images")}`;
      body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); }); paintIcons(body);
    };
    render();
    body.oninput = e => { const d = e.target.dataset; if (d.f) { P.items[+d.i][d.f] = e.target.value; save(); } if (e.target.id === "lTitle") { P.title = e.target.value; save(); } };
    body.onclick = async e => {
      const tg = e.target;
      if (tg.closest("#lAdd")) { P.items.push({ id: uid(), badge: "", title: "Yangi", desc: "", prompt: "", image: null }); save(); render(); }
      const d = tg.closest("[data-del]"); if (d) { P.items.splice(+d.dataset.del, 1); save(); render(); }
      const mv = tg.closest("[data-mv]"); if (mv) { const i = +mv.dataset.mv; [P.items[i - 1], P.items[i]] = [P.items[i], P.items[i - 1]]; save(); render(); }
      if (tg.closest("#lExt")) externalAI({ title: "Ro'yxatni tashqi AI'da yozish", blocks: [{ label: "Ro'yxat", text: listPrompt() }], placeholder: "AI javobini (JSON) shu yerga qo'ying", apply: txt => { const n = applyList(txt); render(); return n; } });
      if (tg.closest("#lGen") && !busy) {
        if (P.items.length && !await confirmBox("Ro'yxat qayta yoziladi", "Hozirgi ro'yxat yangisiga almashadi (rasmlar tartib bo'yicha qoladi).", "Davom etish")) return;
        busy = true; render();
        try { const n = applyList(await turon.ai.text({ ...textModel(S()), json: true, temperature: .8, prompt: listPrompt() })); toast(n + " ta kartochka tayyor"); } catch (er) { busy = false; render(); $("#lErr").textContent = errorText(er); return; }
        busy = false; render();
      }
    };
  }

  /* ---------- 3. Rasmlar ---------- */
  function stImages(body) {
    let target = 0;
    const render = () => {
      const have = P.items.filter(x => x.image).length; target = Math.max(0, P.items.findIndex(x => !x.image));
      body.innerHTML = `<div class="qpage"><div class="qtools"><div><b>${have}/${P.items.length}</b> <span class="faint">· tik (9:16) rasmlar, ${P.skin === "evo" ? "qorong'i studiyada buyum surati" : "doimiy qahramon bilan komiks rasm"}</span></div>
        <div class="row wrap"><button class="btn sm ${have < P.items.length ? "gold" : "ghost"}" id="iGen" title="Dastur ichida Google Flow yoki fayldan orqali chizish">${icon("sparkle")} Rasm yaratish</button><button class="btn sm ghost" id="iCopy" title="Promptlarni nusxalash">${icon("copy")} Promptlarni nusxalash</button><button class="btn sm ghost" id="iFiles">${icon("image")} Rasmlarni tanlash</button></div></div>
        <div class="cd-grid">${P.items.map((x, i) => `<div class="cd-card${i === target ? " target" : ""}"><div class="cd-img">${x.image ? `<img src="${esc(x.image)}" alt=""><button class="fimg-x" data-rm="${i}">${icon("x")}</button>` : `<span>${i + 1}</span>`}<em>${esc(x.badge)}</em></div>
          <b>${esc(x.title)}</b><div class="row"><button class="btn xs ig-card-gen" data-one="${i}" title="Shu rasmni dastur ichida yaratish (Flow / AI)">${icon("sparkle")} <span class="mob-only">Rasm yaratish</span></button><button class="btn xs" data-cp="${i}">${icon("copy")} Prompt</button><button class="btn xs desk-only" data-paste="${i}">${icon("paste")} Qo'yish</button></div></div>`).join("")}</div></div>${foot("list", "studio", "Montajga o'tish")}`;
      body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); }); paintIcons(body);
    };
    const setImg = (i, url) => { P.items[i].image = url; save(); render(); };
    const draw = async (idx = null) => {
      const list = (idx ? idx : P.items.map((_, n) => n)).filter(n => P.items[n]);
      const jobs = list.map(n => {
        const x = P.items[n];
        return { index: n, pn: n, field: "image", label: `${n + 1}. ${x.title}`, query: x.prompt || x.title, prompt: imgPrompt(P, x), ratio: "9:16", name: `kartochka-${n + 1}`, hasImage: idx?.length === 1 ? false : !!x.image, image: x.image || null };
      });
      await openImageStudio({
        project: P,
        ratio: "9:16",
        settings: S,
        title: idx?.length === 1 ? `${idx[0] + 1}. ${P.items[idx[0]]?.title || "Kartochka"}` : "Comparison · Rasm generatsiyasi",
        subtitle: "Google Flow (dastur ichida) yoki fayldan",
        jobs,
        onEach: (n, url) => { P.items[n].image = url; save(); render(); },
        onDone: () => render()
      });
    };
    render();
    body.onclick = async e => {
      const tg = e.target;
      const rm = tg.closest("[data-rm]"); if (rm) { P.items[+rm.dataset.rm].image = null; save(); render(); return; }
      const cp = tg.closest("[data-cp]"); if (cp) copyText(imgPrompt(P, P.items[+cp.dataset.cp]));
      if (tg.closest("#iCopy")) copyText(P.items.map((x, i) => `${i + 1}. ${imgPrompt(P, x)}`).join("\n\n"));
      const one = tg.closest("[data-one]"); if (one) draw([+one.dataset.one]);
      if (tg.closest("#iFlowAuto") || tg.closest("#iFlow") || tg.closest("#iGen")) draw(null);
      const ps = tg.closest("[data-paste]");
      if (ps) { const i = +ps.dataset.paste; try { for (const it of await navigator.clipboard.read()) { const ty = it.types.find(x => x.startsWith("image/")); if (ty) { const r = await turon.media.save(P.id, "kartochka.png", await (await it.getType(ty)).arrayBuffer()); return setImg(i, r.url); } } toast("Buferda rasm yo'q", true); } catch (er) { toast(errorText(er), true); } }
      if (tg.closest("#iFiles")) { try { const files = await turon.media.import(P.id, "image", true); if (!files.length) return; const r = bulkAssign(files, P.items.length, { start: target }); let replaced = 0; r.assign.forEach(({ idx, file }) => { if (P.items[idx].image) replaced++; P.items[idx].image = file.url; }); save(); render(); const rep = bulkReport(r, replaced); toast(rep.text, rep.problem); } catch (er) { toast(errorText(er), true); } }
    };
  }

  /* ---------- 4. Montaj ---------- */
  function stStudio(body) {
    const L = P.look, res = new Images(() => { if (!playing) draw(); }); L.sub = subOf(L.sub, .62); if (L.outroText === undefined) L.outroText = "";
    let cap = null;
    let plan = cardsPlan(P), tNow = Math.min(plan.intro + .8, plan.total), playing = false, raf = 0, wall0 = 0, t0 = 0, actx = null, srcs = [], tab = "look", prevAudio = null, vBusy = false, vStop = false, vDone = 0;
    const RAIL = [["look", "bg", "Ko'rinish"], ["time", "timer", "Vaqt"], ["text", "font", "Matn"], ["sub", "bell", "Obuna"], "-", ["voice", "mic", "Diktor"], ["music", "music", "Musiqa"], ["sfx", "sfx", "Effektlar"]];
    const TITLES = { sub: ["Obuna tugmasi", "Oxirida chiqadigan tugma: ko'rinishi, animatsiyasi, ovozi, joyi"], look: ["Ko'rinish", "Kartochka turi, rangi va ekrandagi soni"], time: ["Vaqt", "Diktor bo'lmasa har kartochka qancha tursin"], text: ["Matn", "Kirish, oxiri, kanal nomi"], voice: ["Diktor", "AI har kartochkani o'qiydi — lenta ovozga moslanadi"], music: ["Musiqa", "O'z musiqangiz — diktor gapirganda pasayadi"], sfx: ["Effektlar", "Har kartochka almashganda yumshoq ovoz"] };
    const sw = (key, on, label) => `<div class="p-row"><label>${label}</label><button class="switch${on ? " on" : ""}" data-sw="${key}"></button></div>`;
    const slider = (key, val, min, max) => `<div class="slider"><input type="range" data-sl="${key}" min="${min}" max="${max}" value="${val}"><output>${val}%</output></div>`;
    const vText = x => [x.badge, x.title, x.desc].filter(Boolean).map(s => String(s).replace(/[.!?\s]+$/, "")).join(". ") + ".";
    body.innerHTML = `<div class="studio2 qz-studio"><aside class="rail" id="rail">${RAIL.map(x => x === "-" ? `<div class="rail-sep"></div>` : `<button class="rail-btn${tab === x[0] ? " on" : ""}" data-tab="${x[0]}">${icon(x[1])}<span>${t(x[2])}</span></button>`).join("")}</aside>
      <section class="lib"><div class="lib-head"><div class="lib-title"><h2 id="libTitle"></h2></div><p class="lib-hint" id="libHint"></p></div><div class="lib-body" id="libBody"></div></section>
      <main class="center m-center"><div class="stage-wrap" id="stageWrap"><div class="stage" id="stage"><canvas id="cv"></canvas></div></div>
        <div class="m-transport"><span class="time"><b id="tNow"></b> / <span id="tAll"></span></span><div class="tp-mid"><button class="icon-btn" id="pPrev">${icon("chevL")}</button><button class="play" id="pPlay">${icon("play")}</button><button class="icon-btn" id="pNext">${icon("chevR")}</button></div><span class="m-fr" id="frLbl"></span></div>
        <div class="progress-row"><input type="range" id="pSeek" min="0" max="1000" value="0"></div><div class="qz-strip" id="strip"></div></main></div>`;
    const top = $("#qTopRight"), ex = document.createElement("div"); ex.className = "studio-only exp-top";
    const exHtml = () => `<div class="seg sm" id="mQ">${Object.keys(QUALITIES).map(q => `<button data-v="${q}" class="${P.export.quality === q ? "on" : ""}">${q}</button>`).join("")}</div><button class="m-qual m-only" id="mQual">${esc(P.export.quality || "1080p")}</button><button class="btn gold sm" id="mExp">${icon("download")} Eksport</button>`;
    ex.innerHTML = exHtml(); top.prepend(ex);
    const strip = () => { $("#strip").innerHTML = plan.items.map(it => `<button class="qz-chip cd-chip" data-at="${it.s + .6}" style="${it.x.image ? `background-image:url('${esc(it.x.image)}')` : ""}"><b>${it.i + 1}</b></button>`).join(""); $("#tAll").textContent = fmt(plan.total, false);
      if (document.documentElement.classList.contains("mobile")) { cap = capStrip($("#strip"), plan.total, plan.items.map(it => ({ s: it.s, e: it.s + it.d, img: it.x.image, n: it.i + 1, at: it.s + .6 })), t => { if (playing) pause(); tNow = t; draw(); }); cap.set(tNow); } };
    function panel() {
      const el = $("#libBody"), [ti, hi] = TITLES[tab]; $("#libTitle").textContent = ti; $("#libHint").textContent = hi; let h = "";
      if (tab === "look") h = `<div class="p-sec"><h4>Kartochka turi</h4><div class="seg full" id="kSkin">${Object.entries(SKINS).map(([k, s]) => `<button data-v="${k}" class="${P.skin === k ? "on" : ""}">${s.name}</button>`).join("")}</div></div>
        <div class="p-sec"><h4>Nishon rangi</h4><div class="cd-colors">${Object.entries(ACCENTS).map(([k, [c, n]]) => `<button class="cd-color${L.accent === k ? " on" : ""}" data-acc="${k}" title="${n}" style="background:${c}"></button>`).join("")}</div></div>
        <div class="p-sec"><h4>Ekranda nechta kartochka: <b id="visV">${(+L.vis).toFixed(1)}</b></h4><input type="range" id="kVis" min="2" max="6" step=".1" value="${L.vis}" style="width:100%"></div>
        <div class="p-sec">${sw("glow", L.glow, "Faol kartochkani ajratish")}${sw("numbers", L.numbers, "Tartib raqamlari")}</div>`;
      if (tab === "time") h = `<div class="seg full" id="tPer">${[3, 4, 5, 6, 8].map(n => `<button data-v="${n}" class="${+P.settings.per === n ? "on" : ""}">${n} s</button>`).join("")}</div><p class="faint">Video: ${fmt(plan.total, false)}. Diktor yoqilsa, har kartochka uning ovozi tugaguncha turadi.</p>`;
      if (tab === "sub") h = `<div class="p-sec"><button class="btn sm" id="subPrev">${icon("play")} Oxirini ko'rish</button></div>` + subPanelHTML(L.sub);
      if (tab === "text") h = `<div class="p-sec"><h4>Oxirgi savol</h4><input class="input" id="kOutro" value="${esc(L.outroText)}" placeholder="Avtomatik (video tilida)"></div>` + `<div class="p-sec">${sw("titleOn", L.titleOn, "Boshida sarlavha")}${sw("outro", L.outro, "Oxirida savol + obuna tugmasi")}</div><div class="p-sec"><h4>Sarlavha</h4><input class="input" id="kTitle" value="${esc(P.title || "")}" placeholder="${esc(P.name)}"></div><div class="p-sec"><h4>Kanal nomi (burchakda)</h4><input class="input" id="kChan" value="${esc(L.chan)}" placeholder="Ixtiyoriy"></div>`;
      if (tab === "voice") { const miss = P.items.filter(x => !x.voice?.url || x.voice.text !== vText(x)).length;
        h = `<div class="p-sec">${sw("voice", L.voice, "Diktor kartochkalarni o'qisin")}</div>
        <div class="p-sec"><h4>Ovoz</h4><select class="input" id="vName">${VOICES.map(([n, d]) => `<option value="${n}" ${L.voiceName === n ? "selected" : ""}>${n.startsWith("az:") ? d : n + " — " + d}</option>`).join("")}</select>
        <p class="faint">Masalan: «${esc(P.items[0] ? vText(P.items[0]) : "")}»</p>
        <button class="btn gold sm" id="vGen">${vBusy ? `<span class="spin"></span> ${vDone}/${P.items.length} · To'xtatish` : `${icon("mic")} ${miss ? miss + " ta ovozni yaratish" : "Hammasi tayyor — qayta yaratish"}`}</button></div>
        <div class="p-sec"><h4>Balandlik</h4>${slider("voice", L.vol.voice ?? 100, 0, 150)}</div>`; }
      if (tab === "music") h = musicLibHTML("any", L.musicUrl) + `${L.musicUrl ? `<div class="m-file">${icon("music")}<span>${esc(L.musicName || "O'z musiqam")}</span><button class="icon-btn sm" id="mMusX">${icon("x")}</button></div>` : `<p class="faint">Musiqa qo'shilmagan.</p>`}<div class="row" style="margin:8px 0"><button class="btn sm" id="mMusImp">${icon("upload")} Musiqa qo'shish</button>${L.musicUrl ? `<button class="btn sm ghost" id="mMusP">${icon("play")} Eshitish</button>` : ""}</div><div class="p-sec"><h4>Balandlik</h4>${slider("music", L.vol.music, 0, 100)}</div>`;
      if (tab === "sfx") h = `<div class="p-sec">${sw("sfx", L.sfx, "Almashish ovozi")}</div><div class="p-sec"><h4>Balandlik</h4>${slider("sfx", L.vol.sfx, 0, 100)}</div>`;
      el.innerHTML = h; paintIcons(el);
    }
    const cv = $("#cv"), g = cv.getContext("2d"); let surf = null;
    const fit = () => { const r = $("#stageWrap").getBoundingClientRect(), b = [1920, 1080], sc = Math.min((r.width - 24) / b[0], (r.height - 16) / b[1]); if (sc <= 0) return; const w = Math.floor(b[0] * sc), h = Math.floor(b[1] * sc); $("#stage").style.width = w + "px"; $("#stage").style.height = h + "px"; const D = Math.min(devicePixelRatio || 1, 2, 1600 / Math.max(w, h)), W2 = Math.round(w * D), H2 = Math.round(h * D); cv.width = W2; cv.height = H2; surf = document.createElement("canvas"); surf.width = W2; surf.height = H2; draw(); };
    const curIdx = () => { for (let i = plan.items.length - 1; i >= 0; i--) if (tNow >= plan.items[i].s) return i; return -1; };
    function draw() { if (!surf) return; drawCards(surf, tNow, P, plan, res); g.drawImage(surf, 0, 0); $("#tNow").textContent = fmt(tNow); cap?.set(tNow); $("#pSeek").value = Math.round(tNow / plan.total * 1000); const k = curIdx(); $("#frLbl").textContent = tNow < plan.intro ? "Sarlavha" : tNow >= plan.endS ? "Oxiri" : `${k + 1}/${plan.items.length}`; }
    const stopAudio = () => { srcs.forEach(s => { try { s.stop(); } catch {} }); srcs = []; };
    async function play() { if (tNow >= plan.total - .1) tNow = 0; actx = actx || new AudioContext(); await actx.resume(); stopAudio(); srcs = await scheduleCards(actx, P, plan, tNow, actx.destination); playing = true; t0 = tNow; wall0 = performance.now(); $("#pPlay").innerHTML = icon("pause"); raf = requestAnimationFrame(loop); }
    function pause() { playing = false; cancelAnimationFrame(raf); stopAudio(); $("#pPlay").innerHTML = icon("play"); }
    function loop(n) { if (!playing) return; tNow = Math.min(plan.total, t0 + (n - wall0) / 1000); draw(); if (tNow >= plan.total) return pause(); raf = requestAnimationFrame(loop); }
    const jump = d => { if (playing) pause(); const k = Math.max(0, Math.min(plan.items.length - 1, curIdx() + d)); tNow = plan.items[k] ? plan.items[k].s + .6 : 0; draw(); };
    const changed = (rp = false) => { save(); if (rp) { plan = cardsPlan(P); tNow = Math.min(tNow, plan.total); strip(); } draw(); panel(); };
    const stopPrev = () => { try { prevAudio?.pause(); } catch {} prevAudio = null; stopMusicPreview(); };
    async function genVoices(all) {
      if (vBusy) { vStop = true; return; }
      const todo = P.items.filter(x => all || !x.voice?.url || x.voice.text !== vText(x)); if (!todo.length) return;
      vBusy = true; vStop = false; vDone = P.items.length - todo.length; panel(); let fail = 0, last = "";
      for (const x of todo) { if (vStop) break;
        try { const r = await turon.ai.tts({ model: models(S()).tts, text: vText(x), voice: L.voiceName, style: `Narrate like an engaging documentary host, clear and lively, in ${langName(P.settings.lang)}`, projectId: P.id, name: "k-ovoz" });
          x.voice = { url: r.url, dur: r.duration, text: vText(x) }; save(); }
        catch (er) { fail++; last = errorText(er); if (/kalit|key|quota|kvota|billing|401|403|429/i.test(last)) break; }
        vDone++; if (tab === "voice") panel(); }
      vBusy = false; if (!fail) L.voice = true; changed(true); toast(fail ? `Ovoz: ${fail} ta xato — ${last}` : "Diktor ovozlari tayyor — lenta ovozga moslandi", !!fail);
    }
    async function doExport() {
      pause(); stopPrev();
      runExport(P, Ps => { const P = Ps, L = Ps.look, plan = cardsPlan(Ps); return { plan, draw: (c, tt) => drawCards(c, tt, P, plan, res), prepare: async () => { await Promise.all([loadFont("Montserrat"), loadFont("Inter")]); await prepareCards(P, res); }, audio: () => renderWav(plan.total, (ctx, t1, out) => scheduleCards(ctx, P, plan, t1, out), document.documentElement.classList.contains("mobile") ? 24000 : undefined, document.documentElement.classList.contains("mobile") ? 1 : 2) }; }, { save, after: () => {  }, seo: () => go("seo") });
    }
    ex.onclick = async e => { const q = e.target.closest("#mQ button"); if (q) { P.export.quality = q.dataset.v; save(); ex.innerHTML = exHtml(); paintIcons(ex); } if (e.target.closest("#mExp, #mQual")) { const miss = P.items.filter(x => !x.image).length; if (miss && !await confirmBox("Rasmsiz kartochkalar bor", miss + " ta kartochkada rasm yo'q — ular raqamli fon bilan chiqadi. Baribir eksport qilinsinmi?", "Eksport")) return; doExport(); } };
    body.addEventListener("click", e => { if (tab === "music") musicLibEvent(e, L, rd => { if (rd) changed(); else panel(); }); });
    body.onclick = async e => {
      const tg = e.target;
      const tb = tg.closest("[data-tab]"); if (tb) { tab = tb.dataset.tab; $$("#rail .rail-btn").forEach(b => b.classList.toggle("on", b === tb)); panel(); return; }
      if (tg.closest("#subPrev")) { if (playing) pause(); tNow = Math.max(0, plan.outroS + .3); play(); return; }
      if (tab === "sub" && subPanelEvent(e, L.sub, rd => { save(); seeSub(); draw(); if (rd) panel(); })) return;
      if (tg.closest("#pPlay")) playing ? pause() : play();
      if (tg.closest("#pPrev")) jump(-1); if (tg.closest("#pNext")) jump(1);
      const at = tg.closest("[data-at]"); if (at) { if (playing) pause(); tNow = +at.dataset.at; draw(); }
      const sk = tg.closest("#kSkin button"); if (sk && sk.dataset.v !== P.skin) { P.skin = sk.dataset.v; P.topic = P.skin; L.vis = SKINS[P.skin].vis; L.accent = P.skin === "evo" ? "green" : "red"; $("#cTopic").textContent = "Comparison · " + SKINS[P.skin].name; changed(); }
      const ac = tg.closest("[data-acc]"); if (ac) { L.accent = ac.dataset.acc; changed(); }
      const pe = tg.closest("#tPer button"); if (pe) { P.settings.per = +pe.dataset.v; changed(true); }
      const s = tg.closest("[data-sw]"); if (s) { L[s.dataset.sw] = !L[s.dataset.sw]; changed(["titleOn", "outro", "voice"].includes(s.dataset.sw)); }
      if (tg.closest("#vGen")) genVoices(!vBusy && P.items.every(x => x.voice?.url && x.voice.text === vText(x)));
      if (tg.closest("#mMusImp")) { try { const [f] = await turon.media.import(P.id, "audio", false); if (f) { stopPrev(); L.musicUrl = f.url; L.musicName = f.name; changed(); } } catch (er) { toast(errorText(er), true); } }
      if (tg.closest("#mMusX")) { stopPrev(); L.musicUrl = ""; L.musicName = ""; changed(); }
      if (tg.closest("#mMusP") && L.musicUrl) { if (prevAudio) stopPrev(); else { prevAudio = new Audio(L.musicUrl); prevAudio.volume = L.vol.music / 100; prevAudio.play().catch(() => {}); } }
    };
    const seeSub = () => { if (playing || !L.outro) return; if (tNow < plan.outroS + .5 || tNow > plan.outroS + .5 + SUB_DUR) tNow = Math.min(plan.total - .05, plan.outroS + 2.2); };
    body.addEventListener("input", e => { if (tab === "sub") subPanelEvent(e, L.sub, rd => { save(); seeSub(); draw(); if (rd) panel(); }); if (e.target.id === "kOutro") { L.outroText = e.target.value; save(); draw(); } });
    body.oninput = e => { const tg = e.target;
      if (tg.id === "pSeek") { if (playing) pause(); tNow = +tg.value / 1000 * plan.total; draw(); }
      if (tg.dataset.sl) { L.vol[tg.dataset.sl] = +tg.value; tg.nextElementSibling.textContent = tg.value + "%"; save(); }
      if (tg.id === "kVis") { L.vis = +tg.value; $("#visV").textContent = L.vis.toFixed(1); save(); draw(); }
      if (tg.id === "kChan") { L.chan = tg.value; save(); draw(); } if (tg.id === "kTitle") { P.title = tg.value; save(); draw(); } };
    body.onchange = e => { if (e.target.id === "vName") { L.voiceName = e.target.value; P.items.forEach(x => { if (x.voice) x.voice.text = ""; }); save(); panel(); } };
    const onKey = e => { if (e.target.closest?.(TYPING)) return; if (e.code === "Space") { e.preventDefault(); playing ? pause() : play(); } if (e.key === "ArrowLeft") jump(-1); if (e.key === "ArrowRight") jump(1); };
    document.addEventListener("keydown", onKey);
    const ro = new ResizeObserver(fit); ro.observe($("#stageWrap"));
    const offSub = subDraggable(cv, () => L.outro ? L.sub : null, () => tNow >= plan.outroS + .5 && tNow <= plan.outroS + .5 + SUB_DUR, () => draw(), () => { save(); if (tab === "sub") panel(); });
    strip(); panel();
    Promise.all([loadFont("Montserrat"), loadFont("Inter"), prepareCards(P, res)]).then(draw).catch(draw);
    return () => { offSub(); vStop = true; pause(); stopPrev(); ro.disconnect(); ex.remove(); document.removeEventListener("keydown", onKey); try { actx?.close(); } catch {} };
  }

  /* ---------- 5. SEO ---------- */
  function stSeo(body) {
    const plan = cardsPlan(P), chap = chapters(P, plan);
    const render = () => {
      body.innerHTML = `<div class="qpage"><div class="box stack" style="max-width:1000px;margin:0 auto">
        <div class="row" style="justify-content:space-between"><h3 style="margin:0">YouTube SEO</h3><div class="row"><button class="btn" id="oExt">${icon("ext")} Tashqi AI orqali</button><button class="btn gold" id="oGen">${icon("sparkle")} AI bilan yozish</button></div></div>
        ${P.seo.titles?.length ? `<div class="field"><label>Sarlavha variantlari — birini bosing</label><div class="cd-titles">${P.seo.titles.map((x, i) => `<button class="chip${P.seo.title === x ? " on" : ""}" data-ti="${i}">${esc(x)}</button>`).join("")}</div></div>` : ""}
        <div class="field"><label>Sarlavha</label><div class="row"><input class="input grow" id="oT" value="${esc(P.seo.title)}"><button class="btn sm" data-oc="oT">${icon("copy")}</button></div></div>
        <div class="field"><label>Tavsif</label><textarea class="input" id="oD" rows="10">${esc(P.seo.desc)}</textarea><div class="row"><button class="btn sm" data-oc="oD">${icon("copy")} Nusxalash</button><button class="btn sm ghost" id="oChap">${icon("timer")} Taymkodlarni qo'shish</button></div></div>
        <div class="field"><label>Teglar</label><div class="row"><input class="input grow" id="oG" value="${esc(P.seo.tags)}"><button class="btn sm" data-oc="oG">${icon("copy")}</button></div></div>
        <div class="field"><label>Muqova matni <span class="faint">— muqovaga yoziladigan 2–4 so'z</span></label><div class="row"><input class="input grow" id="oM" value="${esc(P.seo.thumb || "")}"><button class="btn sm" data-oc="oM">${icon("copy")}</button></div></div>
        <div class="err-msg" id="oErr"></div></div></div>${foot("studio", null)}`;
      body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); }); paintIcons(body);
    };
    const seoPrompt = () => `Write YouTube SEO in ${langName(P.settings.lang)} for a scrolling-cards video: "${P.title || P.name}". Cards: ${P.items.map(x => [x.badge, x.title].filter(Boolean).join(" — ")).join("; ").slice(0, 3000)}.
Return only JSON {"titles":["5 different clickable titles, max 70 chars each"],"description":"hook (2 sentences) + what viewers will see + subscribe call; do NOT write timestamps","tags":"comma separated, 15-25 tags","thumb":"2-4 word thumbnail text"}`;
    const applySeo = txt => { const j = JSONof(txt); const titles = (Array.isArray(j.titles) ? j.titles : [j.title]).filter(Boolean).map(String).slice(0, 5);
      P.seo = { ...P.seo, titles, title: titles[0] || P.seo.title, desc: (j.description || "") + "\n\n" + chap, tags: Array.isArray(j.tags) ? j.tags.join(", ") : j.tags || "", thumb: j.thumb || "" }; save(); render(); return true; };
    render();
    body.oninput = e => { const m = { oT: "title", oD: "desc", oG: "tags", oM: "thumb" }[e.target.id]; if (m) { P.seo[m] = e.target.value; save(); } };
    body.onclick = async e => {
      const c = e.target.closest("[data-oc]"); if (c) copyText($("#" + c.dataset.oc).value);
      const ti = e.target.closest("[data-ti]"); if (ti) { P.seo.title = P.seo.titles[+ti.dataset.ti]; save(); render(); }
      if (e.target.closest("#oChap")) { if (!hasChapterBlock(P.seo.desc)) { P.seo.desc = (P.seo.desc ? P.seo.desc + "\n\n" : "") + chap; save(); render(); toast("Taymkodlar qo'shildi"); } else toast("Taymkodlar allaqachon bor"); }
      if (e.target.closest("#oExt")) externalAI({ title: "SEO'ni tashqi AI'da yozish", blocks: [{ label: "SEO", text: seoPrompt() }], placeholder: "AI javobini (JSON) shu yerga qo'ying", apply: applySeo });
      if (e.target.closest("#oGen")) { const b = e.target.closest("#oGen"); b.innerHTML = '<span class="spin"></span>'; try { applySeo(await turon.ai.text({ ...textModel(S()), json: true, prompt: seoPrompt() })); } catch (er) { $("#oErr").textContent = errorText(er); b.innerHTML = icon("sparkle") + " AI bilan yozish"; } }
    };
  }

  go(STEPS.some(s => s[0] === P.step) ? P.step : "topic");
  return () => { if (cleanupStep) cleanupStep(); turon.projects.save(P); };
}
