// AI Animatsiya — "Animatsiya" qadami: har bir gap uchun sahna kodi (tashqi bepul AI yoki dastur ichida API bilan),
// qafasda tekshirish, kichik ko'rinish, kodni qo'lda tahrirlash. Kod faqat qafasda ishlaydi (anim/sandbox-worker.js).
import { $, esc, icon, toast, errorText, modal, paintIcons, copyText } from "../ui.js";
import { externalAI, looseJSON, fixStrings, matchBrace } from "../extai.js";
import { langName, textModel } from "../data.js";
import { openImageStudio } from "../imggen.js";
import { storyPlan } from "../story/engine.js";
import { renderAnim, testAnim, dropAnim, ANIM_STYLES } from "./runner.js";
import { styleOf, styleName as styleNameOf, setProjectStyle, describe, findStyle, styleSelectOptions } from "./styles.js";
import { openStyleEditor } from "./styleui.js";
import { planCode, TPL_CYCLE, TPL_CYCLE_MIN } from "./autoplan.js";
import { applyHtmlVideo, applyStudioPlan, editedStudioShot, mountStudioEditor, mountStudioImport, openHtmlImportModal, openStudioPlan, studioEditorHTML, studioImportHTML, updateStudioFields } from "./studio-ui.js";
import { studioCode } from "./studio-plan.js";

const CHUNK = 6;
// AI javobidagi qisqa ovoz nomlari → dastur ovoz fayllari
export const ANIM_SFX = { whoosh: "whoosh_med_04", swoosh: "whoosh_fast_03", pop: "pop_bright", bubble: "pop_bubble", impact: "impact_hit", boom: "impact_boom", thud: "stamp_thud", ding: "ding_bell", chime: "ding_soft", click: "click_ui", tick: "click_tick", type: "click_type", riser: "riser_reveal", glitch: "glitch_digital", camera: "camera_shutter", flash: "camera_flash", zip: "zip_up_015", paper: "paper_slide", scribble: "scribble_marker", air: "whoosh_air_05", heavy: "whoosh_heavy_07", long: "whoosh_long_09" };
const sfxOf = arr => (Array.isArray(arr) ? arr : []).map(x => ({ t: Math.max(0, +x.t || +x.time || 0), id: ANIM_SFX[String(x.id || x.name || x.sound || "").toLowerCase()] || "" })).filter(x => x.id).slice(0, 6);
const KIT_DOC = `KIT "K" (all sizes are in a 1080p reference and auto-scaled; positions are pixels of the real canvas K.W × K.H):
- Time: K.t (seconds since shot start), K.d (shot duration), K.p (=t/d, 0..1), K.seg(a,b) → 0..1 progress between seconds a and b, K.wave(freq, amp).
- Math: K.ease(x), K.easeOut(x), K.easeIn(x), K.back(x) (overshoot pop), K.lerp(a,b,p), K.clamp(x,a,b), K.rand(n) → deterministic 0..1 (NEVER use Math.random or Date).
- Palette: K.pal.sky[3], K.pal.ground, K.pal.rim (rim light), K.pal.accent, K.pal.ink (figure color), K.pal.text, K.pal.glow.
- Backgrounds: K.sky() (already painted before your code), K.ground(y), K.hills(y, depth0to1), K.city(y, depth0to1), K.tree(x, groundY, h), K.sun(x,y,r), K.stars(n), K.particles(n, color), K.glow(x,y,r,color,alpha), K.vignette(alpha).
- Characters: K.stick(x, groundY, height, pose, {dir:1|-1, mood:"happy"|"sad"|"neutral", phase}) — black stick figure with rim light; pose = "stand"|"walk"|"run"|"point"|"think"|"cheer"|"sit"|"shock"|"fall" or {arms:[l,r], legs:[l,r], lean} (radians). K.face(x, y, radius, mood) — giant close-up face, mood "happy"|"sad"|"shock"|"angry"|"think".
- Graphics: K.text(str, x, y, size, {color, align, weight, stroke, glow:false, alpha}), K.title(str, {y, size, start}), K.counter(from, to, x, y, size, {prefix, suffix, decimals, start, end}), K.bars(values, x, y, w, h, {labels, hi, p}), K.arrow(x1,y1,x2,y2,progress,color), K.box(x,y,w,h,{fill,line,r}).
- Ready objects (USE THEM, they look much better than boxes): K.prop(name, x, groundY, size, {color, start, rot, flip, alpha}) — names: house, building, car, coin, money, book, phone, globe, rocket, heart, bulb, clock, cloud, plane, tree, mountain, flag, check, cross. "start" = second when it pops in.
- More graphics: K.bubble(text, tailX, tailY, {start, size}) speech bubble; K.line(values, x, y, w, h, {p, color}) growing line chart; K.pie(values, x, y, r, {p, colors}).
- Camera/effects: K.zoom(z, cx, cy) (call inside ctx.save()/restore()), K.shake(amount), K.freeze() (desaturate = "time stopped").
- ctx is a normal CanvasRenderingContext2D: you may also draw your own shapes (paths, gradients, arcs).`;

// Tashqi AI javobidan sahnalarni olish. Avval to'liq JSON sifatida o'qiladi; bo'lmasa (javob uzilib qolgan, kod
// satri ichida xom qator ko'chishi, JSON o'rniga kod bloklari) — har bir «function scene(ctx, K) {…}» alohida topiladi.
export function parseShots(txt, count) {
  const norm = x => ({ shot: +x.shot || +x.n || +x.id || +x.scene, code: String(x.code || x.js || x.function || ""), sfx: x.sfx || x.sounds ? sfxOf(x.sfx || x.sounds) : null });
  const good = l => l.filter(x => x.shot && /function\s+scene\s*\(/.test(x.code));
  let list = [];
  try { const j = looseJSON(txt); const arr = Array.isArray(j) ? j : j.shots || j.scenes || [j]; list = good(arr.map(norm)); } catch {}
  if (list.length >= count) return list;
  const s = String(txt || "").replace(/\r/g, ""), found = new Map(list.map(x => [x.shot, x]));
  const re = /function\s+scene\s*\(\s*ctx\s*,\s*K\s*\)\s*\{/g; let m, seq = 0;
  while ((m = re.exec(s))) {
    const before = s.slice(Math.max(0, m.index - 260), m.index);
    const inJson = /"(?:code|js)"\s*:\s*"\s*$/.test(before);
    let code;
    if (inJson) {   // JSON satri ichida: yopuvchi qo'shtirnoqqacha o'qib, qochirishlarni ochamiz
      let i = m.index, esc = false; for (; i < s.length; i++) { if (esc) { esc = false; continue; } if (s[i] === "\\") esc = true; else if (s[i] === '"') break; }
      if (i >= s.length) break;                     // javob shu sahnada uzilgan
      try { code = JSON.parse(fixStrings('"' + s.slice(m.index, i) + '"')); } catch { re.lastIndex = i; continue; }
      re.lastIndex = i;
    } else {
      const end = matchBrace(s, m.index + m[0].length - 1); if (end < 0) break;
      code = s.slice(m.index, end + 1); re.lastIndex = end + 1;
    }
    const num = [...before.matchAll(/(?:"shot"\s*:\s*|shot\s*#?\s*|sahna\s*|scene\s*#?\s*|^\s*)(\d{1,3})\b/gim)].pop();
    const shot = num ? +num[1] : seq + 1; seq = shot;
    const after = s.slice(re.lastIndex, re.lastIndex + 400), sm = /"?(?:sfx|sounds)"?\s*:\s*(\[[^\]]*\])/.exec(after);
    let sfx = null; if (sm) { try { sfx = sfxOf(JSON.parse(fixStrings(sm[1]).replace(/,\s*]/g, "]"))); } catch {} }
    if (!found.has(shot) && shot >= 1 && shot <= count) found.set(shot, { shot, code, sfx });
  }
  return [...found.values()].sort((a, b) => a.shot - b.shot);
}

const MOTION_DOC = `MOTION & STYLE LAYER (use it — this is what makes shots rich and alive; mix freely, never repeat the same layout twice in a row):
- K.style — the active style (K.style.colors, K.style.character, K.style.font …). K.bg() draws the style background (call first).
- K.hero(x, y, size, {mood, pose, talk, look:[dx,dy], acc, start, enter, flip, arms, color}) — a character in the style's look (size = height/diameter px). mood: neutral|happy|laugh|sad|cry|worried|angry|shock|think|smirk|sleepy|love, or a timeline [[0,"neutral"],[1.4,"shock"]] to change the expression on the beat. pose/arms: stand|wave|point|think|cheer|shrug|hips|walk. talk:true moves the mouth. acc: glasses|bow|cap|hair|mustache|beard (or an array) to tell characters apart; color: body colour of another character.
- K.say(text, x, y, {anim, start, hi:[words], size, color, fx, maxW, align}) — animated text. anim: pop|rise|type|wave|slide|scramble|stamp|highlight|bounce|blur|split|auto (default = style).
- K.enter(kind, start, dur) / K.exit(kind, end, dur) / K.mix(a, b) → a transform; K.apply(tr, x, y, c => { …draw… }) draws anything with it. kinds: pop|up|down|left|right|zoom|spin|drop|stretch|flip|fade|swing|auto.
- K.tw([[0, {x, y, s, r}], [1.2, {…}], …], ease) — keyframes → current values. Easings K.E: linear|in|out|inOut|back|snap|elastic|bounce|spring. Idle life: K.float(amp), K.pulse(amt), K.wobble(amt).
- K.move(points, q) → [x, y, angle] along a smooth curve; K.drawOn(points, q, {color, width, arrow, dash, glow}) — a line that draws itself (arrows, paths, maps, underlines).
- K.shape(name, x, y, size, {color, start, enter, spin, rot, glow, stroke, alpha}) — circle|square|ring|tri|diamond|star|hexagon|heart|burst|blob|arrow|bubble.
- K.fx(kind, {x, y, start, n, color, spread, dur}) — particles: confetti|sparks|smoke|rain|snow|dust|bubbles|stars|hearts|speedlines|streaks|fireflies|leaves.
- K.camera(kind, {at, amt, x, y}) inside ctx.save()/restore(): push|pull|panL|panR|tilt|orbit|dolly|punch|whip|handheld|still|"style".
- K.emote(kind, x, y, size, {start}) — !|?|...|anger|heart|zz|sweat|spark. K.photo(x, y, w, h, {start, people, caption, highlight}) old photo, K.glyph(char, x, y, size, {start, color}) big letter, K.thought(x, y, w, h, {tx, ty, start}) thought cloud.
- Ready character shots: K.tpl("face"|"duo"|"thought"|"reveal"|"photo"|"letter", params) — fine for simple lines; write your own code for anything specific.
- VARIETY: change layout, camera and entrance kinds from shot to shot; combine character + objects + text + particles; 3–6 timed beats per shot; things keep moving after they appear (float, pulse, orbit, particles).`;
const MOTION_EXAMPLE = `EXAMPLE (vertical, narration: "You open the old album and see your first-grade class photo")
function scene(ctx, K) {
  K.bg(); const L = K.L, W = K.W, U = K.U;
  ctx.save(); K.camera("push", { amt: 1.2 });
  K.photo(W / 2, L.stageY - 90 * U, 820, 590, { start: .1, people: 12, caption: "1-«A», 2008", highlight: 4 });
  ctx.restore();
  K.hero(W / 2 + 270 * U, L.stageY + 430 * U, 320, { mood: [[0, "neutral"], [1.6, "happy"]], look: [-.7, -.8], start: .6, enter: "up", arms: "point" });
  K.fx("dust", {});
  K.say("Eski albom", W / 2, L.titleY, { start: .3, hi: ["albom"] });
}
(its "sfx": [{"t": 0.1, "id": "whoosh"}, {"t": 1.6, "id": "pop"}])`;

function buildPrompt(P, shots, styleName) {
  const spec = styleOf(P), own = typeof spec === "object";
  const lang = langName(P.settings.lang), ratio = P.settings.ratio === "9:16" ? "9:16 vertical (1080×1920)" : "16:9 (1920×1080)";
  return `You are a motion designer writing code for the Turon Gold 2D animation engine. Write one JavaScript function per shot:

function scene(ctx, K) { ... }

It is called for EVERY video frame and must draw the whole frame (the style background is already painted; draw on top). Aspect: ${ratio}.

RULES
- Deterministic: same K.t → same picture. No Math.random, Date, fetch, images, DOM, timers, global variables, infinite loops. Under 120 lines.
- Always moving: camera drift/zoom, characters acting, elements appearing with K.back/K.easeOut. Never a static slide.
- QUALITY (most important): rich, alive, cinematic motion — use the MOTION & STYLE layer and the PRO layer below: K.bg() background, K.say()/K.headline() for the 2–4 key words, K.hero() for characters acting the emotion of the line, big detailed K.icon() objects and K.shape() instead of plain boxes, particles (K.fx), camera moves (K.camera), keyframed motion (K.tw, K.enter, K.move, K.drawOn). Fill the frame using the layout zones K.L (title zone on top, stage in the middle, keep the bottom 20% free for subtitles). In vertical video the main objects must be LARGE (300–600 px). Something new appears or changes every 0.7–1.5 s. Smooth easing, no jumps, no empty frames.
- SOUND: give each shot 1–3 sound effects timed to the visual beats (when something pops in, hits, flies, a counter ends). Allowed ids: ${Object.keys(ANIM_SFX).join(", ")}.
- Show LITERALLY and concretely what the narration says: the real objects (router, phone, wall, truck…), real numbers (K.num, years with {year:true}), cause → effect with arrows/beams. Never put the full sentence on screen — the engine draws subtitles itself.
- On-screen text: only short keywords or numbers (max 4 words), in ${lang}. Keep important things inside the central 80% of the frame.
${own ? `- Visual style: the user's own style "${styleName}" described below — follow it exactly (colors, background, character, font, motion feel). Do not invent another palette.` : `- Visual style "${styleName}": clean modern motion-graphics (flat vector objects with soft gradients and glow), deep gradient background with subtle grid, one accent color + gold highlights.`}
- Video topic: ${P.settings.subject || P.name}.

${KIT_DOC}

PRO LAYER (prefer these):
- Layout: K.L = {portrait, cx, titleY, stageY, stageH, stageW, groundY, captionY}. Offsets you add are in 1080-reference px: multiply by K.U (e.g. K.L.stageY - 300 * K.U).
- K.bg({glow, top, mid}) — full background (call first). K.cam(1.08) inside ctx.save()/restore() — slow push-in.
- K.headline(text, {hi:[words to color gold], start, y}) — big bold title, words pop one by one. K.txt(s, x, y, size, {color, alpha}) crisp text. K.pill(text, x, y, {start, bg, size}) label. K.card(x, y, w, h, {start}) glass panel.
- K.num(to, {from, start, end, x, y, size, suffix, prefix, dec, year:true, color}) — counting number (year:true → 1887, not 1,887).
- K.icon(name, x, y, size, {start, float, rot, flip, ...}) — x,y = CENTER, size = height px. Names: router {waves:false}, phone {show:'app'|'play'|'load'|'bits', bars}, laptop, wifi {level:0-3, color}, wall, microwave {on}, truck {speed}, car {color}, house {lit}, earth, tower, person {pose:'stand'|'wave'|'point'|'think'|'cheer'|'shrug', mood:'sad'|'shock', color, hair, skin}, table, chip, signal {level}, bolt, check, cross, question, stone. K.icons() lists them.
- Motion: K.ripple(x, y, {r, n, speed, color, width, start, flat}) expanding rings; K.sine(x, y, w, {amp, freq, speed, chirp, decay, color, start}) live wave; K.beam(x1, y1, x2, y2, {start, n, speed, bits:true, color, dot}) moving data dots/bits; K.pop(start) / K.fade(start) / K.out() → 0..1 for your own animations.
- Colors: K.C.accent, K.C.gold, K.C.ok, K.C.bad, K.C.text, K.C.muted; K.alpha(hex, a).

${MOTION_DOC}

${own ? describe(spec) + "\n\n" : ""}${MOTION_EXAMPLE}

OTHER EXAMPLE (pro layer objects):
EXAMPLE (vertical, narration: "Thick brick walls absorb the signal and cut speed by 80%")
function scene(ctx, K) {
  K.bg({ glow: K.C.bad }); const L = K.L, W = K.W, U = K.U, y = L.stageY + 120 * U;
  K.icon("router", W * .14, y + 40 * U, 150, { start: 0, waves: false });
  K.beam(W * .2, y, W * .42, y, { start: .2, n: 5, speed: 1, dot: 11 });
  K.icon("wall", W * .5, y, 400, { start: .2 });
  K.beam(W * .58, y, W * .86, y, { start: .9, n: 2, speed: .5, dot: 6 });
  K.icon("wifi", W * .86, y - 30 * U, 170, { start: .9, level: K.t > 2 ? 1 : 3 });
  K.icon("microwave", W * .3, L.stageY + 470 * U, 300, { start: 1.2, on: true });
  K.num(-80, { y: L.stageY - 320 * U, start: 1.6, end: 3, suffix: "%", size: 170, color: K.C.bad });
  K.headline("Signal yutiladi", { hi: ["yutiladi"], start: .05 });
}
(its "sfx": [{"t": 0.2, "id": "whoosh"}, {"t": 1.6, "id": "impact"}])

Return ONLY one JSON array with ALL ${shots.length} shots inside ONE \`\`\`json code block, no explanations, keep each function compact (max ~60 lines) so the whole answer fits.
The "code" value is a normal JSON string: escape quotes as \\" and line breaks as \\n.
[{"shot": <number>, "code": "function scene(ctx, K) { ... }", "sfx": [{"t": <seconds from shot start>, "id": "pop"}]}, ...]
If you run out of space, stop right after a complete shot object; when I write "continue", answer with a NEW JSON array that starts with the next shot.

SHOTS
${shots.map(s => `${s.n}. (${s.d.toFixed(1)} s) "${s.text}"`).join("\n")}`;
}

export function stAnim(body, { P, save, go, foot, S, allLines }) {
  let busy = false, stop = false, prog = "", selected = 0, importOpen = false, previewCleanup = null, editingStudio = false;
  P.animStyle = P.animStyle || "midnight";   // pro qatlam (kit-pro.js) shu uslubda eng yaxshi ko'rinadi
  const shots = () => {
    const plan = storyPlan(P), L = allLines(P);
    return L.map((x, i) => {
      const f = plan.frames[i], start = f?.s ?? 0, end = f?.end ?? (start + 3);
      return { n: i + 1, i, ln: x.ln, text: x.ln.text, start, end, d: Math.max(.8, end - start || 3) };
    });
  };
  const planMode = () => { const sp = styleOf(P); return typeof sp === "object" && sp.character !== "none" ? "mix" : "pro"; };
  const styleName = () => { const n = styleNameOf(P); return (ANIM_STYLES.find(x => x[0] === n) || [, n])[1]; };
  async function editStyle(spec) {
    const r = await openStyleEditor({ spec, ratio: P.settings.ratio, S });
    if (!r) return; if (r.deleted) { if (P.animStyle === r.deleted) { const f = findStyle("p:modern"); if (f) setProjectStyle(P, f); } save(); render(); return; }
    setProjectStyle(P, r); save(); render(); rethumb(); toast(`«${r.name}» uslubi saqlandi va qo'llandi`);
  }
  // uslub almashganda montaj lentasidagi kichik rasmlar ham yangi uslubda qayta chiziladi (fonda)
  let rethumbing = 0;
  async function rethumb() { const my = ++rethumbing; for (const s of shots()) { if (my !== rethumbing) return; if (s.ln.anim && s.ln.animOk) { try { await thumb(s); } catch {} } } save(); }
  const render = () => {
    previewCleanup?.();
    const sh = shots(), plan = storyPlan(P), ok = sh.filter(s => (s.ln.useImage && s.ln.image) || (s.ln.anim && s.ln.animOk)).length, bad = sh.filter(s => !s.ln.useImage && s.ln.anim && !s.ln.animOk).length;
    selected = Math.min(selected, Math.max(0, sh.length - 1));
    body.innerHTML = `<div class="qpage studio-page">
      <section class="box stack" style="margin-bottom:14px">
        <div class="field"><label>Animatsiya uslubi (Style)</label><div class="row"><select class="input grow" id="aStyleSel">${styleSelectOptions(P.animStyle || "p:modern", ANIM_STYLES)}</select><button class="btn sm gold" type="button" id="aStNew">${icon("plus")} Yangi</button><button class="btn sm ghost" type="button" id="aStEdit">${icon("font")} Tahrirlash</button></div></div>
        <div class="field"><label>HTML 2D animatsiya yaratish (ovoz va ssenariyga sinxron)</label>${studioImportHTML(P, sh)}</div>
      </section>
      ${sh.some(s => s.ln.anim || s.ln.studioVisual) ? studioEditorHTML(sh, selected, P) : ""}
      <details class="studio-advanced"><summary>Kadrlar va qo'lda sozlash (${ok}/${sh.length} tayyor)</summary><div class="qtools"><div><b>${ok}/${sh.length} sahna tayyor</b>${bad ? ` <span class="pill bad">${bad} ta xato</span>` : ""} <span class="faint">· uslub: ${esc(styleName())}</span></div>
        <div class="row wrap"><button class="btn sm gold" id="aHtml">${icon("sparkle")} HTML kod importi</button><button class="btn sm ghost" id="aTpl" title="Internetsiz, AI'siz: har gapga mos tayyor sahna andozasi tanlanadi">${icon("image")} Andozalar (internetsiz)</button><button class="btn sm ghost desk-only" id="aExt">${icon("ext")} Tashqi AI (JS)</button><button class="btn sm ghost desk-only" id="aIn">${busy ? `<span class="spin"></span> ${esc(prog)} · To'xtatish` : `${icon("sparkle")} Dastur ichida (API)`}</button><button class="btn sm ghost" id="aGenImg" title="Dastur ichida Google Flow orqali rasm yaratish">${icon("sparkle")} Rasm yaratish</button><button class="btn sm ghost" id="aCopyImg" title="Rasm promptlarini nusxalash">${icon("copy")} Promptlarni nusxalash</button></div></div>
      <div class="frame-grid">${sh.map(s => `<div class="fcard" data-an="${s.i}"><div class="fimg anim-prev">${s.ln.useImage && s.ln.image ? `<img src="${esc(s.ln.image)}" alt="">` : s.ln.anim ? `<canvas width="${P.settings.ratio === "9:16" ? 180 : 320}" height="${P.settings.ratio === "9:16" ? 320 : 180}" data-aprev="${s.i}"${P.settings.ratio === "9:16" ? ` style="width:auto;height:100%;max-width:100%;margin:0 auto;display:block;object-fit:contain"` : ""}></canvas>` : `<span class="faint">kod / rasm yo'q</span>`}
          ${s.ln.useImage && s.ln.image ? `<i class="anim-st ok">${icon("image")}</i>` : s.ln.anim ? `<i class="anim-st ${s.ln.animOk ? "ok" : "bad"}">${s.ln.animOk ? icon("check") : "!"}</i>` : ""}</div>
        <div class="fmeta"><b>${s.n}.</b> ${esc(s.text)} <span class="faint">· ${s.d.toFixed(1)} s</span></div>
        <div class="row" style="gap:6px;margin-top:6px"><button class="btn xs" data-acode="${s.i}">${icon("font")} Kod</button><button class="btn xs ghost" data-aone="${s.i}">${icon("ext")} AI</button><button class="btn xs ghost" data-aimg="${s.i}" title="Shu sahna uchun dastur ichida rasm yaratish">${icon("sparkle")} Rasm</button>${s.ln.anim && s.ln.image ? `<button class="btn xs ghost" data-amode="${s.i}">${s.ln.useImage ? "Kodga" : "Rasmga"}</button>` : ""}</div></div>`).join("")}</div></details></div>${foot("voice", "montage", "Montajga o'tish")}`;
    body.querySelectorAll("[data-go2]").forEach(b => { b.onclick = () => go(b.dataset.go2); }); paintIcons(body);
    mountStudioImport(body, P, styleName, async item => {
      if (!item) return go("montage");
      if (item.kind === "html") {
        if (await applyHtmlVideo(P, item.raw, () => { save(); }, plan)) go("montage");
        return;
      }
      const pl = item.plan || item;
      if (await applyStudioPlan(P, pl, () => { save(); })) go("montage");
    }, sh);
    const sel = body.querySelector("#aStyleSel");
    if (sel) sel.onchange = () => {
      const f = findStyle(sel.value);
      if (f) setProjectStyle(P, f); else { P.animStyle = sel.value; delete P.animSpec; }
      save(); render(); rethumb();
    };
    previewCleanup = mountStudioEditor(body, sh[selected], P);
    const advanced = body.querySelector(".studio-advanced");
    if (advanced.open) previews();
    advanced.addEventListener("toggle", () => { if (advanced.open && advanced.isConnected) previews(); }, { once: true });
    const type = body.querySelector("#stType");
    if (type) type.onchange = () => updateStudioFields(body, type.value);
  };
  async function openAnimImages(onlyIdx = null) {
    const sh = shots(), ratio = P.settings.ratio === "9:16" ? "9:16" : "16:9";
    const list = onlyIdx != null ? sh.filter(s => s.i === onlyIdx) : sh;
    if (!list.length) return;
    const jobs = list.map(s => ({
      index: s.i,
      pn: s.i,
      field: "image",
      label: `${s.n}-sahna: ${String(s.text || "").slice(0, 40)}`,
      prompt: `2D stylized stickman animation frame, visual theme ${styleName()}, topic ${P.settings.subject || P.name}. Scene: ${s.ln.prompt || s.text}. Cinematic lighting, moody depth, clean composition, no text, no letters, no watermark`,
      name: `anim-rasm-${s.n}`,
      hasImage: onlyIdx != null ? false : !!(s.ln.useImage && s.ln.image),
      image: s.ln.useImage ? s.ln.image : null,
      ratio
    }));
    await openImageStudio({
      project: P,
      ratio,
      settings: S,
      title: onlyIdx != null ? `${onlyIdx + 1}-sahna uchun rasm` : "AI Animatsiya · Rasmlar yaratish",
      jobs,
      onEach: (idx, url) => {
        const s = shots()[idx];
        if (!s) return;
        s.ln.image = url;
        s.ln.useImage = true;
        save();
      },
      onDone: () => render()
    });
  }
  // kichik ko'rinishlar: sahna o'rtasidagi kadr
  async function previews() {
    const sh = shots();
    for (const c of body.querySelectorAll("[data-aprev]")) { const s = sh[+c.dataset.aprev]; if (!s?.ln.anim || s.ln.useImage) continue;
      if (!c.isConnected) return;
      try { const b = await renderAnim("p" + s.i, s.ln.anim, s.d * .55, s.d, c.width, c.height, styleOf(P)); if (c.isConnected) c.getContext("2d").drawImage(b, 0, 0); b.close(); } catch {} }
  }
  // kodlarni qo'llash + qafasda tekshirish + montaj uchun kichik rasm
  // Yangi kod AVVAL alohida (vaqtinchalik ID bilan) sinaladi: o'tsa — qo'llanadi; yiqilsa — eski ishlaydigan sahna o'z joyida
  // qoladi, yangi kod esa "qoralama" (animDraft) bo'lib tahrirlash uchun saqlanadi. Qaytaradi: qo'llangan sahnalar soni.
  // Eslatma: sinov 3 ta namunaviy kadrni chizadi — bu to'liq eksport muvaffaqiyati degani emas (interfeysda "sinovdan o'tdi").
  async function applyCodes(list) {
    const sh = shots(); let applied = 0, failed = 0;
    for (const { shot, code, sfx } of list) { const s = sh[shot - 1]; if (!s || !code) continue;
      const tid = "try" + s.i + "-" + Date.now();
      try {
        await testAnim(tid, String(code), s.d, styleOf(P));
        s.ln.anim = String(code); s.ln.animOk = true; if (/<!doctype|<html|<canvas|<svg/i.test(String(code))) s.ln.animHtml = true; else delete s.ln.animHtml; delete s.ln.animErr; delete s.ln.animDraft;
        if (s.ln.studioVisual && code !== studioCode(s.ln.studioVisual)) delete s.ln.studioVisual;
        if (sfx) s.ln.animSfx = sfx;
        try { await thumb(s); } catch {}
        dropAnim("k" + s.i); applied++;
      } catch (er) { failed++; s.ln.animDraft = String(code); s.ln.animDraftErr = errorText(er); }
      finally { dropAnim(tid); }
    }
    save(); render();
    if (failed) toast(`${failed} ta sahna kodi sinovdan o'tmadi — eski sahna saqlandi (yangi kod «Kod» oynasida qoralama sifatida).`, true);
    lastApply = { applied, failed };
    return applied;
  }
  let lastApply = { applied: 0, failed: 0 };
  async function thumb(s) {
    const w = 640, h = P.settings.ratio === "9:16" ? 1138 : 360, b = await renderAnim("th" + s.i, s.ln.anim, s.d * .55, s.d, w, h, styleOf(P));
    const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(b, 0, 0); b.close();
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .85)); const r = await turon.media.save(P.id, `sahna-${s.n}.jpg`, await blob.arrayBuffer()); s.ln.image = r.url;   // montaj lentasi va muqova uchun
  }
  const parse = txt => parseShots(txt, shots().length);
  const groups = (sh) => { const g = []; for (let i = 0; i < sh.length; i += CHUNK) g.push(sh.slice(i, i + CHUNK)); return g; };
  function external(only) {
    const sh = shots(), list = only != null ? [sh[only]] : sh;
    const intro = `<b>Qanday qilinadi:</b><br>1) Pastdagi AI tugmasini bosing (ChatGPT, Claude yoki Gemini) — ko'rsatma o'zi nusxalanadi va sayt ochiladi.<br>
      2) Chat oynasiga <b>Ctrl+V</b> (telefonda: bosib turib «Qo'yish») qiling va yuboring.<br>
      3) AI javob yozib bo'lgach, javobdagi kod blokining yuqorisidagi <b>«Copy» / «Копировать»</b> tugmasini bosing. Matnni sichqoncha bilan belgilamang — kod buziladi.<br>
      4) Shu yerdagi maydonga qo'ying — sahnalar o'zi tekshiriladi.<br>
      Javob uzun bo'lsa, AI yarmida to'xtaydi: unga <b>«continue»</b> deb yozing va keyingi javobni ham shu maydonga qo'ying. Tayyor sahnalar saqlanib boradi.`;
    externalAI({ title: only != null ? `${only + 1}-sahna animatsiyasi` : "Animatsiya kodini tashqi AI'da yozish", intro,
      blocks: [{ label: `Hamma sahnalar (${list.length} ta)`, text: buildPrompt(P, list, styleName()) }],
      placeholder: "AI javobini shu yerga qo'ying (Ctrl+V)",
      done: () => only != null || shots().every(s => s.ln.animOk),   // hamma sahna tayyor bo'lmaguncha oyna ochiq turadi — «continue» javobini ham qo'yish uchun
      apply: txt => {
        const cleanHtml = String(txt || "").trim().replace(/^```(?:html?|svg)?\s*\n([\s\S]*?)```$/i, "$1").trim();
        if (only != null && /^(?:<!doctype\b|<html\b|<head\b|<body\b|<canvas\b|<svg\b|<style\b|<script\b|<div\b)/i.test(cleanHtml)) {
          applyCodes([{ shot: sh[only].n, code: cleanHtml }]).then(n => { toast(n ? `${sh[only].n}-sahna HTML animatsiyasi qo'llandi.` : "HTML kodida xato bor."); if (n) document.querySelector('#modal [data-mv="cancel"]')?.click(); });
          return 1;
        }
        const l = parse(txt);
        if (!l.length) return /function\s+scene/.test(txt) ? "Kod topildi, lekin uzilib qolgan. AI'ga «continue» deb yozing va javobni to'liq nusxalang." : "Javobda sahna kodi topilmadi. AI javobidagi «Copy» tugmasini bosing.";
        applyCodes(l).then(n => { const left = shots().filter(s => !s.ln.animOk).length; toast(left ? `${n} ta sahna qo'llandi. Yana ${left} ta qoldi — AI'ga «continue» deb yozing.` : `${n} ta sahna qo'llandi. Hammasi tayyor!`); if (!left) document.querySelector('#modal [data-mv="cancel"]')?.click(); });
        return l.length;
      } });
  }
  // Andozalar (internetsiz): only == null — kodi yo'q yoki xato sahnalarga; only — shu sahnaga keyingi andoza
  async function templates(only) {
    const sh = shots();
    if (only != null) {
      const s = sh[only], cur = /K\.tpl\("(\w+)"/.exec(s.ln.anim || "")?.[1], auto = planCode(s.text, s.i, sh.length, null, planMode()).tpl, cyc = planMode() === "mix" ? [...TPL_CYCLE_MIN, ...TPL_CYCLE] : TPL_CYCLE;
      const order = [auto, ...cyc.filter(x => x !== auto)], next = cur ? order[(order.indexOf(cur) + 1) % order.length] : auto;
      const r = planCode(s.text, s.i, sh.length, next, planMode());
      await applyCodes([{ shot: s.n, code: r.code, sfx: sfxOf(r.sfx) }]); toast(`${s.n}-sahna: «${next}» andozasi`); return;
    }
    const todo = sh.filter(s => !s.ln.anim || !s.ln.animOk);
    const list = (todo.length ? todo : sh).map(s => { const r = planCode(s.text, s.i, sh.length, null, planMode()); return { shot: s.n, code: r.code, sfx: sfxOf(r.sfx) }; });
    if (!todo.length && !await confirmAll()) return;
    const n = await applyCodes(list); toast(`${n} ta sahna andozadan tayyorlandi. Yoqmagan sahnada «Andoza» tugmasini bosing — boshqasi tanlanadi.`);
  }
  async function confirmAll() { return (await modal(`<h3>Hamma sahnani andozadan qayta yaratish?</h3><p class="muted">Hozirgi sahna kodlari almashtiriladi.</p>`, [{ v: "no", l: "Bekor qilish", cls: "ghost" }, { v: "ok", l: "Ha, almashtir", cls: "gold" }])) === "ok"; }
  async function inside() {
    if (busy) { stop = true; return; }
    const sh = shots().filter(s => !s.ln.animOk); if (!sh.length) return toast("Hamma sahna tayyor");
    busy = true; stop = false; const gs = groups(sh); let k = 0;
    for (const g of gs) { if (stop) break; prog = `${++k}/${gs.length} qism`; render();
      try { const txt = await turon.ai.text({ ...textModel(S()), json: true, temperature: .7, prompt: buildPrompt(P, g, styleName()) }); await applyCodes(parse(txt)); }
      catch (er) { toast(errorText(er), true); if (/kalit|key|quota|kvota|401|403|429/i.test(errorText(er))) break; } }
    busy = false; render();
  }
  async function editCode(i) {
    const s = shots()[i]; let saved = null;
    const v = await modal(`<h3>${s.n}-sahna kodi</h3><p class="muted" style="margin:0 0 6px">«${esc(s.text)}» · ${s.d.toFixed(1)} s</p>
      <div class="anim-ed"><textarea class="input code" id="acTxt" rows="14" spellcheck="false">${esc(s.ln.animDraft || s.ln.anim || "function scene(ctx, K) {\n  K.ground(K.H * .8);\n  K.stick(K.W / 2, K.H * .8, 320, \"walk\");\n}")}</textarea>
      <div><canvas id="acCv" width="480" height="${P.settings.ratio === "9:16" ? 853 : 270}"></canvas><div class="err-msg" id="acErr">${esc(s.ln.animDraft ? "Qoralama sinovdan o'tmagan: " + (s.ln.animDraftErr || "") : s.ln.animOk || !s.ln.anim ? "" : s.ln.animErr || "")}</div><button class="btn sm" id="acPlay">${icon("play")} Sinab ko'rish</button></div></div>`,
      [{ v: "cancel", l: "Bekor qilish", cls: "ghost" }, { v: "ok", l: "Saqlash", cls: "gold" }],
      { mount: cc => { let raf = 0, playing = false;
        const play = () => { const code = cc.querySelector("#acTxt").value, cv = cc.querySelector("#acCv"), t0 = performance.now(); playing = true; cc.querySelector("#acErr").textContent = "";
          const step = async () => { if (!playing || !cv.isConnected) return; const t = ((performance.now() - t0) / 1000) % s.d;
            try { const b = await renderAnim("ed" + i, code, t, s.d, cv.width, cv.height, styleOf(P)); cv.getContext("2d").drawImage(b, 0, 0); b.close(); raf = requestAnimationFrame(step); } catch (er) { playing = false; cc.querySelector("#acErr").textContent = errorText(er); } };
          step(); };
        cc.querySelector("#acPlay").onclick = play; play(); },
        validate: (vv, cc) => { cancelAnimationFrame(raf); if (vv === "ok") saved = cc.querySelector("#acTxt").value; return true; } });
    if (v !== "ok") return;
    if (saved == null) return;
    await applyCodes([{ shot: s.n, code: saved }]);
  }
  body.onclick = async e => {
    const htmlEntry = e.target.closest("[data-st-html]") || e.target.closest("#aHtml");
    if (htmlEntry) {
      if (importOpen || editingStudio) return;
      importOpen = true;
      try { await openHtmlImportModal(P, styleName(), () => { selected = 0; save(); go("montage"); }, shots(), storyPlan(P)); }
      catch (error) { toast(errorText(error), true); }
      finally { importOpen = false; }
      return;
    }
    const entry = e.target.closest("[data-st-entry]");
    if (entry) {
      if (importOpen || editingStudio) return;
      importOpen = true;
      try { await openStudioPlan(P, styleName(), () => { selected = 0; save(); go("frames"); }, entry.dataset.stEntry); }
      catch (error) { toast(errorText(error), true); }
      finally { importOpen = false; }
      return;
    }
    const choose = e.target.closest("[data-st-shot]");
    if (choose) { selected = +choose.dataset.stShot; render(); body.querySelector(`[data-st-shot="${selected}"]`)?.focus(); return; }
    const apply = e.target.closest("#stApplyShot");
    if (apply) {
      if (editingStudio || importOpen) return;
      const shot = shots()[selected];
      editingStudio = true; apply.disabled = true;
      const key = `studio-edit-${P.id}-${shot.i}`;
      try {
        const { duration, visual } = editedStudioShot(body, shot), code = studioCode(visual);
        await testAnim(key, code, duration, styleOf(P));
        shot.ln.anim = code; shot.ln.animOk = true; shot.ln.useImage = false; shot.ln.studioVisual = visual;
        if (!shot.ln.clip?.dur) shot.ln.studioSecs = duration;
        delete shot.ln.animDraft; delete shot.ln.animDraftErr; delete shot.ln.animErr;
        dropAnim("k" + shot.i); save(); render(); toast("Sahna saqlandi");
      } catch (error) { toast(errorText(error), true); }
      finally { dropAnim(key); editingStudio = false; apply.disabled = false; }
      return;
    }
    const st = e.target.closest("[data-ast]"); if (st) { const f = findStyle(st.dataset.ast); if (f) setProjectStyle(P, f); else { P.animStyle = st.dataset.ast; delete P.animSpec; } save(); render(); rethumb(); return; }
    if (e.target.closest("#aStNew")) return editStyle(null);
    if (e.target.closest("#aStEdit")) return editStyle(typeof styleOf(P) === "object" ? styleOf(P) : null);
    if (e.target.closest("#aTpl")) return templates();
    const tp = e.target.closest("[data-atpl]"); if (tp) return templates(+tp.dataset.atpl);
    if (e.target.closest("#aExt")) return external(null);
    if (e.target.closest("#aIn")) return inside();
    const one = e.target.closest("[data-aone]"); if (one) return external(+one.dataset.aone);
    if (e.target.closest("#aGenImg")) return openAnimImages(null);
    if (e.target.closest("#aCopyImg")) {
      const sh = shots();
      return copyText(sh.map(s => `${s.n}. 2D stylized stickman animation frame, visual theme ${styleName()}, topic ${P.settings.subject || P.name}. Scene: ${s.ln.prompt || s.text}. Cinematic lighting, moody depth, clean composition, no text, no letters, no watermark`).join("\n\n"));
    }
    const aimg = e.target.closest("[data-aimg]"); if (aimg) return openAnimImages(+aimg.dataset.aimg);
    const amode = e.target.closest("[data-amode]"); if (amode) { const s = shots()[+amode.dataset.amode]; if (s?.ln) { s.ln.useImage = !s.ln.useImage; save(); render(); } return; }
    const cd = e.target.closest("[data-acode]"); if (cd) return editCode(+cd.dataset.acode);
  };
  render();
  return () => { stop = true; previewCleanup?.(); };
}
