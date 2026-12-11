// Telefon uchun asosiy sahifalar — docs/telefon-dizayn bo'yicha noldan (Bosh sahifa, Yaratish, Loyihalar, Sozlamalar).
// Kompyuterda ishlatilmaydi: app.js navigate() faqat html.mobile bo'lsa shu sahifalarni chaqiradi.
// Qoidalar: chet 20 dp, bosish maydoni 48 dp, sahifa nomi 24/600, har ekranda bitta oltin tugma.
import { $, $$, esc, icon, toast, errorText, confirmBox, ago } from "./ui.js";
import { TEMPLATES, TOPICS, cover, topicOf, UI_LANGS } from "./data.js";
import { t } from "./i18n.js";

export const isPhone = () => document.documentElement.classList.contains("mobile");

const STEP = { audio: "Audio", setup: "Sozlash", questions: "Savollar", voice: "Ovoz", studio: "Montaj", topic: "Mavzu", script: "Ssenariy", frames: "Kadrlar", montage: "Montaj", seo: "Tayyor", list: "Ro'yxat", images: "Rasmlar", render: "Montaj" };
const top = (title, right = "") => `<header class="mp-top"><h1>${esc(title)}</h1><div class="mp-top-r">${right}</div></header>`;
const bar = (title, back) => `<header class="mp-bar"><button class="mp-ib" data-go="${back}" aria-label="Orqaga">${icon("chevL")}</button><h2>${esc(title)}</h2></header>`;

export function mobilePages(ctx) {
  const { app, view, navigate, startTopic, openProject, featureOn, renderTab } = ctx;

  /* ---------- 01 Bosh sahifa: slayd · shablonlar (oxirgi loyihalar yo'q) ---------- */
  function home() {
    const slides = Object.entries(TOPICS).filter(([tpl]) => TEMPLATES.some(x => x.id === tpl) && featureOn(tpl)).flatMap(([tpl, list]) => list.map(x => ({ tpl, ...x })));
    const tpls = TEMPLATES.filter(x => featureOn(x.id));
    view.innerHTML = `<div class="mp">${top(t("Bosh sahifa"))}<div class="mp-body">
      ${slides.length ? `<section class="mp-hero" id="mpHero">
        ${slides.map((s, i) => `<div class="mp-sl${i ? "" : " on"}"><img src="${cover("m-" + s.hero)}" data-fb="${cover(s.hero)}" alt=""></div>`).join("")}
        <div class="mp-hero-txt"><span class="mp-chip" id="mpHT"></span><b id="mpHN"></b><button class="mp-gold sm" id="mpGo">${t("Qo'llash")}</button></div>
        <span class="mp-count" id="mpHC"></span></section>` : ""}
      <h2 class="mp-sec">${t("Shablonlar")}</h2>
      <div class="mp-tpls">${tpls.map(x => `<button class="mp-tpl" data-tpl="${x.id}" style="background-image:url('${cover(x.cover)}')"><span><b>${esc(x.name)}</b><small>${x.id === "aistudio" ? "Mavzu · daqiqa · uslub" : TOPICS[x.id].length + " " + t("yo'nalish")}</small></span></button>`).join("")}</div>
    </div></div>`;
    $$("[data-tpl]").forEach(b => { b.onclick = () => b.dataset.tpl === "aistudio" ? startTopic("aistudio", "explain") : navigate("topics", b.dataset.tpl); });
    if (!slides.length) return;
    let idx = 0;
    const show = i => {
      if (!$("#mpHN")) { clearInterval(tm); return; }
      idx = (i + slides.length) % slides.length;
      $$("#mpHero .mp-sl").forEach((im, k) => im.classList.toggle("on", k === idx));
      $("#mpHT").textContent = TEMPLATES.find(x => x.id === slides[idx].tpl)?.name || "";
      $("#mpHN").textContent = slides[idx].name;
      $("#mpHC").textContent = `${idx + 1} / ${slides.length}`;
    };
    // telefon uchun alohida rasm (m-hero-*) bo'lmasa — eski keng rasm, u sekin suriladi
    $$("#mpHero img").forEach(im => {
      const fit = () => im.classList.toggle("wide", im.naturalWidth / (im.naturalHeight || 1) > 2.2);
      im.onerror = () => { im.onerror = null; im.src = im.dataset.fb; };
      im.complete && im.naturalWidth ? fit() : im.addEventListener("load", fit);
    });
    show(0);
    const tm = setInterval(() => { if (!document.hidden) show(idx + 1); }, 6000);
    app.cleanup = () => clearInterval(tm);
    $("#mpGo").onclick = () => startTopic(slides[idx].tpl, slides[idx].id);
    // barmoq bilan surish — oldingi/keyingi slayd
    let x0 = null; const h = $("#mpHero");
    h.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
    h.addEventListener("touchend", e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(idx + (dx < 0 ? 1 : -1)); x0 = null; });
  }

  /* ---------- 02 Yaratish: faqat ikki yo'l + mening shablonlarim ---------- */
  function create() {
    const mine = app.settings.myTemplates || [];
    view.innerHTML = `<div class="mp">${top(t("Yaratish"))}<div class="mp-body">
      ${featureOn("ready") ? `<button class="mp-opt main" id="cReady"><span class="mp-opt-ic">${icon("mic")}</span><b>Tayyor loyiha</b><small>Ovozingizni yuklang — dastur tinglaydi, rasmlarni yaratadi va montajni o'zi yig'adi.</small><span class="mp-steps"><i>Audio</i><i>Rasmlar</i><i>Montaj</i></span></button>` : ""}
      ${featureOn("custom") ? `<button class="mp-opt" id="cTpl"><span class="mp-opt-ic">${icon("plus")}</span><b>Shablon yaratish</b><small>O'z uslubingiz, qoidalaringiz va qahramonlaringiz bilan qayta-qayta ishlatiladigan shablon.</small><span class="mp-steps"><i>Uslub</i><i>Qahramon</i><i>Muqova</i></span></button>` : ""}
      ${mine.length ? `<h2 class="mp-label">MENING SHABLONLARIM</h2><div class="mp-mine">${mine.map(c => `<button class="mp-mine-it" data-mytpl="${esc(c.id)}" style="background-image:url('${esc(c.cover || cover("template-stickman"))}')"><span>${esc(c.name || "Nomsiz")}</span></button>`).join("")}<button class="mp-mine-add" id="cTpl2" aria-label="Yangi shablon">${icon("plus")}</button></div>` : ""}
    </div></div>`;
    $("#cTpl")?.addEventListener("click", () => navigate("tplEdit"));
    $("#cTpl2")?.addEventListener("click", () => navigate("tplEdit"));
    $("#cReady")?.addEventListener("click", ctx.newReady);
    $$("[data-mytpl]").forEach(b => { b.onclick = () => ctx.newCustom(mine.find(x => x.id === b.dataset.mytpl)); });
  }

  /* ---------- 07 Loyihalar: filtr chiplari · 2 ustunli to'r ---------- */
  async function projects() {
    let list = [], filter = "all";
    view.innerHTML = `<div class="mp">${top(t("Loyihalar"))}<div class="mp-chips" id="mpF"><button data-f="all" class="on">Hammasi</button><button data-f="work">Jarayonda</button><button data-f="done">Tayyor</button></div><div class="mp-body" id="mpP"></div></div>`;
    try { list = await turon.projects.list(); } catch (e) { toast(errorText(e), true); }
    const paint = () => {
      const box = $("#mpP"); if (!box) return;
      const L = list.filter(p => filter === "all" || (filter === "done") === (p.step === "seo"));
      if (!list.length) { box.innerHTML = `<div class="mp-empty"><span class="mp-empty-ic">${icon("folder")}</span><b>Hali loyiha yo'q</b><p>Ovozingizni yuklang — birinchi videongiz bir necha daqiqada tayyor.</p><button class="mp-gold" data-go="create">Loyiha yaratish</button></div>`; return; }
      box.innerHTML = L.length ? `<div class="mp-grid">${L.map(p => {
        const x = topicOf(p.template, p.topic);
        if (p.broken) return `<div class="mp-card broken"><span class="mp-thumb">${icon("x")}</span><b>${esc(p.name)}</b><small class="bad">Fayl buzilgan</small>${p.restorable ? `<button class="mp-link" data-restore="${p.id}">Tiklash</button>` : ""}<button class="mp-more" data-del="${p.id}" aria-label="O'chirish">${icon("trash")}</button></div>`;
        return `<div class="mp-card"><button class="mp-thumb" data-open="${p.id}" style="background-image:url('${p.cover || cover(x?.cover || "template-quiz")}')" aria-label="${esc(p.name)}"></button><b>${esc(p.name)}</b><small>${STEP[p.step] || ""} · ${ago(p.updated)}</small><button class="mp-more" data-del="${p.id}" aria-label="O'chirish">${icon("trash")}</button></div>`;
      }).join("")}</div>` : `<p class="mp-note">Bu bo'limda loyiha yo'q.</p>`;
    };
    paint();
    $("#mpF").onclick = e => { const b = e.target.closest("[data-f]"); if (!b) return; filter = b.dataset.f; $$("#mpF button").forEach(x => x.classList.toggle("on", x === b)); paint(); };
    $("#mpP").onclick = async e => {
      const o = e.target.closest("[data-open]"); if (o) return openProject(o.dataset.open);
      const rs = e.target.closest("[data-restore]"); if (rs) { try { await turon.projects.restore(rs.dataset.restore); toast("Loyiha tiklandi"); navigate("projects"); } catch (er) { toast(errorText(er), true); } return; }
      const d = e.target.closest("[data-del]");
      if (d && await confirmBox("Loyihani o'chirish", "Loyiha va uning barcha fayllari o'chiriladi. Buni qaytarib bo'lmaydi.", t("O'chirish"), true)) { await turon.projects.remove(d.dataset.del); navigate("projects"); }
    };
  }

  /* ---------- 08 Sozlamalar: guruhlangan oddiy ro'yxat → bosilgan bo'lim alohida sahifada ---------- */
  const WHO = [["gemini", "Google Gemini", "Bepul kalit bilan ishlaydi — tavsiya"], ["openai", "ChatGPT (OpenAI)", "Pullik kalit kerak"], ["anthropic", "Claude", "Pullik kalit kerak"]];
  const NAMES = { account: "Kalit va qurilma", keys: "API kalitlar", who: "Matnni qaysi AI yozadi", lang: "Til", look: "Ko'rinish", about: "Yangilanish", models: "Modellar (mutaxassislar uchun)" };
  async function settings(sub) {
    if (sub) {
      view.innerHTML = `<div class="mp">${bar(NAMES[sub] || "Sozlamalar", "settings")}<div class="mp-body mp-sub" id="mpSet"></div></div>`;
      const body = $("#mpSet");
      if (sub === "who") {
        const cur = app.settings.models?.textProvider || "gemini";
        body.innerHTML = `<p class="mp-note">Savollar, ssenariy va SEO matnlarini shu AI yozadi. Kaliti «API kalitlar»da bo'lishi kerak.</p><div class="mp-list">${WHO.map(([v, n, d]) => `<button class="mp-row" data-who="${v}"><span><b>${n}</b><small>${d}</small></span>${v === cur ? `<span class="mp-ok">${icon("check")}</span>` : ""}</button>`).join("")}</div>`;
        body.onclick = async e => { const b = e.target.closest("[data-who]"); if (!b) return; app.settings = await turon.settings.set({ models: { ...(app.settings.models || {}), textProvider: b.dataset.who } }); toast(t("Saqlandi")); settings("who"); };
        return;
      }
      if (sub === "lang") {
        const cur = app.settings.uiLang || "uz";
        body.innerHTML = `<div class="mp-list">${UI_LANGS.map(([c, l]) => `<button class="mp-row" data-ul="${c}"><span><b>${esc(l)}</b></span>${c === cur ? `<span class="mp-ok">${icon("check")}</span>` : ""}</button>`).join("")}</div>`;
        body.onclick = async e => { const b = e.target.closest("[data-ul]"); if (!b) return; app.settings = await turon.settings.set({ uiLang: b.dataset.ul }); ctx.setUiLang(b.dataset.ul); settings("lang"); };
        return;
      }
      if (sub === "look") {
        const cur = document.body.dataset.mode || "dark";
        body.innerHTML = `<div class="mp-list">${[["dark", "Tungi"], ["light", "Kunduzgi"]].map(([v, l]) => `<button class="mp-row" data-mode="${v}"><span><b>${l}</b></span>${v === cur ? `<span class="mp-ok">${icon("check")}</span>` : ""}</button>`).join("")}</div>`;
        body.onclick = async e => { const b = e.target.closest("[data-mode]"); if (!b) return; document.body.dataset.mode = b.dataset.mode; app.settings = await turon.settings.set({ mode: b.dataset.mode }); settings("look"); };
        return;
      }
      renderTab(sub, body);   // account, keys, about, models — mavjud bo'limlar (ishlashi o'zgarmagan)
      return;
    }
    let keys = []; try { keys = await turon.keys.list(); } catch {}
    const ver = await turon.version().catch(() => "");
    const who = WHO.find(x => x[0] === (app.settings.models?.textProvider || "gemini"))?.[1] || "Gemini";
    const lang = (UI_LANGS.find(x => x[0] === (app.settings.uiLang || "uz")) || [, "O'zbekcha"])[1];
    const row = (id, ic, a, b) => `<button class="mp-row" data-sub="${id}"><span class="mp-row-ic">${icon(ic)}</span><span><b>${a}</b></span><small>${esc(b)}</small>${icon("chevR")}</button>`;
    view.innerHTML = `<div class="mp">${top(t("Sozlamalar"))}<div class="mp-body">
      <h2 class="mp-label">HISOB</h2><div class="mp-list">${row("account", "key", "Kalit va qurilma", "Faol")}</div>
      <h2 class="mp-label">AI</h2><div class="mp-list">${row("keys", "key", "API kalitlar", keys.length ? keys.length + " ta" : "Qo'shilmagan")}${row("who", "sparkle", "Matnni qaysi AI yozadi", who)}</div>
      <h2 class="mp-label">ILOVA</h2><div class="mp-list">${row("lang", "globe", "Til", lang)}${row("look", "image", "Ko'rinish", (document.body.dataset.mode || "dark") === "light" ? "Kunduzgi" : "Tungi")}${row("about", "refresh", "Yangilanish", ver ? "v" + ver : "")}</div>
      <button class="mp-link" data-sub="models">Modellar (mutaxassislar uchun)</button>
    </div></div>`;
    view.querySelector(".mp-body").onclick = e => { const b = e.target.closest("[data-sub]"); if (b) navigate("settings", b.dataset.sub); };
  }

  return { home, create, projects, settings };
}

/* ---------- Telefon: tizimning eski <select> oynasi o'rniga dizayndagi pastki varaq ---------- */
// Butun ilovadagi barcha <select> (Video tili, ovoz, uslub…) shu varaq orqali tanlanadi.
function openSelectSheet(sel) {
  const opts = [...sel.options].filter(o => !o.hidden);
  const label = sel.closest(".field")?.querySelector("label")?.textContent?.trim() || sel.getAttribute("aria-label") || t("Tanlang");
  const box = document.createElement("div"); box.className = "mp-sheet-bg";
  box.innerHTML = `<div class="mp-sheet" role="dialog" aria-modal="true"><i class="mp-grab"></i><h3>${esc(label)}</h3>
    ${opts.length > 8 ? `<input class="mp-sheet-q" type="search" placeholder="${esc(t("Qidirish"))}">` : ""}
    <div class="mp-sheet-list">${opts.map(o => `<button data-i="${o.index}" class="${o.selected ? "on" : ""}" ${o.disabled ? "disabled" : ""}><span>${esc(o.textContent)}</span>${o.selected ? icon("check") : ""}</button>`).join("")}</div></div>`;
  document.body.appendChild(box);
  requestAnimationFrame(() => box.classList.add("in"));
  const close = () => { box.classList.remove("in"); setTimeout(() => box.remove(), 180); };
  box.onclick = e => {
    const b = e.target.closest("[data-i]");
    if (b) { if (sel.selectedIndex !== +b.dataset.i) { sel.selectedIndex = +b.dataset.i; sel.dispatchEvent(new Event("input", { bubbles: true })); sel.dispatchEvent(new Event("change", { bubbles: true })); } close(); }
    else if (e.target === box) close();
  };
  const q = box.querySelector(".mp-sheet-q");
  if (q) q.oninput = () => { const v = q.value.toLowerCase(); box.querySelectorAll("[data-i]").forEach(b => { b.style.display = b.textContent.toLowerCase().includes(v) ? "" : "none"; }); };
  box.querySelector(".on")?.scrollIntoView({ block: "center" });
}
if (typeof document !== "undefined") {
  const grab = e => {
    const sel = e.target.closest?.("select"); if (!sel || !isPhone() || sel.disabled || sel.multiple) return;
    if (document.querySelector(".mp-sheet-bg")) { e.preventDefault(); return; }
    e.preventDefault(); e.stopPropagation(); sel.blur();
    if (e.type !== "keydown" || e.key === "Enter" || e.key === " ") openSelectSheet(sel);
  };
  document.addEventListener("mousedown", grab, true);
  document.addEventListener("click", e => { if (e.target.closest?.("select") && isPhone()) grab(e); }, true);
  document.addEventListener("keydown", e => { if (e.target.closest?.("select")) grab(e); }, true);
  let ty = null;
  document.addEventListener("touchstart", e => { ty = e.touches[0] ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { capture: true, passive: true });
  document.addEventListener("touchend", e => {
    if (!e.target.closest?.("select") || !isPhone()) return;
    const p = e.changedTouches[0], moved = ty && p && Math.hypot(p.clientX - ty[0], p.clientY - ty[1]) > 10;
    if (moved) { e.preventDefault(); return; }   // aylantirish — ochilmaydi
    grab(e);
  }, { capture: true, passive: false });
  document.addEventListener("pointerdown", e => { if (e.target.closest?.("select") && isPhone()) e.preventDefault(); }, true);
}

/* ---------- Telefon: «orqaga» (Android tugmasi va sarlavhadagi ‹) — ilovadan chiqib ketmaydi ---------- */
// Tartib: ochiq modal/varaq/panel → oldingi qadam (Montaj → Kadrlar → …) → loyihalar ro'yxati → bosh sahifa → (2 marta bosilsa) chiqish.
const prevStep = () => {
  const on = document.querySelector("#qSteps .step.on, #sSteps .step.on, #mSteps .step.on, #cSteps .step.on, .qtop .steps .step.on");
  let p = on?.previousElementSibling;
  while (p && (!p.matches(".step") || p.disabled)) p = p.previousElementSibling;
  return p;
};
let lastBack = 0;
window.turonPhoneBack = () => {
  const sh = document.querySelector(".mp-sheet-bg"); if (sh) { sh.click(); return true; }
  const scrim = document.querySelector("#scrim:not([hidden])"); if (scrim) { scrim.click(); return true; }
  if (typeof window.turonCloseSheet === "function" && window.turonCloseSheet()) return true;
  const mc = document.querySelector("#modal:not([hidden]) #fDlgClose, #modal:not([hidden]) #fDlgCloseBtn, #modal:not([hidden]) #igClose, #modal:not([hidden]) [data-mv='cancel']");
  if (mc) { mc.click(); return true; }
  const x = document.querySelector(".wp-close, .imggen-close, [data-close-panel]"); if (x && x.offsetParent) { x.click(); return true; }
  const p = prevStep(); if (p) { p.click(); return true; }
  const qb = document.querySelector("#qBack, #sBack, #mBack, #cBack"); if (qb) { qb.click(); return true; }
  const bar = document.querySelector(".mp-bar [data-go]"); if (bar) { bar.click(); return true; }
  const home = document.querySelector('.side button[data-go="home"]');
  if (home && !home.classList.contains("on")) { home.click(); return true; }
  if (Date.now() - lastBack < 2000) return false;   // ikkinchi marta — chiqish
  lastBack = Date.now(); toast(t("Chiqish uchun yana bir marta bosing")); return true;
};
// sarlavhadagi ‹ tugmasi ham avval ochiq panelni yopadi, keyin oldingi qadamga qaytaradi
if (typeof document !== "undefined") document.addEventListener("click", e => {
  if (!isPhone() || !e.target.closest?.("#qBack, #sBack, #mBack, #cBack")) return;
  if (typeof window.turonCloseSheet === "function" && window.turonCloseSheet()) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  const p = prevStep(); if (p) { e.preventDefault(); e.stopImmediatePropagation(); p.click(); }
}, true);
