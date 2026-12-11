// AI Animatsiya — "Uslub yaratish" oynasi: hamma sozlama + jonli ko'rinish + so'z bilan tasvirlash (internetsiz yoki AI bilan).
import { esc, icon, toast, errorText, modal, copyText } from "../ui.js";
import { looseJSON } from "../extai.js";
import { textModel } from "../data.js";
import { renderAnim, dropAnim } from "./runner.js";
import { OPTIONS, normalize, saveUserStyle, deleteUserStyle, guessFromText, stylePrompt } from "./styles.js";

const DEMO = `function scene(ctx, K) {
  K.bg(); const L = K.L, W = K.W, U = K.U;
  ctx.save(); K.camera("style", { seed: 3 });
  K.shape("blob", W * .2, L.stageY - 300 * U, 150, { start: .3, color: K.C.accent, alpha: .85 });
  K.shape("star", W * .8, L.stageY - 240 * U, 110, { start: .7, color: K.C.gold, spin: .7 });
  K.shape("ring", W * .78, L.stageY + 330 * U, 120, { start: 1, color: K.style.colors.accent2 });
  K.hero(W / 2, L.stageY + 60 * U, 500, { mood: [[0, "neutral"], [1.3, "happy"], [2.6, "shock"]], start: .1, talk: K.t > .4 && K.t < 1.2 });
  K.fx("dust", {}); if (K.t > 2.6) K.fx("sparks", { x: W / 2, y: L.stageY + 60 * U, start: 2.6 });
  ctx.restore();
  K.say("Sizning uslubingiz", W / 2, L.titleY, { hi: ["uslubingiz"], start: .2 });
}`;
const opt = (list, v) => list.map(o => { const [val, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}"${val === v ? " selected" : ""}>${esc(l)}</option>`; }).join("");
const sel = (k, v, lab) => `<label class="st-f"><span>${lab}</span><select class="input" data-sk="${k}">${opt(OPTIONS[k], v)}</select></label>`;
const rng = (k, v, lab) => `<label class="st-f"><span>${lab}</span><input type="range" min="0" max="1" step=".05" data-sk="${k}" value="${v}"></label>`;
const clr = (k, v, lab) => `<label class="st-c" title="${lab}"><input type="color" data-sc="${k}" value="${v || "#000000"}"><span>${lab}</span></label>`;

// spec — tahrirlanadigan uslub (null — yangi). Qaytaradi: saqlangan uslub yoki null
export async function openStyleEditor({ spec, ratio, S }) {
  let cur = normalize(spec ? { ...spec, id: spec.id?.startsWith("u:") ? spec.id : undefined, name: spec.id?.startsWith("u:") ? spec.name : (spec.name ? spec.name + " (mening)" : "Mening uslubim") } : {});
  const isUser = !!spec?.id?.startsWith("u:"); let result = null, raf = 0, alive = true;
  const vert = ratio === "9:16", cw = vert ? 270 : 480, ch = vert ? 480 : 270;
  const body = () => `<div class="st-ed"><div class="st-form">
      <label class="st-f wide"><span>Uslub nomi</span><input class="input" data-sk="name" value="${esc(cur.name)}" maxlength="40"></label>
      <div class="st-f wide"><span>So'z bilan tasvirlang (ixtiyoriy)</span><textarea class="input" rows="2" data-sk="description" placeholder="Masalan: qorong'i fon, oltin rangli yozuvlar, sekin va sokin harakat, qo'lyozma shrift, rangli jonzot qahramon">${esc(cur.description)}</textarea>
        <div class="row" style="gap:6px;margin-top:4px"><button class="btn xs" data-sa="guess">${icon("sparkle")} So'zdan uslub (internetsiz)</button><button class="btn xs ghost" data-sa="ai">${icon("ext")} AI bilan</button></div>
        <div id="stExt" style="margin-top:6px;display:none"><p class="faint" style="margin:0 0 4px">Ko'rsatma nusxalandi. ChatGPT, Gemini yoki Claude'ga qo'yib yuboring, javobni shu yerga qo'ying:</p><textarea class="input code" rows="3" id="stExtTxt" placeholder="AI javobi (JSON)"></textarea><button class="btn xs gold" data-sa="extok" style="margin-top:4px">Qo'llash</button></div></div>
      <div class="st-colors">${clr("bg0", cur.colors.bg[0], "Fon 1")}${clr("bg1", cur.colors.bg[1], "Fon 2")}${clr("bg2", cur.colors.bg[2], "Fon 3")}${clr("accent", cur.colors.accent, "Asosiy")}${clr("hi", cur.colors.hi, "Ajratish")}${clr("text", cur.colors.text, "Yozuv")}${clr("char", cur.colors.char, "Qahramon")}${clr("line", cur.colors.line, "Chiziq")}${clr("accent2", cur.colors.accent2, "Qo'shimcha")}</div>
      <div class="st-grid">${sel("bg", cur.bg, "Fon turi")}${sel("character", cur.character, "Qahramon")}${sel("font", cur.font, "Shrift")}${sel("textCase", cur.textCase, "Harflar")}${sel("textFx", cur.textFx, "Yozuv effekti")}${sel("textAnim", cur.textAnim, "Yozuv animatsiyasi")}
        ${sel("motion", cur.motion, "Harakat xarakteri")}${sel("camera", cur.camera, "Kamera")}${sel("trans", cur.trans, "Sahnalararo o'tish")}
        ${rng("energy", cur.energy, "Jonlilik")}${rng("texture", cur.texture, "Plyonka doni")}${rng("vignette", cur.vignette, "Qorong'i chet")}${rng("lines", cur.lines, "Kontur qalinligi")}
        <label class="st-f"><span>Soyalanish</span><select class="input" data-sk="shading">${opt([["soft", "Yumshoq"], ["flat", "Yassi"]], cur.shading)}</select></label></div>
    </div><div class="st-prev"><canvas id="stCv" width="${cw}" height="${ch}"></canvas><div class="faint" style="font-size:12px;margin-top:4px">Jonli ko'rinish — o'zgarishlar darhol ko'rinadi</div><div class="err-msg" id="stErr"></div></div></div>
    <style>.st-ed{display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap}.st-form{flex:1 1 380px;min-width:280px;display:flex;flex-direction:column;gap:8px;max-height:64vh;overflow:auto;padding-right:4px}
    .st-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.st-f{display:flex;flex-direction:column;gap:3px;font-size:12px}.st-f span{opacity:.75}.st-f.wide{width:100%}
    .st-colors{display:flex;flex-wrap:wrap;gap:6px}.st-c{display:flex;flex-direction:column;align-items:center;font-size:11px;gap:2px;width:58px}.st-c input{width:44px;height:30px;border:0;padding:0;background:none;cursor:pointer}
    .st-prev{flex:0 0 auto;position:sticky;top:0}.st-prev canvas{border-radius:10px;display:block;background:#000;max-width:100%}</style>`;
  const read = card => {
    const g = k => card.querySelector(`[data-sk="${k}"]`)?.value, c = k => card.querySelector(`[data-sc="${k}"]`)?.value;
    return normalize({ ...cur, name: g("name"), description: g("description"), bg: g("bg"), character: g("character"), font: g("font"), textCase: g("textCase"), textFx: g("textFx"), textAnim: g("textAnim"),
      motion: g("motion"), camera: g("camera"), trans: g("trans"), energy: g("energy"), texture: g("texture"), vignette: g("vignette"), lines: g("lines"), shading: g("shading"),
      colors: { ...cur.colors, bg: [c("bg0"), c("bg1"), c("bg2")], accent: c("accent"), hi: c("hi"), text: c("text"), char: c("char"), line: c("line"), accent2: c("accent2") } });
  };
  const loop = card => { const cv = card.querySelector("#stCv"), t0 = performance.now(); let busy = false;
    const step = async () => { if (!alive || !cv.isConnected) return; if (!busy) { busy = true; const t = ((performance.now() - t0) / 1000) % 4;
        try { const b = await renderAnim("stylepv", DEMO, t, 4, cv.width, cv.height, cur); cv.getContext("2d").drawImage(b, 0, 0); b.close(); card.querySelector("#stErr").textContent = ""; } catch (er) { card.querySelector("#stErr").textContent = errorText(er); }
        busy = false; } raf = requestAnimationFrame(step); };
    step(); };
  const refill = (card, s) => { cur = normalize({ ...s, id: cur.id, name: s.name && s.name !== "Mening uslubim" ? s.name : card.querySelector('[data-sk="name"]').value }); const f = card.querySelector(".st-form"); const tmp = document.createElement("div"); tmp.innerHTML = body(); f.replaceWith(tmp.querySelector(".st-form")); bind(card); };
  const bind = card => {
    card.querySelectorAll("[data-sk],[data-sc]").forEach(el => { el.oninput = () => { cur = read(card); }; });
    card.querySelectorAll("[data-sa]").forEach(b => b.onclick = async () => {
      const a = b.dataset.sa, desc = card.querySelector('[data-sk="description"]').value.trim();
      if (a === "guess") { if (!desc) return toast("Avval uslubni so'z bilan yozing", true); refill(card, guessFromText(desc, read(card))); toast("Uslub tavsifdan to'ldirildi — jonli ko'rinishga qarang"); }
      if (a === "ai") { if (!desc) return toast("Avval uslubni so'z bilan yozing", true); const prompt = stylePrompt(desc, read(card));
        b.disabled = true; b.innerHTML = `<span class="spin"></span> AI o'ylayapti…`;
        try { const txt = await turon.ai.text({ ...textModel(S()), json: true, temperature: .6, prompt }); refill(card, normalize({ ...looseJSON(txt), id: cur.id })); toast("AI uslubni tayyorladi"); }
        catch (er) { copyText(prompt); card.querySelector("#stExt").style.display = ""; toast("Dastur ichidagi AI ishlamadi (" + errorText(er) + "). Ko'rsatma nusxalandi — tashqi AI'ga qo'ying.", true); }
        finally { if (b.isConnected) { b.disabled = false; b.innerHTML = `${icon("ext")} AI bilan`; } } }
      if (a === "extok") { try { refill(card, normalize({ ...looseJSON(card.querySelector("#stExtTxt").value), id: cur.id })); toast("Uslub qo'llandi"); } catch { toast("Javobda uslub JSON topilmadi", true); } }
    });
  };
  const buttons = [{ v: "cancel", l: "Bekor qilish", cls: "ghost" }, ...(isUser ? [{ v: "del", l: "O'chirish", cls: "ghost" }] : []), { v: "ok", l: "Saqlash va qo'llash", cls: "gold" }];
  const v = await modal(`<h3>${isUser ? "Uslubni tahrirlash" : "Yangi uslub"}</h3>${body()}`, buttons, { mount: card => { card.style.width = card.style.maxWidth = "min(1120px, 96vw)"; bind(card); loop(card); }, validate: (vv, card) => { if (vv === "ok") cur = read(card); return true; } });
  alive = false; cancelAnimationFrame(raf); dropAnim("stylepv");
  const mc = document.getElementById("modalCard"); if (mc) mc.style.width = mc.style.maxWidth = "";   // oyna keyingi dialoglar uchun oddiy o'lchamga qaytadi
  if (v === "del" && isUser) { deleteUserStyle(cur.id); return { deleted: cur.id }; }
  if (v !== "ok") return null;
  result = saveUserStyle(cur); return result;
}
