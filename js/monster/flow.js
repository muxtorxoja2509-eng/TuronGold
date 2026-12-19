// Turon Gold Monster Size (noldan, sodda): 1 Mavzu → 2 Ro'yxat → 3 Rasmlar → 4 Montaj → 5 SEO
import { capStrip } from "../core/capstrip.js";
import { $, $$, esc, icon, uid, toast, errorText, debounce, copyText, modal, confirmBox, fmt, paintIcons, TYPING } from "../ui.js";
import { musicLibHTML, musicLibEvent, stopMusicPreview } from "../core/musiclib.js";
import { LANGS, langName, textModel, models, imageModel, VOICES } from "../data.js";
import { t } from "../i18n.js";
import { externalAI, looseJSON } from "../extai.js";
import { rebind, rebindMsg, keepDetached, bulkAssign, bulkReport, confirmReplace } from "../core/rebind.js";
import { openImageStudio } from "../imggen.js";
import { Images, loadFont } from "../core/gfx.js";
import { renderWav } from "../core/audio.js";
import { exportVideo, QUALITIES, runExport } from "../core/export.js";
import { BGS, lookBg, bgMedia, sayH, defaultMonsterLook, ensureMonsterLook, TXT_ANIMS, REAL_SHAPES, realOf, T_REAL, monsterPlan, drawMonster, prepareMonster, scheduleMonster } from "./render.js";
import { subPanelHTML, subPanelEvent, subDraggable, SUB_DUR } from "../core/subscribe.js";
import { fontGrid, loadFont as loadF } from "../core/gfx.js";

const IDEAS = [["", "AI o'zi tanlasin"], ["future versions of wild animals (years 2030–2060)", "Hayvonlar 2050"], ["dinosaurs and prehistoric beasts", "Dinozavrlar"], ["deep-sea creatures", "Dengiz maxluqlari"], ["insects and spiders, giant versions", "Gigant hasharotlar"], ["creatures from other planets", "Boshqa sayyoraliklar"], ["robots and mechas", "Robotlar"], ["original mythical beasts (no existing characters)", "Afsonaviy maxluqlar"]];
const JSONof = looseJSON;
// o'zimizning prompt matnlari
const silPrompt = x => x.kind === "building"
  ? `${x.en || x.name}, the whole structure from ground to top, front view, pure solid black (#000000) silhouette, completely filled with one flat black color, no grey, no gradient, no highlights, no inner details, no outline of other color, plain pure green background (#00FF00), no shadow, no text, centered, whole structure visible`
  : `${x.en || x.name}${x.shape ? ", " + x.shape : ""}, full body standing, side view, pure solid black (#000000) silhouette, the whole body filled with one flat black color (no grey, no colored skin, no gradient, no highlights), only two small glowing red eyes, plain pure green background (#00FF00), no shadow, no ground, no text, centered, whole body visible`;
const colorPrompt = x => x.kind === "building"
  ? `${x.en || x.name}, the whole structure from ground to top, front view, detailed realistic 3D render, plain pure green background (#00FF00), no shadow, no text, centered`
  : `${x.en || x.name}${x.shape ? ", " + x.shape : ""}, full body standing, side view, highly detailed colorful 3D creature render like a modern animated film, soft studio light, plain pure green background (#00FF00), no shadow, no ground, no text, centered, whole body visible`;
const realPrompt = x => `${x.en || x.name}${x.shape ? ", " + x.shape : ""}, photorealistic, shown in a real environment for scale, cinematic light, highly detailed, no text`;

export function newMonsterProject() {
  return { id: uid(), version: 4, kind: "monster", template: "monster", topic: "creatures", name: "Monster Size", step: "topic",
    settings: { ratio: "16:9", lang: "uz", count: 20, subject: "", per: 4 }, items: [], imgMode: "sil", look: defaultMonsterLook(), seo: { title: "", desc: "", tags: "" }, export: { quality: "1080p" } };
}
function migrate(P) {
  P.look = P.version >= 4 ? { ...defaultMonsterLook(), ...P.look, vol: { ...defaultMonsterLook().vol, ...(P.look?.vol || {}) } } : { ...defaultMonsterLook(), chan: P.look?.chan || "", titleOn: P.look?.titleOn !== false };
  if (!(P.version >= 4)) { P.version = 4; P.settings = { ratio: "16:9", lang: P.settings?.lang || "uz", count: P.settings?.count || 20, subject: P.settings?.subject || "", per: P.settings?.per || 4 };
    P.items = (P.items || []).map(x => ({ id: x.id || uid(), name: x.name, en: x.en || x.name, h: +x.h || 1, kind: x.kind || "creature", shape: x.shape || "", image: x.image || null, real: x.real || null }));
    P.seo = P.yt ? { title: P.yt.title || "", desc: P.yt.description || "", tags: Array.isArray(P.yt.tags) ? P.yt.tags.join(", ") : P.yt.tags || "" } : { title: "", desc: "", tags: "" }; delete P.yt;
    P.step = { render: "studio" }[P.step] || P.step; }
  if (!P.seo) P.seo = { title: "", desc: "", tags: "" };
  P.look.bg = lookBg(P.look);
  return P;
}

const STEPS = [["topic", "Mavzu"], ["list", "Ro'yxat"], ["images", "Rasmlar"], ["studio", "Montaj"], ["seo", "SEO"]];
export function openMonster(view, P, ctx) {
  migrate(P);
  const S = () => ctx.settings();
  let cleanupStep = null, saving = 0;
  const save = debounce(async () => { const my = ++saving; status(t("Saqlanmoqda…"), true); renderSteps(); try { await turon.projects.save(P); if (my === saving) status(t("Saqlandi")); } catch (e) { toast(errorText(e), true); } }, 500);
  view.innerHTML = `<div class="qflow"><header class="qtop"><div class="qtop-left"><button class="btn sm ghost" id="mBack">${icon("chevL")} ${t("Loyihalar")}</button>
    <div class="crumb"><span class="crumb-topic">Monster Size</span><input class="crumb-name" id="mName" value="${esc(P.name)}"></div></div><nav class="steps" id="mSteps"></nav><div class="qtop-right" id="qTopRight"><span class="saved" id="mSaved">${icon("check")} ${t("Saqlandi")}</span></div></header><div class="qbody" id="mBody"></div></div>`;
  function status(txt, busy) { const s = $("#mSaved"); if (s) s.innerHTML = (busy ? '<span class="spin"></span> ' : icon("check")) + esc(txt); }
  $("#mBack").onclick = async () => { await turon.projects.save(P); ctx.exit(); };
  $("#mName").oninput = e => { P.name = e.target.value || "Monster Size"; save(); };
  const can = st => st === "topic" || st === "list" || P.items.length > 0;
  function renderSteps() { const cur = STEPS.findIndex(s => s[0] === P.step), nav = $("#mSteps"); nav.innerHTML = STEPS.map(([id, l], i) => `<button class="step${id === P.step ? " on" : ""}${i < cur ? " done" : ""}" data-st="${id}" ${can(id) ? "" : "disabled"}><b>${i < cur ? "✓" : i + 1}</b>${t(l)}</button>`).join(""); nav.querySelector(".step.on")?.scrollIntoView({ inline: "center", block: "nearest" }); }
  $("#mSteps").onclick = e => { const b = e.target.closest("[data-st]"); if (b && !b.disabled) go(b.dataset.st); };
  const foot = (back, next, label = next ? t("Keyingi") + ": " + t((STEPS.find(x => x[0] === next) || [, "Davom etish"])[1]) : "Davom etish") => `<footer class="qfoot"><div>${back ? `<button class="btn ghost" data-go2="${back}">${icon("chevL")} ${t("Orqaga")}</button>` : ""}</div><div class="qfoot-msg" id="footMsg"></div><div>${next ? `<button class="btn gold" data-go2="${next}">${label} ${icon("chevR")}</button>` : ""}</div></footer>`;
  function go(st) {
    if (!can(st)) st = "list";
    if (cleanupStep) { try { cleanupStep(); } catch {} cleanupStep = null; }
    P.step = st; save(); renderSteps();
    const body = $("#mBody"); body.className = "qbody qbody-" + (st === "studio" ? "studio" : st);
    $("#qTopRight").querySelectorAll(".studio-only").forEach(x => x.remove());
    cleanupStep = { topic: stTopic, list: stList, images: stImages, studio: stStudio, seo: stSeo }[st](body) || null;
    body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); });
    paintIcons(body);
  }

  /* ---------- 1. Mavzu ---------- */
  function stTopic(body) {
    const st = P.settings;
    body.innerHTML = `<div class="qpage"><div class="setup-grid"><section class="box stack">
      <div class="field"><label>Video nomi</label><input class="input" id="tName" value="${esc(P.name)}" placeholder="Masalan: Kelajak hayvonlari — o'lchamlari taqqoslanganda"></div>
      <div class="field"><label>Mavzu <span class="faint">— bo'sh qolsa, AI o'zi tanlaydi</span></label><input class="input" id="tSub" value="${esc(st.subject)}" placeholder="Masalan: 2050-yildagi kiber hayvonlar, eng katta dinozavrlar, dengiz maxluqlari"></div>
      <div class="row wrap"><div class="field grow"><label>${t("Video tili")}</label><select class="input" id="tLang">${LANGS.map(([v, l]) => `<option value="${v}" ${st.lang === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="field"><label>Qahramonlar soni</label><input class="input" type="number" id="tCount" min="5" max="60" value="${st.count}" style="width:110px"></div>
        <div class="field"><label>Har biriga</label><div class="seg" id="tPer">${[3, 4, 5, 6, 8].map(n => `<button data-v="${n}" class="${+st.per === n ? "on" : ""}">${n} s</button>`).join("")}</div></div></div>
    </section><aside class="setup-side"><div class="setup-cover" style="background-image:url('./assets/covers/template-monster.jpg')"></div>
      <div class="box"><b>Monster Size</b><p class="muted" style="margin:6px 0 0">Qahramonlar kichigidan kattasigacha chiqadi, kamera ortga tortiladi, chapda metr chizg'ichi.</p></div></aside></div></div>${foot(null, "list")}`;
    body.oninput = e => { const tg = e.target; if (tg.id === "tName") { P.name = tg.value || "Monster Size"; $("#mName").value = P.name; } if (tg.id === "tSub") st.subject = tg.value; if (tg.id === "tCount") st.count = Math.max(5, Math.min(60, +tg.value || 20)); save(); };
    body.onchange = e => { if (e.target.id === "tLang") { st.lang = e.target.value; save(); } };
    body.onclick = e => { const i = e.target.closest("[data-idea]"); if (i) { st.subject = i.dataset.idea; $("#tSub").value = st.subject; $$("[data-idea]").forEach(b => b.classList.toggle("on", b === i)); save(); }
      const p = e.target.closest("#tPer button"); if (p) { st.per = +p.dataset.v; $$("#tPer button").forEach(b => b.classList.toggle("on", b === p)); save(); } };
  }

  /* ---------- 2. Ro'yxat ---------- */
  const listPrompt = () => `Create the list for a YouTube "size comparison" video: figures appear from the SMALLEST to the LARGEST next to a height ruler.
Theme: ${P.settings.subject || "original giant creatures and monsters"}. Count: ${P.settings.count} items.
Rules: mostly ORIGINAL invented creatures (catchy names, max 3 words, e.g. "Wolf 2045"); 2 famous real buildings with their real height for scale (kind "building"); heights grow steadily from about 0.3 m to several kilometers; no existing franchise characters, no brands, no gore.
Names in ${langName(P.settings.lang)}. Also give "en" (English name) and "shape" (short English look description for an image generator).
Return only JSON {"title":"catchy video title in ${langName(P.settings.lang)}","items":[{"name":"...","en":"...","h":1.5,"kind":"creature","shape":"..."}]}`;
  function applyList(txt) {
    let list = [];
    if (/\{|\[/.test(txt)) { const j = JSONof(txt); list = (Array.isArray(j) ? j : j.items || []).map(x => ({ name: String(x.name || x.en || "").trim(), en: String(x.en || x.name || ""), h: +String(x.h ?? x.height ?? x.height_m ?? 1).replace(",", "."), kind: x.kind === "building" ? "building" : "creature", shape: String(x.shape || "") })); if (j.title && P.name === "Monster Size") { P.name = j.title; $("#mName").value = P.name; } }
    else list = String(txt).split("\n").map(l => /^\s*\d*[.)]?\s*(.+?)\s*[—\-–:]\s*([\d.,]+)\s*(km|m|sm|cm|м)?/i.exec(l)).filter(Boolean).map(m => ({ name: m[1], en: m[1], h: +m[2].replace(",", ".") * (/^km/i.test(m[3] || "") ? 1000 : /^(sm|cm)/i.test(m[3] || "") ? .01 : 1), kind: "creature", shape: "" }));
    list = list.filter(x => x.name && x.h > 0);
    if (!list.length) throw new Error("Javobda ro'yxat topilmadi");
    // rasm, haqiqiy rasm, fokus va ovoz qahramon NOMI bo'yicha o'z qahramoniga bog'lanadi (tartiblash/qayta yozishda boshqasiga o'tmaydi)
    const rb = rebind(P.items, list.sort((a, b) => a.h - b.h), { key: x => x.name, media: ["image", "real", "focus", "voice", "realFocus", "zoom"] });
    confirmReplace("qahramon", P.items.length, rb.list.length, rb);
    P.items = rb.list; keepDetached(P, rb.detached); save(); const msg = rebindMsg(rb); if (msg) toast(msg, !!rb.lost); return P.items.length;
  }
  function stList(body) {
    let busy = false;
    const render = () => {
      body.innerHTML = `<div class="qpage"><div class="qtools"><b>${P.items.length} ta qahramon</b><div class="row wrap"><button class="btn sm ${P.items.length ? "ghost" : "gold"}" id="lGen">${busy ? '<span class="spin"></span> Yozilmoqda…' : icon("sparkle") + " AI bilan yozish"}</button><button class="btn sm ghost" id="lExt">${icon("ext")} Tashqi AI orqali</button><button class="btn sm ghost" id="lAdd">${icon("plus")} Qo'shish</button></div></div>
        <div class="err-msg" id="lErr"></div>
        ${P.items.length ? `<table class="mtable mn-table"><thead><tr><th>#</th><th>Nomi</th><th>Balandligi, m</th><th>Turi</th><th></th></tr></thead><tbody>${P.items.map((x, i) => `<tr><td>${i + 1}</td><td><input class="input sm" data-f="name" data-i="${i}" value="${esc(x.name)}" placeholder="Nomi"></td><td><input class="input sm" type="number" step="0.01" data-f="h" data-i="${i}" value="${x.h}" style="width:120px"></td>
          <td><select class="input sm" data-f="kind" data-i="${i}"><option value="creature" ${x.kind !== "building" ? "selected" : ""}>Maxluq</option><option value="building" ${x.kind === "building" ? "selected" : ""}>Bino</option></select></td><td><button class="icon-btn sm" data-del="${i}">${icon("trash")}</button></td></tr>`).join("")}</tbody></table>`
          : '<div class="empty-state box"><h3>Ro\'yxat yo\'q</h3><p>"AI bilan yozish" yoki "Tashqi AI orqali" ni bosing. Qo\'lda: 1. Nom — 12 m</p></div>'}</div>${foot("topic", "images")}`;
      body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); }); paintIcons(body);
    };
    render();
    body.oninput = e => { const d = e.target.dataset; if (d.f) { const x = P.items[+d.i]; x[d.f] = d.f === "h" ? +e.target.value : e.target.value; if (d.f === "name") x.en = x.en || e.target.value; save(); } };
    body.onchange = e => { if (e.target.dataset.f === "h") { P.items.sort((a, b) => a.h - b.h); save(); render(); } };
    body.onclick = async e => {
      const tg = e.target;
      if (tg.closest("#lAdd")) { P.items.push({ id: uid(), name: "Yangi", en: "New creature", h: +((P.items.at(-1)?.h || 1) * 1.3).toFixed(2), kind: "creature", shape: "", image: null, real: null }); save(); render(); }
      const d = tg.closest("[data-del]"); if (d) { P.items.splice(+d.dataset.del, 1); save(); render(); }
      if (tg.closest("#lExt")) externalAI({ title: "Ro'yxatni tashqi AI'da yozish", blocks: [{ label: "Ro'yxat", text: listPrompt() }], placeholder: "JSON yoki: 1. Nom — 12 m", apply: txt => { const n = applyList(txt); render(); return n; } });
      if (tg.closest("#lGen") && !busy) {
        if (P.items.length && !await confirmBox("Ro'yxat qayta yoziladi", "Hozirgi ro'yxat yangisiga almashadi (rasmlar tartib bo'yicha qoladi).", "Davom etish")) return;
        busy = true; render();
        try { const n = applyList(await turon.ai.text({ ...textModel(S()), json: true, temperature: 1, prompt: listPrompt() })); toast(n + " ta qahramon tayyor"); } catch (er) { busy = false; render(); $("#lErr").textContent = errorText(er); return; }
        busy = false; render();
      }
    };
  }

  /* ---------- 3. Rasmlar ---------- */
  function stImages(body) {
    let mode = ["real", "color"].includes(P.imgMode) ? P.imgMode : "sil", target = 0;
    const F = () => mode === "real" ? "real" : "image";
    const render = () => {
      const f = F(), have = P.items.filter(x => x[f]).length; target = Math.max(0, P.items.findIndex(x => !x[f]));
      body.innerHTML = `<div class="qpage"><div class="seg" id="iMode" style="margin:0 auto 10px;width:max-content"><button data-v="sil" class="${mode === "sil" ? "on" : ""}">Qora siluet</button><button data-v="color" class="${mode === "color" ? "on" : ""}">Rangli 3D</button><button data-v="real" class="${mode === "real" ? "on" : ""}">Haqiqiy rasm (doira, ixtiyoriy)</button></div>
        <div class="qtools"><div><b>${have}/${P.items.length}</b> <span class="faint">· ${mode === "real" ? "qahramon chiqqanda burchakdagi doirada ko'rinadi" : mode === "color" ? "yashil fonda rangli 3D qahramon — fonni dastur o'zi olib tashlaydi" : "yashil fonda qizil ko'zli qora siluet — fonni dastur o'zi olib tashlaydi"}</span></div>
        <div class="row wrap"><button class="btn sm gold" id="iGen" title="Dastur ichida Google Flow yoki fayldan orqali chizish">${icon("sparkle")} Rasm yaratish</button><button class="btn sm ghost" id="iCopy" title="Promptlarni nusxalash">${icon("copy")} Promptlarni nusxalash</button><button class="btn sm ghost" id="iFiles">${icon("image")} Rasmlarni tanlash</button></div></div>
        <div class="frame-grid">${P.items.map((x, i) => `<div class="fcard${i === target ? " target" : ""}" data-mi="${i}"><div class="fimg${mode !== "real" ? " sil" : ""}">${x[f] ? `<img src="${esc(x[f])}" alt="">` : `<span>${i + 1}</span>`}${x[f] ? `<button class="fimg-x" data-mrm="${i}">${icon("x")}</button>` : ""}</div>
          <div class="fmeta"><b>${i + 1}. ${esc(x.name)}</b> · ${x.h} m</div><div class="row"><button class="btn xs ig-card-gen" data-mone="${i}" title="Rasm yaratish (Flow / AI)">${icon("sparkle")} <span class="mob-only">Rasm yaratish</span></button><button class="btn xs" data-mcp="${i}">${icon("copy")} Prompt</button><button class="btn xs desk-only" data-mpaste="${i}">${icon("paste")} Qo'yish</button></div></div>`).join("")}</div></div>${foot("list", "studio", "Montajga o'tish")}`;
      body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); }); paintIcons(body);
    };
    const pr = x => mode === "real" ? realPrompt(x) : mode === "color" ? colorPrompt(x) : silPrompt(x);
    const setImg = (i, url) => { P.items[i][F()] = url; save(); render(); };
    const openMonsterImages = async (onlyIdx = null) => {
      const f = F();
      const mRatio = mode === "real" ? "16:9" : "9:16";
      const indices = onlyIdx !== null ? [onlyIdx] : P.items.map((_, n) => n);
      const jobs = indices.filter(n => P.items[n]).map(n => {
        const x = P.items[n];
        return { index: n, pn: n, field: f, label: `${n + 1}. ${x.name} (${x.h} m)`, query: x.name, prompt: pr(x), ratio: mRatio, name: `${mode}-${n + 1}`, hasImage: onlyIdx !== null ? false : !!x[f], image: x[f] || null };
      });
      await openImageStudio({
        project: P,
        ratio: mRatio,
        settings: S,
        title: onlyIdx !== null ? `${onlyIdx + 1}. ${P.items[onlyIdx]?.name || "Qahramon"} rasmi` : `Monster Size · ${mode === "real" ? "Haqiqiy rasmlar" : mode === "color" ? "Rangli 3D" : "Siluetlar"}`,
        subtitle: "Google Flow (dastur ichida) yoki fayldan",
        jobs,
        onEach: (idx, url) => { P.items[idx][f] = url; save(); render(); },
        onDone: () => render()
      });
    };
    render();
    body.onclick = async e => {
      const tg = e.target;
      const md = tg.closest("#iMode button"); if (md) { mode = md.dataset.v; P.imgMode = mode; save(); render(); return; }
      const rm = tg.closest("[data-mrm]"); if (rm) { P.items[+rm.dataset.mrm][F()] = null; save(); render(); return; }
      const cp = tg.closest("[data-mcp]"); if (cp) copyText(pr(P.items[+cp.dataset.mcp]));
      if (tg.closest("#iCopy")) copyText(P.items.map((x, i) => `${i + 1}. ${pr(x)}`).join("\n\n"));
      const mp = tg.closest("[data-mpaste]");
      if (mp) { const i = +mp.dataset.mpaste; try { for (const it of await navigator.clipboard.read()) { const ty = it.types.find(x => x.startsWith("image/")); if (ty) { const r = await turon.media.save(P.id, (mode === "real" ? "real" : "siluet") + ".png", await (await it.getType(ty)).arrayBuffer()); return setImg(i, r.url); } } toast("Buferda rasm yo'q", true); } catch (er) { toast(errorText(er), true); } }
      if (tg.closest("#iFiles")) { try { const files = await turon.media.import(P.id, "image", true); if (!files.length) return; const f = F(), r = bulkAssign(files, P.items.length, { start: target }); let replaced = 0; r.assign.forEach(({ idx, file }) => { if (P.items[idx][f]) replaced++; P.items[idx][f] = file.url; }); save(); render(); const rep = bulkReport(r, replaced); toast(rep.text, rep.problem); } catch (er) { toast(errorText(er), true); } }
      const mone = tg.closest("[data-mone]"); if (mone) return openMonsterImages(+mone.dataset.mone);
      if (tg.closest("#iFlowAuto") || tg.closest("#iFlow") || tg.closest("#iGen")) return openMonsterImages(null);
    };
  }

  /* ---------- 4. Montaj ---------- */
  function stStudio(body) {
    const L = ensureMonsterLook(P.look), res = bgMedia(new Images(() => { if (!playing) draw(); }));
    let cap = null;
    let plan = monsterPlan(P), tNow = Math.min(plan.intro + .8, plan.total), playing = false, raf = 0, wall0 = 0, t0 = 0, actx = null, srcs = [], tab = "style", prevAudio = null;
    const RAIL = [["style", "bg", "Fon"], ["view", "eye", "Ko'rinish"], ["sil", "image", "Siluet"], ["real", "eye", "Haqiqiy rasm"], ["time", "timer", "Vaqt"], ["text", "font", "Matn"], ["sub", "bell", "Obuna"], "-", ["voice", "mic", "Diktor"], ["music", "music", "Musiqa"], ["sfx", "sfx", "Effektlar"]];
    const TITLES = { sil: ["Siluet", "Hamma siluetlar bir xil to'q rangda bo'lsin"], real: ["Haqiqiy rasm", "Burchakdagi haqiqiy surat: shakli, joyi, o'lchami, ramka rangi"], sub: ["Obuna tugmasi", "Oxirida chiqadigan tugma: ko'rinishi, animatsiyasi, ovozi, joyi"], style: ["Fon", "Orqa fon — tayyorlari, AI chizgani yoki o'zingizniki"], view: ["Ko'rinish", "Masshtab va yorliqlar"], time: ["Vaqt", "Har bir qahramon ekranda qancha tursin"], text: ["Matn", "Sarlavha, kanal nomi, oxirgi sahna"], voice: ["Diktor", "AI har qahramonning nomi va bo'yini aytadi"], music: ["Musiqa", "O'z musiqangiz — diktor gapirganda pasayadi"], sfx: ["Effektlar", "Har qahramon chiqqanda ovoz effekti"] };
    let vBusy = false, vStop = false, vDone = 0;
    const sw = (key, on, label) => `<div class="p-row"><label>${label}</label><button class="switch${on ? " on" : ""}" data-sw="${key}"></button></div>`;
    const slider = (key, val, min, max) => `<div class="slider"><input type="range" data-sl="${key}" min="${min}" max="${max}" value="${val}"><output>${val}%</output></div>`;
    body.innerHTML = `<div class="studio2 qz-studio"><aside class="rail" id="rail">${RAIL.map(x => x === "-" ? `<div class="rail-sep"></div>` : `<button class="rail-btn${tab === x[0] ? " on" : ""}" data-tab="${x[0]}">${icon(x[1])}<span>${t(x[2])}</span></button>`).join("")}</aside>
      <section class="lib"><div class="lib-head"><div class="lib-title"><h2 id="libTitle"></h2></div><p class="lib-hint" id="libHint"></p></div><div class="lib-body" id="libBody"></div></section>
      <main class="center m-center"><div class="stage-wrap" id="stageWrap"><div class="stage" id="stage"><canvas id="cv"></canvas></div></div>
        <div class="m-transport"><span class="time"><b id="tNow"></b> / <span id="tAll"></span></span><div class="tp-mid"><button class="icon-btn" id="pPrev">${icon("chevL")}</button><button class="play" id="pPlay">${icon("play")}</button><button class="icon-btn" id="pNext">${icon("chevR")}</button></div><span class="m-fr" id="frLbl"></span></div>
        <div class="progress-row"><input type="range" id="pSeek" min="0" max="1000" value="0"></div><div class="qz-strip" id="strip"></div></main></div>`;
    const top = $("#qTopRight"), ex = document.createElement("div"); ex.className = "studio-only exp-top";
    const exHtml = () => `<div class="seg sm" id="mQ">${Object.keys(QUALITIES).map(q => `<button data-v="${q}" class="${P.export.quality === q ? "on" : ""}">${q}</button>`).join("")}</div><button class="m-qual m-only" id="mQual">${esc(P.export.quality || "1080p")}</button><button class="btn gold sm" id="mExp">${icon("download")} Eksport</button>`;
    ex.innerHTML = exHtml(); top.prepend(ex);
    const strip = () => { $("#strip").innerHTML = plan.items.map(it => `<button class="qz-chip" data-at="${it.s + plan.per * .7}" style="${it.x.image ? `background-image:url('${esc(it.x.image)}')` : ""}"><b>${it.i + 1}</b></button>`).join(""); $("#tAll").textContent = fmt(plan.total, false);
      if (document.documentElement.classList.contains("mobile")) { cap = capStrip($("#strip"), plan.total, plan.items.map(it => ({ s: it.s, e: it.s + plan.per, img: it.x.image, n: it.i + 1, at: it.s + plan.per * .7 })), t => { if (playing) pause(); tNow = t; draw(); }); cap.set(tNow); } };
    function panel() {
      const el = $("#libBody"), [ti, hi] = TITLES[tab]; $("#libTitle").textContent = ti; $("#libHint").textContent = hi; let h = "";
      if (tab === "style") h = `<div class="th-grid">${Object.entries(BGS).filter(([k]) => k !== "own").map(([k, s]) => `<button class="th-tile${L.bg === k ? " on" : ""}" data-sky="${k}"><i style="background:linear-gradient(180deg,${s.sky[0]},${s.sky[1]} 45%,${s.sky[2]} 78%,${s.ground} 78%)"><em style="background:${s.acc}"></em></i><span>${s.name}</span></button>`).join("")}
          ${L.bgUrl ? `<button class="th-tile${L.bg === "own" ? " on" : ""}" data-sky="own"><i style="background:#111 center/cover no-repeat${L.bgKind !== "video" ? ` url('${esc(L.bgUrl)}')` : ""}">${L.bgKind === "video" ? icon("film") : ""}</i><span>O'z fonim${L.bgKind === "video" ? " (video)" : ""}</span></button>` : ""}</div>
        <div class="p-sec"><h4>O'z fonim</h4><div class="row wrap"><button class="btn sm" id="bgImg">${icon("image")} Rasm</button><button class="btn sm" id="bgVid">${icon("film")} Video</button><button class="btn sm" id="bgAi">${icon("sparkle")} AI bilan chizish</button>${L.bgUrl ? `<button class="icon-btn sm" id="bgX" title="O'chirish">${icon("trash")}</button>` : ""}</div>
        <p class="faint">AI mavzuga mos bo'sh manzara chizadi (qahramonsiz, yozuvsiz). Video fon aylanib takrorlanadi.</p></div>`;
      if (tab === "view") h = `<div class="p-sec">${sw("human", L.human, "Odam silueti (masshtab uchun)")}${sw("ft", L.ft, "Metr bilan birga fut (ft)")}${sw("lineup", L.lineup, "Oxirida hammasi yonma-yon")}</div>
        <div class="p-sec"><h4>Harakat yo'nalishi</h4><div class="seg" id="mDir"><button data-v="ltr" class="${L.dir !== "rtl" ? "on" : ""}">Chapdan o'ngga →</button><button data-v="rtl" class="${L.dir === "rtl" ? "on" : ""}">← O'ngdan chapga</button></div></div>`;
      if (tab === "voice") { const miss = P.items.filter(x => !x.voice?.url || x.voice.text !== vText(x)).length;
        h = `<div class="p-sec">${sw("voice", L.voice, "Diktor nom va bo'yni aytsin")}</div>
        <div class="p-sec"><h4>Ovoz</h4><select class="input" id="vName">${VOICES.map(([n, d]) => `<option value="${n}" ${L.voiceName === n ? "selected" : ""}>${n.startsWith("az:") ? d : n + " — " + d}</option>`).join("")}</select>
        <p class="faint">Masalan: «${esc(P.items[0] ? vText(P.items[0]) : "Bo'ri 2045. 2 metr")}»</p>
        <button class="btn gold sm" id="vGen" ${vBusy ? "" : ""}>${vBusy ? `<span class="spin"></span> ${vDone}/${P.items.length} · To'xtatish` : `${icon("mic")} ${miss ? miss + " ta ovozni yaratish" : "Hammasi tayyor — qayta yaratish"}`}</button></div>
        <div class="p-sec"><h4>Balandlik</h4>${slider("voice", L.vol.voice ?? 100, 0, 150)}</div>`; }
      if (tab === "time") h = `<div class="seg full" id="tPer">${[3, 4, 5, 6, 8].map(n => `<button data-v="${n}" class="${+P.settings.per === n ? "on" : ""}">${n} s</button>`).join("")}</div><p class="faint">Video: ${fmt(plan.total, false)}</p>`;
      if (tab === "text") { const TX = L.txt;
        h = `<div class="p-sec"><h4>Qahramon nomi chiqishi</h4><div class="sub-chips">${TXT_ANIMS.map(([v, l]) => `<button class="chip${TX.anim === v ? " on" : ""}" data-txa="${v}">${l}</button>`).join("")}</div>
          ${sw("txt.keepPrev", TX.keepPrev, "Oldingi qahramon matni qolsin")}${TX.anim === "type" ? sw("txt.typeSfx", TX.typeSfx, "Klaviatura ovozi") : ""}</div>
        <div class="p-sec"><h4>Ranglar</h4><div class="row"><label class="clr">Nom<input type="color" data-txc="acc" value="${TX.acc || BGS[lookBg(L)].acc}"></label><label class="clr">Bo'y va boshqalar<input type="color" data-txc="color" value="${TX.color || "#ffffff"}"></label></div></div>
        <div class="p-sec"><h4>O'lchami</h4><div class="slider"><input type="range" data-txs min="60" max="170" value="${TX.size}"><output>${TX.size}%</output></div></div>
        <div class="p-sec"><h4>Shrift</h4>${fontGrid(TX.font)}</div>
        <div class="p-sec">${sw("titleOn", L.titleOn, "Boshida sarlavha")}${sw("outro", L.outro, "Oxirida savol + obuna tugmasi")}</div>
        <div class="p-sec"><h4>Oxirgi savol</h4><input class="input" id="mOutro" value="${esc(L.outroText)}" placeholder="Avtomatik (video tilida)"></div>
        <div class="p-sec"><h4>Kanal nomi (yerda, xira)</h4><input class="input" id="mChan" value="${esc(L.chan)}" placeholder="Ixtiyoriy"></div>`; }
      if (tab === "sil") h = `<div class="p-sec">${sw("sil.tint", L.sil.tint, "Bir xil rangga bo'yash")}<p class="faint">Har xil chizilgan siluetlar bitta rangga keltiriladi — video tartibli ko'rinadi.</p></div>
        ${L.sil.tint ? `<div class="p-sec"><h4>Rang</h4><div class="row wrap">${["#0e0e12", "#000000", "#1b1626", "#2b2c2f", "#3a0d0d", "#0d1f3a"].map(c => `<button class="clr-dot${L.sil.color === c ? " on" : ""}" data-silc="${c}" style="background:${c}"></button>`).join("")}<label class="clr"><input type="color" data-silcc value="${L.sil.color}"></label></div></div>
        <div class="p-sec">${sw("sil.keepGlow", L.sil.keepGlow, "Yorqin joylar (ko'z, olov) qolsin")}</div>` : ""}`;
      if (tab === "real") { const ci = curReal(), cx = ci >= 0 ? P.items[ci] : null, own = !!cx?.realPos, RL = own ? realOf(L, cx) : L.real;
        h = `<div class="p-sec real-who">${cx ? `<img src="${esc(cx.real)}" alt=""><div><b>${ci + 1}. ${esc(cx.name)}</b><div class="seg sm" id="rScope"><button data-v="all" class="${own ? "" : "on"}">Hammasi uchun</button><button data-v="one" class="${own ? "on" : ""}">Faqat shu rasm</button></div></div>` : `<p class="faint">Haqiqiy rasmlar hali qo'shilmagan (3-qadam «Rasmlar» → «Haqiqiy rasm»).</p>`}</div>
        ${cx ? `<div class="p-sec"><button class="btn sm" id="rFocus">${icon("eye")} Ko'rinadigan joyni tanlash</button><p class="faint">Rasmning qaysi qismi ko'rinsin — rasm ustiga bosib tanlaysiz.</p></div>` : ""}
        <p class="faint">«Faqat shu rasm» tanlansa — joyi va o'lchami faqat shu qahramonga tegishli bo'ladi. Joyini ko'rish oynasida sichqoncha bilan suring.</p><div class="p-sec"><h4>Shakli</h4><div class="sub-chips">${REAL_SHAPES.map(([v, l]) => `<button class="chip${RL.shape === v ? " on" : ""}" data-rsh="${v}">${l}</button>`).join("")}</div></div>
        <div class="p-sec"><h4>Joyi</h4><div class="sub-pos">${[[.14, .22], [.5, .22], [.86, .22], [.14, .5], [.5, .5], [.86, .5], [.14, .7], [.5, .7], [.86, .7]].map(([x, y]) => `<button data-rxy="${x},${y}" class="${Math.abs(RL.x - x) < .04 && Math.abs(RL.y - y) < .04 ? "on" : ""}"></button>`).join("")}</div><p class="faint">Yoki ko'rish oynasida rasmni sichqoncha bilan surib qo'ying.</p></div>
        <div class="p-sec"><h4>O'lchami</h4><div class="slider"><input type="range" data-rsz min="50" max="200" value="${RL.size}"><output>${RL.size}%</output></div></div>
        <div class="p-sec"><h4>Ramka</h4><div class="row wrap">${["#ffffff", "#000000", "#f5c568", "#ff3b3b", "#38e1ff"].map(c => `<button class="clr-dot${RL.stroke === c ? " on" : ""}" data-rst="${c}" style="background:${c}"></button>`).join("")}<label class="clr"><input type="color" data-rstc value="${RL.stroke}"></label></div>
          <div class="slider"><input type="range" data-rsw min="0" max="30" value="${RL.sw}"><output>${RL.sw}px</output></div></div>`; }
      if (tab === "sub") h = `<div class="p-sec"><button class="btn sm" id="subPrev">${icon("play")} Oxirini ko'rish</button></div>` + subPanelHTML(L.sub);
      if (tab === "music") h = musicLibHTML("monster", L.musicUrl) + `${L.musicUrl ? `<div class="m-file">${icon("music")}<span>${esc(L.musicName || "O'z musiqam")}</span><button class="icon-btn sm" id="mMusX">${icon("x")}</button></div>` : `<p class="faint">Musiqa qo'shilmagan.</p>`}<div class="row" style="margin:8px 0"><button class="btn sm" id="mMusImp">${icon("upload")} Musiqa qo'shish</button>${L.musicUrl ? `<button class="btn sm ghost" id="mMusP">${icon("play")} Eshitish</button>` : ""}</div><div class="p-sec"><h4>Balandlik</h4>${slider("music", L.vol.music, 0, 100)}</div>`;
      if (tab === "sfx") h = `<div class="p-sec">${sw("sfx", L.sfx, "Ovoz effektlari")}</div><div class="p-sec"><h4>Balandlik</h4>${slider("sfx", L.vol.sfx, 0, 100)}</div>`;
      el.innerHTML = h; paintIcons(el);
    }
    const vText = x => `${x.name}. ${sayH(+x.h || 1, P.settings.lang)}`;
    async function genVoices(all) {
      if (vBusy) { vStop = true; return; }
      const todo = P.items.filter(x => all || !x.voice?.url || x.voice.text !== vText(x)); if (!todo.length) return;
      vBusy = true; vStop = false; vDone = P.items.length - todo.length; panel(); let fail = 0, last = "";
      for (const x of todo) { if (vStop) break;
        try { const r = await turon.ai.tts({ model: models(S()).tts, text: vText(x), voice: L.voiceName, style: `Announce it like an excited documentary host, short and punchy, in ${langName(P.settings.lang)}`, projectId: P.id, name: "m-ovoz" });
          x.voice = { url: r.url, dur: r.duration, text: vText(x) }; save(); }
        catch (er) { fail++; last = errorText(er); if (/kalit|key|quota|kvota|billing|401|403|429/i.test(last)) break; }
        vDone++; if (tab === "voice") panel(); }
      vBusy = false; L.voice = true; save(); panel(); toast(fail ? `Ovoz: ${fail} ta xato — ${last}` : "Diktor ovozlari tayyor", !!fail);
    }
    async function aiBg() {
      const subj = P.settings.subject || P.name || "giant creatures";
      await openImageStudio({
        project: P,
        ratio: "16:9",
        settings: S,
        title: "Monster orqa foni · Rasm generatsiyasi",
        subtitle: "Google Flow (dastur ichida) yoki fayldan",
        noPatch: true,
        jobs: [{
          index: 0,
          label: "Monster fon rasmi",
          query: `${subj} wide landscape sky`,
          prompt: `Wide empty background landscape for a giant size comparison video, theme: ${subj}. Low flat horizon at the bottom, big open sky taking most of the picture, soft cinematic light, slightly desaturated so foreground figures stand out, no characters, no creatures, no people, no text, no letters, no watermark`,
          ratio: "16:9",
          name: "monster-fon",
          hasImage: !!(L.bg === "own" && L.bgUrl),
          image: L.bg === "own" ? L.bgUrl : null
        }],
        onEach: async (_idx, url) => {
          L.bgUrl = url; L.bgKind = "image"; L.bg = "own";
          await res.waitImg(url);
          changed();
        }
      });
    }
    const cv = $("#cv"), g = cv.getContext("2d"); let surf = null;
    const fit = () => { const r = $("#stageWrap").getBoundingClientRect(), b = [1920, 1080], sc = Math.min((r.width - 24) / b[0], (r.height - 16) / b[1]); if (sc <= 0) return; const w = Math.floor(b[0] * sc), h = Math.floor(b[1] * sc); $("#stage").style.width = w + "px"; $("#stage").style.height = h + "px"; const D = Math.min(devicePixelRatio || 1, 2, 1600 / Math.max(w, h)), W2 = Math.round(w * D), H2 = Math.round(h * D); cv.width = W2; cv.height = H2; surf = document.createElement("canvas"); surf.width = W2; surf.height = H2; draw(); };
    function draw() { if (!surf) return; drawMonster(surf, tNow, P, plan, res); g.drawImage(surf, 0, 0); $("#tNow").textContent = fmt(tNow); cap?.set(tNow); $("#pSeek").value = Math.round(tNow / plan.total * 1000); const k = Math.floor((tNow - plan.intro) / plan.per); $("#frLbl").textContent = tNow < plan.intro ? "Sarlavha" : k >= plan.items.length ? "Oxiri" : `${k + 1}/${plan.items.length}`; }
    const stopAudio = () => { srcs.forEach(s => { try { s.stop(); } catch {} }); srcs = []; };
    async function play() { if (tNow >= plan.total - .1) tNow = 0; actx = actx || new AudioContext(); await actx.resume(); stopAudio(); srcs = await scheduleMonster(actx, P, plan, tNow, actx.destination); playing = true; t0 = tNow; wall0 = performance.now(); $("#pPlay").innerHTML = icon("pause"); raf = requestAnimationFrame(loop); }
    function pause() { playing = false; cancelAnimationFrame(raf); stopAudio(); $("#pPlay").innerHTML = icon("play"); }
    function loop(n) { if (!playing) return; tNow = Math.min(plan.total, t0 + (n - wall0) / 1000); draw(); if (tNow >= plan.total) return pause(); raf = requestAnimationFrame(loop); }
    const jump = d => { if (playing) pause(); const k = Math.floor((tNow - plan.intro) / plan.per) + d; tNow = Math.max(0, Math.min(plan.total - .1, plan.intro + Math.max(0, k) * plan.per + plan.per * .7)); draw(); };
    const changed = (rp = false) => { save(); if (rp) { plan = monsterPlan(P); tNow = Math.min(tNow, plan.total); strip(); } draw(); panel(); };
    const stopPrev = () => { try { prevAudio?.pause(); } catch {} prevAudio = null; stopMusicPreview(); };
    async function doExport() {
      pause(); stopPrev();
      runExport(P, Ps => { const P = Ps, L = Ps.look, plan = monsterPlan(Ps); return { plan, draw: async (c, tt) => { await res.seekBg(L, tt); drawMonster(c, tt, P, plan, res); }, prepare: async () => { await Promise.all([loadFont("Montserrat"), loadFont("Lora"), loadF(L.txt.font)]); await prepareMonster(P, res); }, audio: () => renderWav(plan.total, (ctx, t1, out) => scheduleMonster(ctx, P, plan, t1, out), document.documentElement.classList.contains("mobile") ? 24000 : undefined, document.documentElement.classList.contains("mobile") ? 1 : 2) }; }, { save, after: () => { res.resumeBg(L); }, seo: () => go("seo") });
    }
    ex.onclick = e => { const q = e.target.closest("#mQ button"); if (q) { P.export.quality = q.dataset.v; save(); ex.innerHTML = exHtml(); paintIcons(ex); } if (e.target.closest("#mExp, #mQual")) doExport(); };
    body.addEventListener("click", e => { if (tab === "music") musicLibEvent(e, L, rd => { if (rd) changed(); else panel(); }); });
    body.onclick = async e => {
      const tg = e.target;
      const tb = tg.closest("[data-tab]"); if (tb) { tab = tb.dataset.tab; $$("#rail .rail-btn").forEach(b => b.classList.toggle("on", b === tb)); panel(); return; }
      if (tg.closest("#pPlay")) playing ? pause() : play();
      if (tg.closest("#pPrev")) jump(-1); if (tg.closest("#pNext")) jump(1);
      const at = tg.closest("[data-at]"); if (at) { if (playing) pause(); tNow = +at.dataset.at; draw(); }
      const sk = tg.closest("[data-sky]"); if (sk) { L.bg = sk.dataset.sky; if (L.bg === "own") await res.waitImg(L.bgKind === "video" ? null : L.bgUrl); changed(); }
      const bi = tg.closest("#bgImg, #bgVid"); if (bi) { try { const vid = bi.id === "bgVid", [f] = await turon.media.import(P.id, vid ? "video" : "image", false); if (f) { L.bgUrl = f.url; L.bgKind = vid ? "video" : "image"; L.bg = "own"; if (!vid) await res.waitImg(f.url); changed(); if (vid) setTimeout(draw, 600); } } catch (er) { toast(errorText(er), true); } }
      if (tg.closest("#bgAi")) aiBg();
      if (tg.closest("#bgX")) { L.bgUrl = ""; L.bgKind = ""; if (L.bg === "own") L.bg = "pastel"; changed(); }
      if (tg.closest("#vGen")) genVoices(!vBusy && P.items.every(x => x.voice?.url && x.voice.text === vText(x)));
      const dr = tg.closest("#mDir button"); if (dr) { L.dir = dr.dataset.v; changed(); }
      const pe = tg.closest("#tPer button"); if (pe) { P.settings.per = +pe.dataset.v; changed(true); }
      const s = tg.closest("[data-sw]"); if (s) { const [a, b] = s.dataset.sw.split("."); if (b) L[a][b] = !L[a][b]; else L[a] = !L[a]; changed(["titleOn", "outro", "lineup"].includes(s.dataset.sw)); }
      const fo = tg.closest("[data-font]"); if (fo) { L.txt.font = fo.dataset.font; await loadF(L.txt.font); changed(); }
      const txa = tg.closest("[data-txa]"); if (txa) { L.txt.anim = txa.dataset.txa; changed(); }
      const sc = tg.closest("[data-silc]"); if (sc) { L.sil.color = sc.dataset.silc; changed(); }
      const rsh = tg.closest("[data-rsh]"); if (rsh) { L.real.shape = rsh.dataset.rsh; seeReal(); changed(); }
      const rxy = tg.closest("[data-rxy]"); if (rxy) { const [x, y] = rxy.dataset.rxy.split(",").map(Number); const R = rTarget(); R.x = x; R.y = y; seeReal(); changed(); }
      const rsc = tg.closest("#rScope button"); if (rsc) { const x = P.items[curReal()]; if (x) { if (rsc.dataset.v === "one") x.realPos = { x: L.real.x, y: L.real.y, size: L.real.size }; else delete x.realPos; } changed(); }
      if (tg.closest("#rFocus")) { const i = curReal(); if (i >= 0) pickFocus(i); }
      const rst = tg.closest("[data-rst]"); if (rst) { L.real.stroke = rst.dataset.rst; seeReal(); changed(); }
      if (tg.closest("#subPrev")) { if (playing) pause(); tNow = Math.max(0, plan.outroS + .3); play(); }
      if (tab === "sub" && subPanelEvent(e, L.sub, rd => { save(); seeSub(); draw(); if (rd) panel(); })) return;
      if (tg.closest("#mMusImp")) { try { const [f] = await turon.media.import(P.id, "audio", false); if (f) { stopPrev(); L.musicUrl = f.url; L.musicName = f.name; changed(); } } catch (er) { toast(errorText(er), true); } }
      if (tg.closest("#mMusX")) { stopPrev(); L.musicUrl = ""; L.musicName = ""; changed(); }
      if (tg.closest("#mMusP") && L.musicUrl) { if (prevAudio) stopPrev(); else { prevAudio = new Audio(L.musicUrl); prevAudio.volume = L.vol.music / 100; prevAudio.play().catch(() => {}); } }
    };
    // o'zgartirilayotgan narsa ko'rinib tursin: haqiqiy rasm (qahramon o'rtasi) yoki obuna (oxiri)
    const seeReal = () => { if (playing) return; const k = Math.floor((tNow - plan.intro) / plan.per); if (tNow < plan.intro || k >= plan.items.length || !P.items.some(x => x.real)) { const i = Math.max(0, P.items.findIndex(x => x.real)); tNow = plan.intro + i * plan.per + plan.per * (T_REAL + .2); } else if ((tNow - plan.intro) / plan.per - k < T_REAL + .1) tNow = plan.intro + k * plan.per + plan.per * (T_REAL + .2); };
    // hozir ko'rinayotgan (yoki birinchi) haqiqiy rasmli qahramon
    const curReal = () => { const k = Math.floor((tNow - plan.intro) / plan.per); if (tNow >= plan.intro && k < P.items.length && P.items[k]?.real) return k; return P.items.findIndex(x => x.real); };
    // o'zgartiriladigan sozlama: shu qahramonniki (alohida bo'lsa) yoki umumiy
    const rTarget = () => { const x = P.items[curReal()]; return x?.realPos ? x.realPos : L.real; };
    // rasmning asosiy ko'rinadigan joyini tanlash (bosish) + yaqinlashtirish
    async function pickFocus(i) {
      const x = P.items[i], fo = { x: .5, y: .5, z: 1, ...(x.realFocus || {}) };
      const v = await modal(`<h3>Ko'rinadigan joy — ${esc(x.name)}</h3><p class="muted" style="margin:0 0 8px">Rasmning eng muhim joyiga bosing (masalan, maxluqning boshi). Videoda shu joy ko'rinadi.</p>
        <div class="focus-ed"><div class="focus-img" id="foBox"><img src="${esc(x.real)}" alt="" draggable="false"><i id="foDot"></i></div>
        <div class="focus-side"><canvas id="foPrev" width="220" height="220"></canvas><h4>Yaqinlashtirish</h4><div class="slider"><input type="range" id="foZ" min="100" max="300" value="${Math.round(fo.z * 100)}"><output>${Math.round(fo.z * 100)}%</output></div></div></div>`,
        [{ v: "reset", l: "Markazga qaytarish", cls: "ghost" }, { v: "cancel", l: "Bekor qilish", cls: "ghost" }, { v: "ok", l: "Saqlash", cls: "gold" }],
        { mount: cc => { const box = cc.querySelector("#foBox"), im = box.querySelector("img"), dot = cc.querySelector("#foDot"), pv = cc.querySelector("#foPrev"), pg = pv.getContext("2d");
          const paint = () => { dot.style.left = fo.x * 100 + "%"; dot.style.top = fo.y * 100 + "%"; if (!im.naturalWidth) return; const r = 110, iw = im.naturalWidth, ih = im.naturalHeight, s2 = Math.max(2 * r / iw, 2 * r / ih) * fo.z, dw = iw * s2, dh = ih * s2;
            const ox = Math.max(r - dw, Math.min(-r, -fo.x * dw)), oy = Math.max(r - dh, Math.min(-r, -fo.y * dh)); pg.clearRect(0, 0, 220, 220); pg.save(); pg.beginPath(); pg.arc(110, 110, r, 0, 7); pg.clip(); pg.drawImage(im, 110 + ox, 110 + oy, dw, dh); pg.restore(); };
          im.onload = paint; paint();
          const set = e => { const b = im.getBoundingClientRect(); fo.x = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)); fo.y = Math.max(0, Math.min(1, (e.clientY - b.top) / b.height)); paint(); };
          let down = false; box.onpointerdown = e => { down = true; box.setPointerCapture(e.pointerId); set(e); }; box.onpointermove = e => { if (down) set(e); }; box.onpointerup = () => { down = false; };
          cc.querySelector("#foZ").oninput = e => { fo.z = +e.target.value / 100; e.target.nextElementSibling.textContent = e.target.value + "%"; paint(); }; } });
      if (v === "ok") x.realFocus = { x: +fo.x.toFixed(3), y: +fo.y.toFixed(3), z: +fo.z.toFixed(2) };
      else if (v === "reset") delete x.realFocus; else return;
      seeReal(); changed();
    }
    const seeSub = () => { if (playing || !L.outro) return; if (tNow < plan.outroS + .5 || tNow > plan.outroS + .5 + SUB_DUR) tNow = Math.min(plan.total - .05, plan.outroS + 2.2); };
    body.addEventListener("input", e => { const tg = e.target;
      if (tab === "sub" && subPanelEvent(e, L.sub, rd => { save(); seeSub(); draw(); if (rd) panel(); })) return;
      if (tg.dataset.txs !== undefined) { L.txt.size = +tg.value; tg.nextElementSibling.textContent = tg.value + "%"; save(); draw(); }
      if (tg.dataset.txc) { L.txt[tg.dataset.txc] = tg.value; save(); draw(); }
      if (tg.dataset.silcc !== undefined) { L.sil.color = tg.value; save(); draw(); }
      if (tg.dataset.rsz !== undefined) { rTarget().size = +tg.value; tg.nextElementSibling.textContent = tg.value + "%"; seeReal(); save(); draw(); }
      if (tg.dataset.rsw !== undefined) { L.real.sw = +tg.value; tg.nextElementSibling.textContent = tg.value + "px"; seeReal(); save(); draw(); }
      if (tg.dataset.rstc !== undefined) { L.real.stroke = tg.value; seeReal(); save(); draw(); }
      if (tg.id === "mOutro") { L.outroText = tg.value; save(); draw(); }
    });
    body.oninput = e => { const tg = e.target; if (tg.id === "pSeek") { if (playing) pause(); tNow = +tg.value / 1000 * plan.total; draw(); } if (tg.dataset.sl) { L.vol[tg.dataset.sl] = +tg.value; tg.nextElementSibling.textContent = tg.value + "%"; save(); } if (tg.id === "mChan") { L.chan = tg.value; save(); draw(); } };
    body.onchange = e => { if (e.target.id === "vName") { L.voiceName = e.target.value; P.items.forEach(x => { if (x.voice) x.voice.text = ""; }); save(); panel(); } };
    const onKey = e => { if (e.target.closest?.(TYPING)) return; if (e.code === "Space") { e.preventDefault(); playing ? pause() : play(); } if (e.key === "ArrowLeft") jump(-1); if (e.key === "ArrowRight") jump(1); };
    document.addEventListener("keydown", onKey);
    const ro = new ResizeObserver(fit); ro.observe($("#stageWrap"));
    const offSub = subDraggable(cv, () => L.outro ? L.sub : null, () => tNow >= plan.outroS + .5 && tNow <= plan.outroS + .5 + SUB_DUR, () => draw(), () => { save(); if (tab === "sub") panel(); });
    // haqiqiy rasmni sudrash
    let rdrag = null; const realVisible = () => { const k = Math.floor((tNow - plan.intro) / plan.per); return tNow >= plan.intro && tNow < plan.lineS && P.items[k]?.real && (tNow - plan.intro) / plan.per - k >= T_REAL; };
    const rpt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    const rNow = () => realOf(L, P.items[Math.floor((tNow - plan.intro) / plan.per)]);
    const rHit = ([x, y]) => { const R = rNow(), rad = 160 / 1080 * (R.size / 100) * 1.1, ar = cv.width / cv.height; return Math.abs((x - R.x) * ar) < rad && Math.abs(y - R.y) < rad; };
    const rDown = e => { if (!realVisible() || !rHit(rpt(e))) return; const [x, y] = rpt(e), R = rNow(); rdrag = { ox: x - R.x, oy: y - R.y, T: P.items[Math.floor((tNow - plan.intro) / plan.per)]?.realPos || L.real }; cv.setPointerCapture(e.pointerId); e.stopImmediatePropagation(); };
    const rMove = e => { if (!rdrag) { if (realVisible() && rHit(rpt(e))) cv.style.cursor = "grab"; return; } const [x, y] = rpt(e); rdrag.T.x = Math.max(.08, Math.min(.92, x - rdrag.ox)); rdrag.T.y = Math.max(.1, Math.min(.9, y - rdrag.oy)); draw(); };
    const rUp = () => { if (rdrag) { rdrag = null; save(); if (tab === "real") panel(); } };
    cv.addEventListener("pointerdown", rDown, true); cv.addEventListener("pointermove", rMove); cv.addEventListener("pointerup", rUp);
    strip(); panel();
    Promise.all([loadFont("Montserrat"), loadFont("Lora"), loadF(L.txt.font), prepareMonster(P, res)]).then(draw).catch(draw);
    // video fon: to'xtab turganda ham jonli ko'rinsin
    const bgTick = setInterval(() => { if (!playing && L.bg === "own" && L.bgKind === "video") draw(); }, 120);
    return () => { offSub(); clearInterval(bgTick); vStop = true; pause(); stopPrev(); ro.disconnect(); ex.remove(); document.removeEventListener("keydown", onKey); try { actx?.close(); } catch {} };
  }

  /* ---------- 5. SEO ---------- */
  function stSeo(body) {
    body.innerHTML = `<div class="qpage"><div class="box stack" style="max-width:1000px;margin:0 auto">
      <div class="row" style="justify-content:space-between"><h3 style="margin:0">YouTube SEO</h3><div class="row"><button class="btn" id="oExt">${icon("ext")} Tashqi AI orqali</button><button class="btn gold" id="oGen">${icon("sparkle")} AI bilan yozish</button></div></div>
      <div class="field"><label>Sarlavha</label><div class="row"><input class="input grow" id="oT" value="${esc(P.seo.title)}"><button class="btn sm" data-oc="oT">${icon("copy")}</button></div></div>
      <div class="field"><label>Tavsif</label><textarea class="input" id="oD" rows="10">${esc(P.seo.desc)}</textarea><button class="btn sm" data-oc="oD" style="align-self:flex-start">${icon("copy")} Nusxalash</button></div>
      <div class="field"><label>Teglar</label><div class="row"><input class="input grow" id="oG" value="${esc(P.seo.tags)}"><button class="btn sm" data-oc="oG">${icon("copy")}</button></div></div>
      <div class="err-msg" id="oErr"></div></div></div>${foot("studio", null)}`;
    const seoPrompt = () => `Write YouTube SEO in ${langName(P.settings.lang)} for a "size comparison" video (figures from the smallest to the largest). Title idea: ${P.name}. Items: ${P.items.map(x => `${x.name} (${x.h} m)`).join(", ")}.\nReturn only JSON {"title":"max 70 chars, clickable","description":"hook + list with heights + subscribe call","tags":"comma separated, 15-25 tags"}`;
    const applySeo = txt => { const j = JSONof(txt); P.seo = { title: j.title || "", desc: j.description || "", tags: Array.isArray(j.tags) ? j.tags.join(", ") : j.tags || "" }; save(); stSeo(body); paintIcons(body); return true; };
    body.oninput = e => { const m = { oT: "title", oD: "desc", oG: "tags" }[e.target.id]; if (m) { P.seo[m] = e.target.value; save(); } };
    body.onclick = async e => {
      const c = e.target.closest("[data-oc]"); if (c) copyText($("#" + c.dataset.oc).value);
      if (e.target.closest("#oExt")) externalAI({ title: "SEO'ni tashqi AI'da yozish", blocks: [{ label: "SEO", text: seoPrompt() }], placeholder: "AI javobini (JSON) shu yerga qo'ying", apply: applySeo });
      if (e.target.closest("#oGen")) { const b = e.target.closest("#oGen"); b.innerHTML = '<span class="spin"></span>'; try { applySeo(await turon.ai.text({ ...textModel(S()), json: true, prompt: seoPrompt() })); } catch (er) { $("#oErr").textContent = errorText(er); b.innerHTML = icon("sparkle") + " AI bilan yozish"; } }
    };
    body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); });
  }

  go(STEPS.some(s => s[0] === P.step) ? P.step : "topic");
  return () => { if (cleanupStep) cleanupStep(); turon.projects.save(P); };
}
