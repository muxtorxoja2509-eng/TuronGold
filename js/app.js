// Turon Gold — sahifalar: Bosh sahifa, Loyihalarim, Yaratish, Darsliklar, Sozlamalar va Quiz oqimi.
import { $, $$, esc, icon, paintIcons, toast, errorText, confirmBox, ago } from "./ui.js";
import { TEMPLATES, TOPICS, cover, topicOf, DEFAULT_MODELS, PROVIDERS, UI_LANGS, models } from "./data.js";
import { t, setUiLang } from "./i18n.js";
import { newQuizProject, openQuiz } from "./quiz/flow.js";
import { newStoryProject, newReadyProject, newCustomProject, openStory } from "./story/flow.js";
import { newMonsterProject, openMonster } from "./monster/flow.js";
import { newCardsProject, openCards } from "./cards/flow.js";
import { initAccount, featureOn, onAccount, renderAccountTab } from "./account-ui.js";
import { startGate } from "./gate.js";
import { openImageStudio } from "./imggen.js";
import { mobilePages, isPhone } from "./mobile-pages.js";

const view = $("#view");
export const app = { settings: {}, route: "home", cleanup: null };
const SOCIAL = { telegram: "https://t.me/+3D_Lgns-rWxhOWY6", instagram: "https://www.instagram.com/oson_youtube/", youtube: "https://www.youtube.com/@oson_youtube" };

async function boot() {
  paintIcons();
  app.settings = await turon.settings.get();
  document.body.dataset.mode = app.settings.mode || "dark";
  setUiLang(app.settings.uiLang || "uz");
  document.addEventListener("click", e => {
    const go = e.target.closest("[data-go]");
    if (go) { e.preventDefault(); navigate(go.dataset.go, go.dataset.arg); }
  });
  $("#followPop").onclick = e => {
    const a = e.target.closest("[data-social]"); if (!a) return;
    turon.shell.open(SOCIAL[a.dataset.social]);
  };
  // Ko'p kadrli loyihalarda (80+ katta rasm) hamma rasm birdan ochilib xotirani to'ldirmasin: ekranda ko'ringanda yuklanadi
  // Yordamchi texnologiyalar: faqat ikonkali tugmaga title dan nom, progress chiziqlariga rol, xato xabarlariga alert
  const a11y = root => {
    for (const b of root.querySelectorAll("button:not([aria-label])")) if (!b.textContent.trim() && b.title) b.setAttribute("aria-label", b.title);
    for (const p of root.querySelectorAll(".progress:not([role])")) { p.setAttribute("role", "progressbar"); p.setAttribute("aria-valuemin", "0"); p.setAttribute("aria-valuemax", "100"); }
    for (const e of root.querySelectorAll(".err-msg:not([role]), .gate-err:not([role])")) e.setAttribute("role", "alert");
    for (const s of root.querySelectorAll(".seg button:not([aria-pressed])")) s.setAttribute("aria-pressed", s.classList.contains("on"));
  };
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { for (const im of n.tagName === "IMG" ? [n] : n.querySelectorAll("img")) { if (!im.hasAttribute("loading")) im.loading = "lazy"; im.decoding = "async"; } a11y(n.parentElement || n); } })
    .observe(document.body, { childList: true, subtree: true });
  a11y(document.body);
  // modullar (masalan musiqa kutubxonasi) xatoni jim yutmaydi — foydalanuvchiga ko'rsatiladi
  window.addEventListener("turon-error", e => toast(String(e.detail || "Xato"), true));
  mobileSheets();
  window.turon?.ota?.ok?.().catch?.(() => {});   // barcha modullar yuklandi — jim yangilangan interfeys «ishladi» (aks holda eski holatga qaytadi)
  await startGate();   // Qurilma ID → @Turongold_bot → TGK- kalit → ism + Telegram (kalitsiz dastur ochilmaydi)
  await initAccount();
  // masofadan funksiya yoqilsa/o'chirilsa — shablonlar sahifasi yangilanadi
  onAccount((s, flagsChanged) => { if (flagsChanged && ["home", "create"].includes(app.route)) navigate(app.route); });
  navigate("home");
  // Oyna qulab qayta yuklangan bo'lsa (main.js render-process-gone) — sababini aytamiz; loyiha avtomatik saqlangan
  const rec = new URLSearchParams(location.search).get("recovered");
  if (rec) { history.replaceState(null, "", location.pathname); toast(rec === "oom" ? "Xotira to'lib qoldi, dastur qayta ochildi. Loyiha saqlangan — «Loyihalarim» dan davom eting. Boshqa dasturlarni yopib qo'ying." : "Dastur oynasi qayta ishga tushirildi. Loyiha saqlangan — «Loyihalarim» dan davom eting.", true); }
}

// Telefon: montaj oynalarida (.studio2) asbob bosilsa — uning paneli pastdan chiqadi; o'sha asbob, × yoki fon bosilsa yopiladi.
// Kompyuterda hech narsa qilmaydi (html.mobile klassi faqat telefon ilovasida). Ko'rinish: mobile/src/mobile.css
function mobileSheets() {
  const isMobile = () => document.documentElement.classList.contains("mobile");
  const close = studio => { const lib = studio?.querySelector(":scope > .lib"); lib?.classList.remove("open"); studio?.querySelector(":scope > .m-scrim")?.setAttribute("hidden", ""); if (studio) studio.dataset.sheet = ""; };
  window.turonCloseSheet = () => { const s = document.querySelector(".studio2 > .lib.open")?.parentElement; if (!s) return false; close(s); return true; };   // Android «Orqaga» tugmasi uchun
  document.addEventListener("click", e => {
    if (!isMobile()) return;
    const studio = e.target.closest(".studio2"); if (!studio) return;
    if (e.target.closest(".m-scrim, .m-sheet-x")) { close(studio); return; }
    const btn = e.target.closest(".rail .rail-btn"); if (!btn || btn.closest(".studio2") !== studio) return;
    const lib = studio.querySelector(":scope > .lib"); if (!lib) return;
    const tab = btn.dataset.tab || btn.textContent.trim();
    if (lib.classList.contains("open") && studio.dataset.sheet === tab) { close(studio); return; }
    if (!lib.querySelector(".m-sheet-x")) { const x = document.createElement("button"); x.type = "button"; x.className = "m-sheet-x"; x.setAttribute("aria-label", "Yopish"); x.textContent = "×"; (lib.querySelector(".lib-head") || lib).append(x); }
    let scrim = studio.querySelector(":scope > .m-scrim"); if (!scrim) { scrim = document.createElement("div"); scrim.className = "m-scrim"; studio.append(scrim); }
    scrim.removeAttribute("hidden"); lib.classList.add("open"); studio.dataset.sheet = tab;
  });
}

export function navigate(route, arg) {
  if (app.cleanup) { try { app.cleanup(); } catch {} app.cleanup = null; }
  document.body.classList.remove("studio-mode");
  app.route = route;
  $$(".side button[data-go]").forEach(b => b.classList.toggle("on", b.dataset.go === route || ((route === "topics" || route === "tplEdit") && b.dataset.go === "create")));
  view.scrollTop = 0;
  const M = isPhone() ? phonePages() : {};   // telefon: asosiy sahifalar dizayn bo'yicha alohida (mobile-pages.js)
  (M[route] || { home, projects, create, topics, tutorials, settings, project: openProject, tplEdit }[route])?.(arg);
}

let _mp = null;
function phonePages() {
  return _mp ||= mobilePages({ app, view, navigate, startTopic, openProject, featureOn, setUiLang,
    renderTab: (tab, body) => settings(tab, body),
    newReady: async () => { try { turon.account.event("create.ready"); const p = newReadyProject(); p.settings.lang = app.settings.lastLang || "uz"; await turon.projects.save(p); openProject(p.id, p); } catch (e) { toast(errorText(e), true); } },
    newCustom: async c => { if (!c) return; const p = newCustomProject(c); p.settings.lang = app.settings.lastLang || "uz"; await turon.projects.save(p); openProject(p.id, p); } });
}
/* ---------------- Bosh sahifa ---------------- */
function home() {
  const slides = Object.entries(TOPICS).filter(([tpl]) => TEMPLATES.some(x => x.id === tpl) && featureOn(tpl)).flatMap(([tpl, list]) => list.map(x => ({ tpl, ...x })));
  const tpls = TEMPLATES.filter(x => featureOn(x.id));
  // kamaytirilgan animatsiya sozlamasi yoqilgan bo'lsa — karusel o'zi almashmaydi
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let idx = 0, paused = !!reduce;
  const pauseLbl = () => paused ? t("Avtomatik almashishni yoqish") : t("Avtomatik almashishni to'xtatish");
  view.innerHTML = `<div class="page">
    <div class="page-head"><h1>${t("Bosh sahifa")}</h1></div>
    ${slides.length ? `<section class="hero" id="hero" role="region" aria-roledescription="${t("karusel")}" aria-label="${t("Tavsiya etilgan yo'nalishlar")}">
      ${slides.map((s, i) => `<div class="hero-slide${i === 0 ? " on" : ""}" style="background-image:url('${cover(s.hero)}')" aria-hidden="true"></div>`).join("")}
      <div class="hero-text" aria-live="${paused ? "polite" : "off"}"><span class="pill" id="heroTpl"></span><h2 id="heroName"></h2>
        <button class="btn gold" id="heroGo">${t("Qo'llash")} ${icon("chevR")}</button></div>
      <div class="hero-dots" id="heroDots" role="group" aria-label="${t("Slaydlar")}"></div>
      <div class="hero-ctrl"><button id="heroPrev" aria-label="${t("Oldingi slayd")}" title="${t("Oldingi slayd")}">${icon("chevL")}</button><button id="heroPause" aria-pressed="${paused}" aria-label="${pauseLbl()}" title="${pauseLbl()}">${icon(paused ? "play" : "pause")}</button><button id="heroNext" aria-label="${t("Keyingi slayd")}" title="${t("Keyingi slayd")}">${icon("chevR")}</button></div>
    </section>` : `<section class="hero-empty empty-state box" id="hero"><h3>${t("Hozircha faol shablon yo'q")}</h3><p>${t("Administrator shablonlarni yoqqanda shu yerda ko'rinadi. Mavjud loyihalaringizni pastda ochishingiz mumkin.")}</p></section>`}
    <h2 class="sec">${t("Shablonlar")}</h2>
    ${tpls.length ? `<div class="tpl-grid">${tpls.map(tplCard).join("")}</div>` : `<p class="muted">${t("Faol shablon yo'q.")}</p>`}
    <h2 class="sec">${t("Oxirgi loyihalar")} <button class="btn sm ghost" data-go="projects">${t("Hammasi")} ${icon("chevR")}</button></h2>
    <div class="proj-grid" id="recent"></div>
  </div>`;
  if (slides.length) {
    let tm = 0;
    const show = i => {
      if (!$("#heroTpl")) { clearInterval(tm); return; }   // bosh sahifadan chiqilgan — taymer to'xtaydi
      idx = (i + slides.length) % slides.length;
      $$(".hero-slide").forEach((el, k) => el.classList.toggle("on", k === idx));
      const s = slides[idx];
      $("#heroTpl").textContent = TEMPLATES.find(x => x.id === s.tpl)?.name || "";
      $("#heroName").textContent = s.name;
      $("#heroDots").innerHTML = slides.map((x, k) => `<button class="${k === idx ? "on" : ""}" data-dot="${k}" aria-label="${esc(x.name)} (${k + 1}/${slides.length})" aria-current="${k === idx}"></button>`).join("");
    };
    show(0);
    tm = setInterval(() => { if (!paused && !document.hidden) show(idx + 1); }, 3000);
    app.cleanup = () => clearInterval(tm);
    $("#heroPrev").onclick = () => show(idx - 1);
    $("#heroNext").onclick = () => show(idx + 1);
    $("#heroDots").onclick = e => { const d = e.target.closest("[data-dot]"); if (d) show(+d.dataset.dot); };
    $("#heroPause").onclick = e => { paused = !paused; const b = e.currentTarget; b.innerHTML = icon(paused ? "play" : "pause"); b.setAttribute("aria-pressed", paused); b.setAttribute("aria-label", pauseLbl()); b.title = pauseLbl(); $(".hero-text")?.setAttribute("aria-live", paused ? "polite" : "off"); };
    $("#hero").addEventListener("focusin", () => { paused = true; });   // klaviatura bilan kirilsa — slayd qochib ketmasin
    $("#heroGo").onclick = () => startTopic(slides[idx].tpl, slides[idx].id);
  }
  bindTemplates();
  renderProjectCards($("#recent"), 4);
}
function tplCard(x) {
  return `<button class="tpl" data-tpl="${x.id}" style="background-image:url('${cover(x.cover)}')">
    ${x.ready ? "" : `<span class="soon">${t("Tez orada")}</span>`}
    <span class="tpl-meta"><b>${esc(x.name)}</b><small>${x.id === "aistudio" ? t("Mavzu · daqiqa · uslub") : TOPICS[x.id].length + " " + t("yo'nalish")}</small></span></button>`;
}
function bindTemplates() { $$("[data-tpl]").forEach(b => { b.onclick = () => b.dataset.tpl === "aistudio" ? startTopic("aistudio", "explain") : navigate("topics", b.dataset.tpl); /* AI Animatsiyada yo'nalish yo'q: mavzu, daqiqa, uslub 1-qadamda */ }); }

/* ---------------- Yaratish / yo'nalishlar ---------------- */
function create() {
  const mine = app.settings.myTemplates || [];
  view.innerHTML = `<div class="page"><div class="page-head"><div><h1>${t("Yaratish")}</h1><p>${t("Shablonni tanlang")}</p></div></div>
    <div class="create-actions"><button class="ca-btn" id="cTpl"><span class="ca-ic">${icon("plus")}</span><span><b>Shablon yaratish</b><small>O'z stilingiz, qoidalaringiz, qahramonlaringiz va muqovangiz bilan</small></span></button>
      <button class="ca-btn" id="cReady"><span class="ca-ic">${icon("mic")}</span><span><b>Tayyor loyiha</b><small>Tayyor ovozni qo'ying — dastur tinglab, rasmlar rejasini va promptlarni tuzadi, rasmlarni ovozga moslab joylaydi</small></span></button></div>
    ${mine.length ? `<h2 class="sec">Mening shablonlarim</h2><div class="tpl-grid">${mine.map(c => `<div class="my-tpl"><button class="tpl" data-mytpl="${esc(c.id)}" style="background-image:url('${esc(c.cover || cover("template-stickman"))}')"><span class="tpl-meta"><b>${esc(c.name || "Nomsiz")}</b><small>${esc(c.about || "")}</small></span></button><button class="icon-btn sm tpl-edit" data-edtpl="${esc(c.id)}" title="Tahrirlash">${icon("gear")}</button></div>`).join("")}</div>` : ""}
    <h2 class="sec">Tayyor shablonlar</h2><div class="tpl-grid">${TEMPLATES.filter(x => featureOn(x.id)).map(tplCard).join("")}</div></div>`;
  bindTemplates();
  if (!featureOn("custom")) $("#cTpl").remove(); if (!featureOn("ready")) $("#cReady").remove();
  $("#cTpl")?.addEventListener("click", () => navigate("tplEdit"));
  if ($("#cReady")) $("#cReady").onclick = async () => { try { turon.account.event("create.ready"); const p = newReadyProject(); p.settings.lang = app.settings.lastLang || "uz"; await turon.projects.save(p); openProject(p.id, p); } catch (e) { toast(errorText(e), true); } };
  view.querySelectorAll("[data-mytpl]").forEach(b => { b.onclick = async () => { const c = mine.find(x => x.id === b.dataset.mytpl); if (!c) return; const p = newCustomProject(c); p.settings.lang = app.settings.lastLang || "uz"; await turon.projects.save(p); openProject(p.id, p); }; });
  view.querySelectorAll("[data-edtpl]").forEach(b => { b.onclick = e => { e.stopPropagation(); navigate("tplEdit", b.dataset.edtpl); }; });
}
/* ---------------- O'z shablonimni yaratish (FlowCraft kabi) ---------------- */
function tplEdit(id) {
  const list = app.settings.myTemplates || [], old = list.find(x => x.id === id);
  const c = old ? JSON.parse(JSON.stringify(old)) : { id: "t" + Date.now().toString(36), name: "", about: "", cover: "", factual: true, minutes: 8, ratio: "16:9", style: "", rules: "", imgRules: "", thumbs: "", seo: "", heroes: [] };
  const render = () => {
    view.innerHTML = `<div class="page te-page"><div class="back-row"><button class="btn sm ghost" data-go="create">${icon("chevL")} ${t("Yaratish")}</button></div>
      <div class="page-head"><div><h1>${old ? "Shablonni tahrirlash" : "Yangi shablon"}</h1><p>Stil, qahramonlar, qoidalar va muqova — shu shablon bilan har safar bir xil uslubdagi video chiqadi</p></div>
        <div class="row">${old ? `<button class="btn danger" id="teDel">${icon("trash")} O'chirish</button>` : ""}<button class="btn gold" id="teSave">${icon("check")} Saqlash</button></div></div>
      <div class="te-grid">
        <section class="box stack"><div class="field"><label>Shablon nomi</label><input class="input" data-k="name" value="${esc(c.name)}" placeholder="Masalan: Qadimgi sivilizatsiyalar"></div>
          <div class="field"><label>Qisqa tavsif</label><input class="input" data-k="about" value="${esc(c.about)}" placeholder="Kanal yo'nalishi, ohang"></div>
          <div class="row"><div class="field grow"><label>Yo'nalish</label><div class="seg" id="teFact"><button data-v="1" class="${c.factual ? "on" : ""}">Faktlarga asoslangan</button><button data-v="0" class="${c.factual ? "" : "on"}">Badiiy</button></div></div>
            <div class="field"><label>Davomiylik (daqiqa)</label><input class="input" type="number" min="1" max="30" data-k="minutes" value="${c.minutes}" style="width:110px"></div>
            <div class="field"><label>Format</label><div class="seg" id="teRatio"><button data-v="16:9" class="${c.ratio === "16:9" ? "on" : ""}">16:9</button><button data-v="9:16" class="${c.ratio === "9:16" ? "on" : ""}">9:16</button></div></div></div></section>
        <section class="box stack"><label class="lbl-sm">Muqova</label><button class="te-cover" id="teCover" style="${c.cover ? `background-image:url('${esc(c.cover)}')` : ""}">${c.cover ? "" : icon("image") + " Muqova rasmini tanlash"}</button><button type="button" class="btn sm ghost" id="teCoverAi">${icon("sparkle")} Muqovani yaratish (Flow / AI)</button></section>
        <section class="box stack full"><div class="field"><label>Vizual stil (inglizcha yaxshiroq) — har bir kadr promptiga qo'shiladi</label><textarea class="input" rows="3" data-k="style" placeholder="Masalan: Simple 2D flat vector cartoon, thick black outlines, warm colors…">${esc(c.style)}</textarea></div>
          <div class="field"><label>Ssenariy va kadr qoidalari</label><textarea class="input" rows="4" data-k="rules" placeholder="Masalan: har sahna savol bilan boshlansin; yurishlar xaritada ko'rsatilsin">${esc(c.rules)}</textarea></div>
          <div class="field"><label>Rasm qoidalari</label><textarea class="input" rows="3" data-k="imgRules" placeholder="Rasmlar qanday chizilsin: kompozitsiya, kamera, ranglar…">${esc(c.imgRules)}</textarea></div>
          <div class="row"><div class="field grow"><label>Muqova (thumbnail) g'oyalari</label><textarea class="input" rows="2" data-k="thumbs">${esc(c.thumbs)}</textarea></div><div class="field grow"><label>SEO eslatmalari</label><textarea class="input" rows="2" data-k="seo">${esc(c.seo)}</textarea></div></div></section>
        <section class="box stack full"><div class="field"><label>Qahramonlar <span class="faint">— har kadrda bir xil ko'rinadi. Rasmini tanlasangiz, AI tashqi ko'rinishini o'zi yozadi.</span></label>
          <div>${c.heroes.map((h, i) => `<div class="hero-row"><button class="hero-pic" data-hpic="${i}">${h.image ? `<img src="${esc(h.image)}" alt="">` : icon("image") + "<span>Rasmdan</span>"}</button><input class="input" data-hn="${i}" value="${esc(h.name)}" placeholder="Ismi" style="width:170px"><textarea class="input grow" data-hl="${i}" rows="2" placeholder="Tashqi ko'rinishi (inglizcha)">${esc(h.look)}</textarea><button type="button" class="btn xs ghost" data-hgen="${i}" title="Qahramon rasmini dastur ichida yaratish (Flow / AI)">${icon("sparkle")}</button><button class="icon-btn sm" data-hd="${i}">${icon("trash")}</button></div>`).join("")}</div>
          <button class="btn sm" id="teHero">${icon("plus")} Qahramon qo'shish</button></div></section>
      </div></div>`;
    paintIcons(view);
  };
  render();
  view.oninput = e => { const tg = e.target; if (tg.dataset.k) c[tg.dataset.k] = tg.type === "number" ? +tg.value : tg.value; if (tg.dataset.hn) c.heroes[+tg.dataset.hn].name = tg.value; if (tg.dataset.hl) c.heroes[+tg.dataset.hl].look = tg.value; };
  view.onclick = async e => {
    const tg = e.target;
    const f = tg.closest("#teFact button"); if (f) { c.factual = f.dataset.v === "1"; render(); }
    const r = tg.closest("#teRatio button"); if (r) { c.ratio = r.dataset.v; render(); }
    if (tg.closest("#teHero")) { c.heroes.push({ name: "", look: "" }); render(); }
    const hd = tg.closest("[data-hd]"); if (hd) { c.heroes.splice(+hd.dataset.hd, 1); render(); }
    if (tg.closest("#teCover")) { try { const [m] = await turon.media.import("shablonlar", "image", false); if (m) { c.cover = m.url; render(); } } catch (er) { toast(errorText(er), true); } }
    if (tg.closest("#teCoverAi")) {
      const prompt = `${c.style || "Bold YouTube storytelling illustration"}. Channel cover art for "${c.name || "Story"}" (${c.about || ""}), vivid cinematic focal point, no text, no letters, no watermark`;
      await openImageStudio({ project: { id: "shablonlar", name: c.name || "Shablon" }, ratio: c.ratio === "9:16" ? "9:16" : "16:9", settings: app.settings, title: "Shablon muqovasi", noPatch: true,
        jobs: [{ index: 0, label: c.name || "Muqova", prompt, name: "shablon-muqova", hasImage: false, image: c.cover }],
        onEach: (_, url) => { c.cover = url; }, onDone: () => render() });
    }
    const hg = tg.closest("[data-hgen]");
    if (hg) {
      const i = +hg.dataset.hgen, h = c.heroes[i];
      if (h) {
        const prompt = `${c.style ? c.style + ". " : ""}Character portrait of ${h.look || h.name || "main character"}, clean simple background, centered, no text, no watermark`;
        await openImageStudio({ project: { id: "shablonlar", name: c.name || "Shablon" }, ratio: c.ratio === "9:16" ? "9:16" : "16:9", settings: app.settings, title: `Qahramon rasmi · ${h.name || (i + 1)}`, noPatch: true,
          jobs: [{ index: i, label: h.name || `Qahramon ${i + 1}`, prompt, name: `qahramon-${i + 1}`, hasImage: false, image: h.image }],
          onEach: (_, url) => { c.heroes[i].image = url; }, onDone: () => render() });
      }
    }
    const hp = tg.closest("[data-hpic]");
    if (hp) { const i = +hp.dataset.hpic; try { const [m] = await turon.media.import("shablonlar", "image", false); if (!m) return; c.heroes[i].image = m.url; render(); const ta = view.querySelector(`[data-hl="${i}"]`); if (ta) { ta.value = "Rasm tasvirlanmoqda…"; ta.disabled = true; }
        c.heroes[i].look = await turon.ai.describe({ model: models(app.settings).text, url: m.url, style: c.style }); if (!c.heroes[i].name) c.heroes[i].name = "Qahramon " + (i + 1); render(); toast("Qahramon tasvirlandi"); } catch (er) { render(); toast(errorText(er), true); } }
    if (tg.closest("#teSave")) {
      if (!c.name.trim()) return toast("Shablon nomini yozing", true);
      const next = [...list.filter(x => x.id !== c.id), c];
      app.settings = await turon.settings.set({ myTemplates: next }); toast("Shablon saqlandi"); navigate("create");
    }
    if (tg.closest("#teDel") && await confirmBox("Shablonni o'chirish", "Shablon o'chiriladi. Undan yaratilgan loyihalar qoladi.", t("O'chirish"), true)) {
      app.settings = await turon.settings.set({ myTemplates: list.filter(x => x.id !== c.id) }); navigate("create");
    }
  };
  app.cleanup = () => { view.oninput = null; view.onclick = null; };
}
function topics(tplId = "quiz") {
  const tpl = TEMPLATES.find(x => x.id === tplId) || TEMPLATES[0];
  view.innerHTML = `<div class="page">
    <div class="back-row"><button class="btn sm ghost" data-go="create">${icon("chevL")} ${t("Shablonlar")}</button><span class="faint">${TOPICS[tpl.id].length} ${t("yo'nalish")}</span></div>
    <div class="page-head"><div><h1>${esc(tpl.name)}</h1>${tpl.ready ? "" : '<p>Bu shablon keyingi bosqichda tayyorlanadi. Hozir Quiz ishlaydi.</p>'}</div></div>
    <div class="topic-grid">${TOPICS[tpl.id].map(x => `<button class="tpl" data-topic="${x.id}" style="background-image:url('${cover(x.cover)}')">
      ${tpl.ready && !x.soon ? "" : `<span class="soon">${t("Tez orada")}</span>`}<span class="tpl-meta"><b>${esc(x.name)}</b></span></button>`).join("")}</div></div>`;
  $$("[data-topic]").forEach(b => { b.onclick = () => startTopic(tpl.id, b.dataset.topic); });
}
async function startTopic(tplId, topicId) {
  if (!featureOn(tplId)) { toast("Bu bo'lim vaqtincha yopiq.", true); return; }
  turon.account.event("create." + tplId);
  if (topicOf(tplId, topicId)?.soon) { toast("Bu yo'nalish keyingi bosqichda qo'shiladi."); return; }
  try {
    const p = tplId === "quiz" ? newQuizProject(topicId) : tplId === "monster" ? newMonsterProject() : tplId === "cards" ? newCardsProject(topicId) : await newStoryProject(tplId, topicId);
    p.settings.lang = app.settings.lastLang || "uz";
    await turon.projects.save(p);
    openProject(p.id, p);
  } catch (e) { toast(errorText(e), true); }
}

/* ---------------- Loyihalarim ---------------- */
async function renderProjectCards(box, limit) {
  let list = [];
  try { list = await turon.projects.list(); } catch (e) { toast(errorText(e), true); }
  if (limit) list = list.slice(0, limit);
  if (!list.length) {
    box.outerHTML = `<div class="empty-state box"><h3>${t("Hali loyiha yo'q")}</h3><p>${t("Shablonni tanlab birinchi videongizni yarating.")}</p><button class="btn gold" data-go="create">${icon("plus")} ${t("Yaratish")}</button></div>`;
    return;
  }
  const STEP = { audio: "Audio", setup: t("Sozlash"), questions: t("Savollar"), voice: t("Ovoz"), studio: t("Studio"), topic: "Mavzu", script: "Ssenariy", frames: "Kadrlar", montage: "Montaj", seo: "SEO", list: "Ro'yxat", images: "Rasmlar", render: "Ko'rish" };
  const sel = box._sel;
  box.innerHTML = list.map(p => {
    const x = topicOf(p.template, p.topic);
    // buzilgan loyiha: sababi va (bo'lsa) oxirgi yaroqli nusxadan tiklash
    if (p.broken) return `<div class="proj broken" data-pid="${p.id}" role="group" aria-label="${esc(t("Buzilgan loyiha"))}: ${esc(p.name)}"><div class="proj-cover" style="display:grid;place-items:center;background:var(--raised)">${icon("x")}</div>
      <div class="proj-body"><div><b>${esc(p.name)}</b><small class="bad">${esc(t("Fayl buzilgan"))}: ${esc(p.reason || "")}</small></div>
      ${p.restorable ? `<button class="btn sm gold" data-restore="${p.id}">${esc(t("Tiklash"))}</button>` : `<small>${esc(t("Zaxira nusxa yo'q"))}</small>`}
      <button class="icon-btn sm" data-del="${p.id}" title="${t("O'chirish")}" aria-label="${t("O'chirish")}">${icon("trash")}</button></div></div>`;
    return `<div class="proj${sel ? " selecting" : ""}${sel?.has(p.id) ? " picked" : ""}" data-pid="${p.id}">${sel ? `<span class="proj-check">${sel.has(p.id) ? icon("check") : ""}</span>` : ""}<button class="proj-cover" data-open="${p.id}" style="background-image:url('${p.cover || cover(x?.cover || "template-quiz")}')"></button>
      <div class="proj-body"><div><b>${esc(p.name)}</b><small>${esc(x?.name || (p.template === "ready" ? "Tayyor loyiha" : p.template === "custom" ? "Mening shablonim" : ""))} · ${STEP[p.step] || ""} · ${ago(p.updated)}</small></div>
      <button class="icon-btn sm" data-del="${p.id}" title="${t("O'chirish")}">${icon("trash")}</button></div></div>`;
  }).join("");
  box.onclick = async e => {
    const o = e.target.closest("[data-open]"), d = e.target.closest("[data-del]");
    if (box._sel) { const c = e.target.closest("[data-pid]"); if (c) { const id = c.dataset.pid; box._sel.has(id) ? box._sel.delete(id) : box._sel.add(id); box._onSel?.(); } return; }
    const rs = e.target.closest("[data-restore]");
    if (rs) { try { await turon.projects.restore(rs.dataset.restore); toast(t("Loyiha oxirgi yaroqli nusxadan tiklandi")); renderProjectCards(box, limit); } catch (er) { toast(errorText(er), true); } return; }
    if (o) openProject(o.dataset.open);
    if (d && await confirmBox("Loyihani o'chirish", "Loyiha va uning barcha fayllari o'chiriladi. Buni qaytarib bo'lmaydi.", t("O'chirish"), true)) {
      await turon.projects.remove(d.dataset.del); navigate(app.route);
    }
  };
}
function projects() {
  view.innerHTML = `<div class="page"><div class="page-head"><div><h1>${t("Loyihalarim")}</h1><p id="pSub">${t("Avtomatik saqlanadi")}</p></div>
    <div class="row" id="pActs"></div></div><div class="proj-grid" id="plist"></div></div>`;
  const box = $("#plist");
  const acts = () => {
    const sel = box._sel;
    $("#pActs").innerHTML = sel ? `<button class="btn ghost" id="pAll">Hammasini tanlash</button><button class="btn ghost" id="pCancel">Bekor qilish</button><button class="btn danger" id="pDel" ${sel.size ? "" : "disabled"}>${icon("trash")} O'chirish (${sel.size})</button>`
      : `<button class="btn ghost" id="pPick">${icon("check")} Tanlash</button><button class="btn gold" data-go="create">${icon("plus")} ${t("Yangi loyiha")}</button>`;
    $("#pSub").textContent = sel ? `${sel.size} ta loyiha tanlandi` : t("Avtomatik saqlanadi");
  };
  box._onSel = () => { renderProjectCards(box); acts(); };
  $("#pActs").onclick = async e => {
    if (e.target.closest("#pPick")) { box._sel = new Set(); box._onSel(); }
    if (e.target.closest("#pCancel")) { box._sel = null; box._onSel(); }
    if (e.target.closest("#pAll")) { box.querySelectorAll("[data-pid]").forEach(c => box._sel.add(c.dataset.pid)); box._onSel(); }
    if (e.target.closest("#pDel") && box._sel?.size) {
      const n = box._sel.size;
      if (!await confirmBox("Loyihalarni o'chirish", `${n} ta loyiha va ularning barcha fayllari o'chiriladi. Buni qaytarib bo'lmaydi.`, `O'chirish (${n})`, true)) return;
      for (const id of box._sel) { try { await turon.projects.remove(id); } catch (er) { toast(errorText(er), true); } }
      box._sel = null; box._onSel(); toast(n + " ta loyiha o'chirildi");
    }
  };
  acts(); renderProjectCards(box);
}
async function openProject(id, preloaded) {
  try {
    const p = preloaded || await turon.projects.load(id);
    turon.account.event("open." + (p.kind || "story"));
    // oldingi sahifani tozalash (bosh sahifa banneri taymeri va h.k.) — loyiha navigate() siz ochilganda ham
    if (app.cleanup) { try { app.cleanup(); } catch {} app.cleanup = null; }
    app.route = "project";
    document.body.classList.add("studio-mode");
    app.cleanup = (p.kind === "story" ? openStory : p.kind === "monster" ? openMonster : p.kind === "cards" ? openCards : openQuiz)(view, p, { settings: () => app.settings, saveSettings: async patch => { app.settings = await turon.settings.set(patch); }, exit: () => navigate("projects") });
  } catch (e) { toast(errorText(e), true); navigate("projects"); }
}

/* ---------------- Darsliklar ---------------- */
function tutorials() {
  // Haqiqiy, kod orqali tekshirilgan qisqa boshlash yo'riqnomalari (tashqi video havolalari hali yo'q — soxta havola qo'yilmaydi)
  const G = [
    [t("Birinchi video (Quiz)"), [t("«Yaratish» → Quiz → yo'nalishni tanlang."), t("«Sozlash»: sarlavha, savollar soni, format (16:9 yoki 9:16 Shorts — Shorts tez rejimni yoqadi)."), t("«Savollar»: «AI bilan yozish» (API kalit kerak) yoki «Tashqi AI orqali» — javob avval tekshiriladi, xato bo'lsa savollar o'zgarmaydi."), t("Rasmlar: «AI bilan rasm», «Flow (dastur ichida)» yoki «Rasmlarni tanlash» (1.png, 2.png… — raqam savol raqamiga mos; taqqoslashda 3b.png — 3-savolning 2-rasmi)."), t("«Ovoz» → «Montaj» → «Eksport»: FPS va render afzalligini tanlang, joyni ko'rsating.")]],
    [t("API kalit qo'shish"), [t("«Sozlamalar» → «API kalitlar» → xizmatni tanlab kalitni qo'ying."), t("«Tekshirish» kalit umuman ishlashini ko'rsatadi; tanlangan modelga kirish alohida «Modelni tekshirish» bilan aniqlanadi."), t("Kalitlar kompyuterning himoyalangan omborida shifrlanadi va logga yozilmaydi.")]],
    [t("Hikoya / AI Animatsiya"), [t("Mavzu → Ssenariy (AI yoki tashqi AI; noto'g'ri javob eski ssenariyni o'zgartirmaydi)."), t("Ovoz: AI ovozi yoki tayyor audio. Matn o'zgarsa eski ovoz kesimi o'chadi."), t("AI Animatsiya: «Andozalar (internetsiz)» — har gapga tayyor sahna; «Tashqi AI orqali» — kod avval sinaladi, yiqilsa eski sahna qoladi.")]],
    [t("Eksport va saqlash"), [t("Render fonda boradi; «To'xtatish» tayyorlash, kadr, ovoz va yakuniy yozish bosqichlarida ishlaydi."), t("Video avval vaqtinchalik faylga yoziladi va tekshiriladi — xato yoki bekor qilish mavjud MP4 ni buzmaydi."), t("Telefonda video Galereyaga saqlanadi; saqlanmasa ilova ichida qoladi va «Ulashish» bilan qayta yuborish mumkin.")]],
    [t("Loyiha buzilsa"), [t("Har saqlashda oxirgi yaroqli nusxa saqlanadi."), t("«Loyihalarim»da buzilgan loyiha sababi bilan ko'rinadi — «Tiklash» tugmasi oxirgi yaroqli nusxani qaytaradi.")]]
  ];
  view.innerHTML = `<div class="page"><div class="page-head"><div><h1>${t("Darsliklar")}</h1><p class="muted">${t("Qisqa boshlash yo'riqnomalari. Video darsliklar tayyor bo'lganda shu yerga qo'shiladi.")}</p></div></div>
    <div class="tut-list">${G.map(([h, steps], i) => `<section class="box stack" aria-labelledby="tut${i}"><h3 id="tut${i}">${esc(h)}</h3><ol>${steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol></section>`).join("")}</div></div>`;
}
/* ---------------- Sozlamalar ---------------- */
function settings(tab = "keys", into) {
  if (into) { const body = into; if (tab === "account") renderAccountTab(body); if (tab === "keys") renderKeys(body); if (tab === "models") renderModels(body);
    if (tab === "about") turon.version().then(v => { body.innerHTML = `<p class="muted">Turon Gold · versiya ${esc(String(v))}</p><button class="btn gold" id="updBtn" style="width:100%">${icon("refresh")} Yangilanishni tekshirish</button><p class="muted" id="updMsg"></p>`;
      $("#updBtn").onclick = async () => { $("#updMsg").textContent = "Tekshirilmoqda…"; try { $("#updMsg").textContent = await turon.update(); } catch (e) { $("#updMsg").textContent = errorText(e); } }; });
    return; }
  const TABS = [["account", "Hisob"], ["keys", t("API kalitlar")], ["models", t("AI modellari")], ["lang", t("Interfeys tili")], ["look", t("Dizayn")], ["about", t("Yangilanish")]];
  view.innerHTML = `<div class="page"><div class="page-head"><h1>${t("Sozlamalar")}</h1></div>
    <div class="set-grid"><nav class="set-tabs">${TABS.map(([id, l]) => `<button data-st="${id}" class="${id === tab ? "on" : ""}">${l}</button>`).join("")}</nav>
    <section class="box" id="setBody"></section></div></div>`;
  $$("[data-st]").forEach(b => { b.onclick = () => settings(b.dataset.st); });
  const body = $("#setBody");
  if (tab === "account") renderAccountTab(body);
  if (tab === "keys") renderKeys(body);
  if (tab === "models") renderModels(body);
  if (tab === "lang") {
    const cur = app.settings.uiLang || "uz";
    body.innerHTML = `<h3 style="margin-top:0">${t("Interfeys tili")}</h3><div class="flag-grid">${UI_LANGS.map(([c, l, f]) =>
      `<button class="flag-card${c === cur ? " on" : ""}" data-ul="${c}"><img src="./assets/flags/${f}.png" alt=""><span>${l}</span></button>`).join("")}</div>
      <p class="faint">Asosiy tugmalar va bo'limlar tarjima qilingan; qolgan matnlar bosqichma-bosqich tarjima qilinadi.</p>`;
    body.onclick = async e => { const b = e.target.closest("[data-ul]"); if (!b) return; app.settings = await turon.settings.set({ uiLang: b.dataset.ul }); setUiLang(b.dataset.ul); settings("lang"); };
  }
  if (tab === "social") {
    const s = app.settings.social || {};
    body.innerHTML = `<div class="stack"><h3 style="margin:0">${t("Bizni kuzating")}</h3>
      <p class="muted" style="margin:0">Chap paneldagi "Bizni kuzating" tugmasiga kursor olib borilganda shu havolalar chiqadi.</p>
      ${[["telegram", "Telegram", "https://t.me/..."], ["instagram", "Instagram", "https://instagram.com/..."], ["youtube", "YouTube", "https://youtube.com/@..."]].map(([k, l, ph]) =>
        `<div class="field"><label>${icon(k)} ${l}</label><input class="input" data-soc="${k}" value="${esc(s[k] || "")}" placeholder="${ph}"></div>`).join("")}
      <div class="row"><button class="btn gold" id="socSave">${t("Saqlash")}</button></div><div class="err-msg" id="socErr"></div></div>`;
    $("#socSave").onclick = async () => {
      const next = {}; let bad = "";
      $$("[data-soc]").forEach(i => { const v = i.value.trim(); if (v && !/^https?:\/\//i.test(v)) bad = "Havola https:// bilan boshlanishi kerak."; next[i.dataset.soc] = v; });
      if (bad) { $("#socErr").textContent = bad; return; }
      app.settings = await turon.settings.set({ social: next }); renderFollow(); toast(t("Saqlandi"));
    };
  }
  if (tab === "look") {
    body.innerHTML = `<div class="stack"><h3 style="margin:0">${t("Dizayn")}</h3><div class="field"><label>${t("Rejim")}</label>
      <div class="seg" id="modeSeg"><button data-v="dark" class="${document.body.dataset.mode === "dark" ? "on" : ""}">${t("Tungi")}</button><button data-v="light" class="${document.body.dataset.mode === "light" ? "on" : ""}">${t("Kunduzgi")}</button></div></div></div>`;
    $("#modeSeg").onclick = async e => {
      const b = e.target.closest("button"); if (!b) return;
      document.body.dataset.mode = b.dataset.v; app.settings = await turon.settings.set({ mode: b.dataset.v }); settings("look");
    };
  }
  if (tab === "about") turon.version().then(v => {
    body.innerHTML = `<h3 style="margin-top:0">Turon Gold</h3><p class="muted">Versiya ${esc(String(v).replace(/^(\d+\.\d+)\.0$/, "$1"))} · YouTube uchun video tayyorlash</p>
      <div class="row"><button class="btn gold" id="updBtn">${icon("refresh")} Yangilanishni tekshirish</button><span class="muted" id="updMsg"></span></div>`;
    $("#updBtn").onclick = async () => { $("#updMsg").textContent = "Tekshirilmoqda…"; try { $("#updMsg").textContent = await turon.update(); } catch (e) { $("#updMsg").textContent = errorText(e); } };
  });
}
function renderModels(body) {
  const m = models(app.settings);
  const sel = (id, val, opts) => `<select class="input" id="${id}">${opts.map(([v, l]) => `<option value="${v}" ${v === val ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  body.innerHTML = `<div class="stack"><h3 style="margin:0">${t("AI modellari")}</h3>
    <p class="muted" style="margin:0">Qaysi xizmat nima ish qilishini tanlang. Yangi model chiqsa, nomini almashtirasiz.</p>
    <div class="field"><label>Savollar va matnlarni kim yozadi</label>${sel("mTP", m.textProvider, [["gemini", "Google Gemini"], ["openai", "OpenAI (ChatGPT)"], ["anthropic", "Anthropic Claude"]])}</div>
    <div class="row"><div class="field grow"><label>Gemini matn modeli</label><input class="input" id="mText" value="${esc(m.text)}"></div>
      <div class="field grow"><label>OpenAI matn modeli</label><input class="input" id="mOText" value="${esc(m.openaiText)}"></div>
      <div class="field grow"><label>Claude matn modeli</label><input class="input" id="mCText" value="${esc(m.claudeText)}"></div></div>
    <div class="field"><label>Ovoz (TTS) modeli — Gemini</label><input class="input" id="mTts" value="${esc(m.tts)}"></div>
    <div class="field"><label>Video modeli — Google Veo (Animatsiya: rasmni jonlantirish)</label><input class="input" id="mVid" value="${esc(m.video || DEFAULT_MODELS.video)}"></div>
    <div class="field"><label>Rasmlarni kim chizadi</label>${sel("mIP", m.imageProvider, [["gemini", "Google Gemini"], ["openai", "OpenAI"]])}</div>
    <div class="row"><div class="field grow"><label>Gemini rasm modeli</label><input class="input" id="mImg" value="${esc(m.image)}"></div>
      <div class="field grow"><label>OpenAI rasm modeli</label><input class="input" id="mOImg" value="${esc(m.openaiImage)}"></div></div>
    <div class="row"><button class="btn gold" id="mSave">${t("Saqlash")}</button><button class="btn ghost" id="mReset">Standartga qaytarish</button></div></div>`;
  $("#mSave").onclick = async () => {
    const v = id => $(id).value.trim();
    app.settings = await turon.settings.set({ models: { textProvider: v("#mTP"), text: v("#mText") || DEFAULT_MODELS.text, openaiText: v("#mOText") || DEFAULT_MODELS.openaiText,
      claudeText: v("#mCText") || DEFAULT_MODELS.claudeText, tts: v("#mTts") || DEFAULT_MODELS.tts, video: v("#mVid") || DEFAULT_MODELS.video, imageProvider: v("#mIP"), image: v("#mImg") || DEFAULT_MODELS.image, openaiImage: v("#mOImg") || DEFAULT_MODELS.openaiImage } });
    toast(t("Saqlandi"));
  };
  $("#mReset").onclick = async () => { app.settings = await turon.settings.set({ models: { ...DEFAULT_MODELS } }); renderModels(body); };
}
// Tanlangan model (Sozlamalar → Modellar) — kalitning umumiy holatidan alohida tekshiriladi
const modelFor = prov => { const m = models(app.settings); return prov === "gemini" ? m.text : prov === "openai" && m.provider === "openai" ? m.text : prov === "anthropic" && m.provider === "anthropic" ? m.text : ""; };
const modelChip = (k, model) => { const r = k.models?.[model]; if (!r) return `<small class="faint">${esc(model)}: ${t("tekshirilmagan")}</small>`;
  const txt = { ok: t("kirish bor"), missing: t("model topilmadi"), denied: t("kirish yo'q"), offline: t("internet yo'q"), error: t("xato") }[r.status] || r.status;
  return `<small class="${r.status === "ok" ? "ok" : "bad"}" role="status">${esc(model)}: ${txt}</small>`; };
async function renderKeys(body) {
  const all = await turon.keys.list();
  const ST = { ok: `<span class="pill ok">${t("Ishlaydi")}</span>`, bad: `<span class="pill bad">${t("Yaroqsiz")}</span>`, offline: '<span class="pill">Internet yo\'q</span>', unknown: `<span class="pill">${t("Tekshirilmagan")}</span>` };
  body.innerHTML = `<div class="stack"><div><h3 style="margin:0 0 4px">${t("API kalitlar")}</h3>
    <p class="muted" style="margin:0">Har bir xizmatga bir nechta kalit qo'shish mumkin: biri tugasa, keyingisi ishlatiladi. ${window.turon?.platform === "mobile" ? "Kalitlar shu telefonda shifrlangan holda saqlanadi." : "Kalitlar kompyuteringizda Windows himoyasi bilan shifrlangan holda saqlanadi."}</p></div>
    ${PROVIDERS.map(([id, name, use, link]) => {
      const list = all.filter(k => k.provider === id);
      return `<div class="prov"><div class="prov-head"><div><b>${name}</b><small>${use}</small></div><button class="btn sm ghost" data-link="${link}">${icon("ext")} ${t("Bepul kalit olish")}</button></div>
        ${list.map(k => `<div class="key-row">${icon("key")}<code>${esc(k.label)}</code>${ST[k.status] || ""}
          <button class="btn sm ghost" data-test="${k.id}" title="${t("Kalit umuman ishlayaptimi")}">${t("Tekshirish")}</button>${modelFor(id) ? `<button class="btn sm ghost" data-mtest="${k.id}" data-model="${esc(modelFor(id))}" title="${t("Tanlangan modelga kirish bormi")}">${t("Modelni tekshirish")}</button>${modelChip(k, modelFor(id))}` : ""}<button class="icon-btn sm" data-rm="${k.id}" title="${t("O'chirish")}" aria-label="${t("O'chirish")}">${icon("trash")}</button></div>`).join("")}
        <div class="row">${id === "azure" ? `<select class="input" data-region style="width:150px" title="Azure'da resurs yaratilgan mintaqa">${["westeurope", "northeurope", "eastus", "westus2", "centralindia", "southeastasia", "uaenorth", "germanywestcentral", "francecentral", "swedencentral"].map(r => `<option>${r}</option>`).join("")}</select>` : ""}<input class="input grow" data-new="${id}" placeholder="${name} kaliti…" autocomplete="off" type="password"><button class="btn" data-add="${id}">${icon("plus")} ${t("Qo'shish")}</button></div>
        ${id === "azure" ? `<p class="faint" style="margin:4px 0 0">Azure portalida «Speech» resursini yarating (Free F0 tarif), keyin «Keys and Endpoint» bo'limidagi KEY 1 va Location (mintaqa)ni shu yerga kiriting.</p>` : ""}
        <div class="err-msg" data-err="${id}"></div></div>`;
    }).join("")}</div>`;
  body.onclick = async e => {
    const l = e.target.closest("[data-link]"); if (l) { turon.shell.open(l.dataset.link); return; }
    const a = e.target.closest("[data-add]");
    if (a) {
      const id = a.dataset.add, inp = body.querySelector(`[data-new="${id}"]`), err = body.querySelector(`[data-err="${id}"]`);
      err.textContent = "";
      try { const reg = id === "azure" ? body.querySelector("[data-region]")?.value : ""; const k = await turon.keys.add(id, reg ? reg + "|" + inp.value.trim() : inp.value.trim()); await turon.keys.test(k.id); renderKeys(body); toast("Kalit qo'shildi"); }
      catch (er) { err.textContent = errorText(er); }
      return;
    }
    const mt = e.target.closest("[data-mtest]");
    if (mt) { mt.disabled = true; mt.innerHTML = '<span class="spin"></span>'; try { await turon.keys.testModel(mt.dataset.mtest, mt.dataset.model); } catch (er) { toast(errorText(er), true); } renderKeys(body); return; }
    const tb = e.target.closest("[data-test]"), r = e.target.closest("[data-rm]");
    if (tb) { tb.innerHTML = '<span class="spin"></span>'; await turon.keys.test(tb.dataset.test); renderKeys(body); }
    if (r && await confirmBox("Kalitni o'chirish", "Bu kalit dasturdan o'chiriladi.", t("O'chirish"), true)) { await turon.keys.remove(r.dataset.rm); renderKeys(body); }
  };
}

boot().catch(e => { view.innerHTML = `<div class="page"><h1>Xato</h1><p>${esc(errorText(e))}</p></div>`; });
