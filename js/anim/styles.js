// AI Animatsiya — uslublar tizimi (2026-12-03). Bitta yo'nalish, cheksiz uslub: har kim o'z uslubini yaratadi va saqlaydi.
// Uslub (spec) — oddiy ob'ekt: ranglar, fon turi, qahramon, shrift, yozuv effekti va animatsiyasi, harakat xarakteri, kamera, o'tishlar.
// Qafas (sandbox-worker + kit-motion) shu ob'ektni o'qib, hamma chizish funksiyalarini shu uslubga moslaydi.
// Loyiha o'z uslubining nusxasini saqlaydi (P.animSpec) — uslub keyin o'zgartirilsa ham eski video bir xil chiqadi.

export const OPTIONS = {
  bg: [["pro", "Chuqur gradient + to'r"], ["glow", "Markazdan nur"], ["vignette", "Yumshoq + qorong'i chet"], ["gradient", "Qiya gradient"], ["solid", "Bir rang"], ["grid", "To'r"], ["dots", "Nuqtalar"],
    ["stripes", "Chiziqlar"], ["rays", "Quyosh nurlari"], ["paper", "Qog'oz"], ["bokeh", "Xira chiroqlar"], ["waves", "To'lqinlar"], ["sky", "Osmon va bulut"], ["comic", "Komiks"]],
  character: [["face", "Dumaloq yuz"], ["blob", "Rangli jonzot"], ["person", "Yassi odam"], ["stick", "Cho'p odam"], ["none", "Qahramonsiz"]],
  font: ["Montserrat", "Poppins", "Inter", "Anton", "Bebas Neue", "Oswald", "Teko", "Kanit", "Archivo Black", "Russo One", "Rubik", "Nunito", "Fredoka", "Comfortaa", "Raleway", "Exo 2", "Orbitron",
    "Righteous", "Bungee", "Bangers", "Luckiest Guy", "Titan One", "Passion One", "Alfa Slab One", "Black Ops One", "Roboto Slab", "Playfair Display", "Lora", "Caveat", "Permanent Marker", "Pacifico",
    "Lobster", "Creepster", "Press Start 2P", "JetBrains Mono"],
  textCase: [["normal", "Oddiy"], ["upper", "KATTA HARF"], ["lower", "kichik harf"]],
  textFx: [["shadow", "Soya"], ["outline", "Kontur"], ["glow", "Nur"], ["box", "Fon qutisi"], ["3d", "3D"], ["none", "Effektsiz"]],
  textAnim: [["pop", "Sakrab chiqish"], ["rise", "Harflar ko'tariladi"], ["type", "Yozuv mashinkasi"], ["wave", "To'lqin"], ["slide", "Sirg'alish"], ["scramble", "Shifr ochilishi"], ["stamp", "Muhr"],
    ["highlight", "Marker bilan ajratish"], ["bounce", "Tushib sakrash"], ["blur", "Yumshoq paydo"], ["split", "Bo'linib yig'ilish"], ["auto", "Har safar boshqacha"]],
  motion: [["bouncy", "Sakrovchi"], ["smooth", "Silliq"], ["snappy", "Keskin, tez"], ["slow", "Sekin, sokin"], ["elastic", "Elastik"], ["springy", "Prujinali"], ["bounce", "To'p kabi"]],
  camera: [["push", "Sekin yaqinlashish"], ["still", "Qimirlamaydi"], ["handheld", "Qo'lda olingandek"], ["dynamic", "Har sahnada boshqacha"], ["orbit", "Aylanish"], ["dolly", "Kino harakati"], ["panR", "Yonga suzish"]],
  trans: [["cut", "Kesish"], ["fade", "Qorong'ilashish"], ["zoom", "Zoom"], ["slide", "Sirg'alish"], ["whip", "Tez burilish"], ["spin", "Aylanish"], ["rise", "Pastdan"], ["flash", "Chaqnash"]]
};

const BASE = { bg: "pro", texture: 0, vignette: .5, character: "face", font: "Montserrat", textCase: "normal", textFx: "shadow", textAnim: "pop", motion: "bouncy", camera: "push", trans: "cut", energy: .5, lines: 0, shading: "soft", description: "",
  colors: { bg: ["#030616", "#0b1d44", "#1d4a7a"], accent: "#38b6ff", hi: "#ffc94d", text: "#ffffff", char: "#0b0b0e", line: "#f3d9a8", eye: "", glow: "#9be3ff", accent2: "#ff6b9a" } };

// Boshlang'ich uslublar — har biri faqat boshlanish nuqtasi: tanlab, o'zingizga moslab o'zgartirasiz
export const PRESETS = [
  { id: "p:modern", name: "Zamonaviy grafika", bg: "pro", character: "person", font: "Montserrat", textAnim: "pop", motion: "bouncy", camera: "push", trans: "cut" },
  { id: "p:hero", name: "Minimal qahramon", bg: "vignette", character: "face", font: "Montserrat", textCase: "upper", textAnim: "rise", motion: "smooth", camera: "push", trans: "fade", texture: .4,
    colors: { bg: ["#16212d", "#3b5470", "#5d7a98"], accent: "#f5c84c", hi: "#f5c84c", text: "#ffffff", char: "#0b0b0e", line: "#f3d9a8", glow: "#f3d9a8" } },
  { id: "p:paper", name: "Qog'oz multfilm", bg: "paper", character: "blob", font: "Fredoka", textFx: "outline", textAnim: "bounce", motion: "springy", camera: "handheld", trans: "slide", lines: .6, shading: "flat", vignette: .15,
    colors: { bg: ["#d9c9a8", "#efe4cc", "#f7efdc"], accent: "#ff7a45", hi: "#ff4d6d", text: "#2b2340", char: "#ff9f43", line: "#2b2340", glow: "#ffd28a", accent2: "#4cc9f0" } },
  { id: "p:neon", name: "Neon kelajak", bg: "grid", character: "face", font: "Orbitron", textFx: "glow", textAnim: "scramble", motion: "snappy", camera: "dynamic", trans: "zoom", energy: .8,
    colors: { bg: ["#07010f", "#1c0733", "#3a0a52"], accent: "#00f0ff", hi: "#ff3df2", text: "#ffffff", char: "#07010f", line: "#00f0ff", glow: "#ff6bf7", accent2: "#ff3df2" } },
  { id: "p:comic", name: "Komiks", bg: "comic", character: "blob", font: "Bangers", textCase: "upper", textFx: "outline", textAnim: "stamp", motion: "elastic", camera: "dynamic", trans: "whip", lines: 1, shading: "flat", energy: .9, vignette: .2,
    colors: { bg: ["#ff4d2e", "#ff8a1f", "#ffd23f"], accent: "#2e86de", hi: "#ffffff", text: "#ffffff", char: "#2ec4b6", line: "#111111", glow: "#fff3b0", accent2: "#ff006e" } },
  { id: "p:tale", name: "Yumshoq ertak", bg: "sky", character: "blob", font: "Nunito", textAnim: "wave", motion: "smooth", camera: "orbit", trans: "fade", vignette: .2,
    colors: { bg: ["#8ecdf7", "#c7e6ff", "#fff1dc"], accent: "#ff7b54", hi: "#ff5c8a", text: "#2b2340", char: "#a78bfa", line: "#ffffff", glow: "#ffffff", accent2: "#5eead4" } },
  { id: "p:doc", name: "Hujjatli kino", bg: "vignette", character: "none", font: "Playfair Display", textAnim: "type", motion: "slow", camera: "dolly", trans: "fade", texture: .7, energy: .3,
    colors: { bg: ["#0b0906", "#2a2118", "#4a3a28"], accent: "#e0b46a", hi: "#f2d08a", text: "#f4ead8", char: "#1a140e", line: "#e0b46a", glow: "#f2d08a" } },
  { id: "p:retro", name: "Retro o'yin", bg: "dots", character: "blob", font: "Press Start 2P", textAnim: "type", motion: "snappy", camera: "still", trans: "flash", shading: "flat", vignette: .3,
    colors: { bg: ["#1a1c2c", "#29366f", "#3b5dc9"], accent: "#ffcd75", hi: "#a7f070", text: "#f4f4f4", char: "#ef7d57", line: "#1a1c2c", glow: "#73eff7" } },
  { id: "p:blueprint", name: "Chizma", bg: "grid", character: "stick", font: "JetBrains Mono", textAnim: "type", motion: "smooth", camera: "panR", trans: "slide", shading: "flat",
    colors: { bg: ["#0b2a5a", "#0f3a78", "#134a92"], accent: "#ffd23f", hi: "#ffd23f", text: "#ffffff", char: "#e9f4ff", line: "#bfe4ff", glow: "#bfe4ff" } }
];

const KEY = "tg-anim-styles";
const hex = x => typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x);
const pick = (v, list, def) => (list.some(o => (Array.isArray(o) ? o[0] : o) === v) ? v : def);
const num = (v, a, b, def) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : def);
// har qanday (AI'dan kelgan yoki eski) ob'ektni xavfsiz, to'liq uslubga aylantiradi
export function normalize(s = {}) {
  const c = s.colors || {}, bc = BASE.colors;
  const bg = (Array.isArray(c.bg) ? c.bg : []).filter(hex).slice(0, 3);
  return {
    id: String(s.id || "u:" + Date.now().toString(36)), name: String(s.name || "Mening uslubim").slice(0, 40),
    bg: pick(s.bg, OPTIONS.bg, BASE.bg), character: pick(s.character, OPTIONS.character, BASE.character), font: pick(s.font, OPTIONS.font, BASE.font),
    textCase: pick(s.textCase, OPTIONS.textCase, BASE.textCase), textFx: pick(s.textFx, OPTIONS.textFx, BASE.textFx), textAnim: pick(s.textAnim, OPTIONS.textAnim, BASE.textAnim),
    motion: pick(s.motion, OPTIONS.motion, BASE.motion), camera: pick(s.camera, OPTIONS.camera, BASE.camera), trans: pick(s.trans, OPTIONS.trans, BASE.trans),
    texture: num(s.texture, 0, 1, BASE.texture), vignette: num(s.vignette, 0, 1, BASE.vignette), energy: num(s.energy, 0, 1, BASE.energy), lines: num(s.lines, 0, 1, BASE.lines),
    shading: s.shading === "flat" ? "flat" : "soft", description: String(s.description || "").slice(0, 600),
    colors: { bg: bg.length ? [bg[0], bg[1] || bg[0], bg[2] || bg[1] || bg[0]] : bc.bg.slice(), accent: hex(c.accent) ? c.accent : bc.accent, hi: hex(c.hi) ? c.hi : bc.hi, text: hex(c.text) ? c.text : bc.text,
      char: hex(c.char) ? c.char : bc.char, line: hex(c.line) ? c.line : bc.line, eye: hex(c.eye) ? c.eye : "", glow: hex(c.glow) ? c.glow : (hex(c.accent) ? c.accent : bc.glow), accent2: hex(c.accent2) ? c.accent2 : bc.accent2 }
  };
}
const presetSpec = p => normalize({ ...BASE, ...p, colors: { ...BASE.colors, ...(p.colors || {}) } });
export function userStyles() { try { return (JSON.parse(localStorage.getItem(KEY) || "[]") || []).map(normalize); } catch { return []; } }
export function saveUserStyle(spec) { const s = normalize(spec); if (!s.id.startsWith("u:")) s.id = "u:" + Date.now().toString(36); const all = userStyles().filter(x => x.id !== s.id); all.unshift(s); try { localStorage.setItem(KEY, JSON.stringify(all.slice(0, 60))); } catch {} return s; }
export function deleteUserStyle(id) { try { localStorage.setItem(KEY, JSON.stringify(userStyles().filter(x => x.id !== id))); } catch {} }
export function allStyles() { return [...userStyles(), ...PRESETS.map(presetSpec)]; }
export function findStyle(id) { return allStyles().find(s => s.id === id) || null; }
export function styleSelectOptions(selectedId, classics = []) {
  const escH = s => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]));
  const mine = userStyles(), presets = PRESETS.map(presetSpec);
  const opt = (id, labelTxt) => `<option value="${escH(id)}"${id === selectedId ? " selected" : ""}>${escH(labelTxt)}</option>`;
  const g = (lbl, list) => list.length ? `<optgroup label="${escH(lbl)}">${list.map(([id, l]) => opt(id, l)).join("")}</optgroup>` : "";
  return [
    g("Sizning uslublaringiz", mine.map(s => [s.id, "★ " + s.name])),
    g("Tayyor 2D uslublar", presets.map(s => [s.id, s.name])),
    g("Klassik rang palitralari", classics)
  ].join("");
}
// loyihaga uslubni biriktirish (nusxasi bilan)
export function setProjectStyle(P, spec) { const s = normalize(spec); P.animStyle = s.id; P.animSpec = s; return s; }
// qafasga yuboriladigan uslub: loyiha nusxasi → saqlangan uslub → eski nomli uslub (satr)
export function styleOf(P) { if (P.animSpec && typeof P.animSpec === "object") return P.animSpec; const f = P.animStyle && /^[pu]:/.test(P.animStyle) ? findStyle(P.animStyle) : null; return f || P.animStyle || "midnight"; }
export function styleName(P) { const s = styleOf(P); return typeof s === "object" ? s.name : s; }
const label = (list, v) => (list.find(o => o[0] === v) || [, v])[1];
// AI uchun uslub tavsifi (ingliz tilida)
export function describe(spec) {
  const s = typeof spec === "object" ? spec : null; if (!s) return "";
  const c = s.colors;
  return `THE USER'S OWN STYLE "${s.name}" — every shot must look like this style (K.bg, K.say, K.headline, K.hero, K.shape, K.pop, K.cam already follow it automatically; for your own drawing use these colors):
- Colors: background ${c.bg.join(" → ")}; accent ${c.accent}; highlight ${c.hi}; text ${c.text}; character body ${c.char}; lines/ring ${c.line}; second accent ${c.accent2}. Use K.C.accent, K.C.gold (=highlight), K.C.text, K.style.colors.
- Background type: ${s.bg}${s.texture ? `, film grain ${s.texture}` : ""}${s.vignette ? `, vignette ${s.vignette}` : ""}. Call K.bg() first (no arguments needed).
- Character: ${s.character === "none" ? "no character — tell the story with shapes, icons, text and particles" : `${s.character} — draw it ONLY with K.hero(x, y, size, {mood, pose, talk, look, acc})`}.
- Typography: font "${s.font}", ${s.textCase === "upper" ? "UPPERCASE" : s.textCase === "lower" ? "lowercase" : "normal case"}, effect ${s.textFx}, default text animation "${s.textAnim}" (K.say). Use K.font(size, weight) for your own text.
- Motion feel: ${s.motion} (K.pop / K.enter / K.tw use it). Camera: ${s.camera} (K.camera("style") or K.cam()). Transitions between shots: ${s.trans} (automatic).
- Energy ${s.energy} (0 calm … 1 very busy: number of particles and moving elements). Outline thickness ${s.lines}. Shading ${s.shading}.${s.description ? `\n- Author's description of the style: ${s.description}` : ""}`;
}
// so'z bilan yozilgan tavsifdan uslub (AI'siz, kalit so'zlar bo'yicha). base — o'zgartiriladigan uslub
const COLOR_WORDS = [[/qizil|red|красн/, "#ff4d4d"], [/to'q sariq|orange|оранж/, "#ff8a1f"], [/sariq|oltin|gold|yellow|жёлт|желт|золот/, "#ffc94d"], [/yashil|green|зелён|зелен/, "#3ddc97"], [/havorang|moviy|cyan|голуб/, "#38c6ff"],
  [/ko'k|blue|син/, "#3a7bff"], [/binafsha|siyohrang|purple|violet|фиолет/, "#a78bfa"], [/pushti|pink|розов/, "#ff6b9a"], [/jigarrang|brown|коричн/, "#a0703c"], [/kulrang|gray|grey|сер/, "#9aa3ad"]];
export function guessFromText(text, base = {}) {
  const t = String(text || "").toLowerCase().replace(/[ʻʼ’‘`]/g, "'"), s = normalize({ ...base, description: text }), set = (k, v) => { s[k] = v; };
  const has = re => re.test(t);
  if (has(/neon|kiber|cyber|kelajak|futur|киб|неон/)) Object.assign(s, presetSpec(PRESETS.find(p => p.id === "p:neon")), { id: s.id, name: s.name, description: text });
  if (has(/komiks|comic|комикс|manga|anime|аниме/)) Object.assign(s, presetSpec(PRESETS.find(p => p.id === "p:comic")), { id: s.id, name: s.name, description: text });
  if (has(/qog'oz|paper|бумаг|qo'lda chiz|hand.?drawn/)) Object.assign(s, presetSpec(PRESETS.find(p => p.id === "p:paper")), { id: s.id, name: s.name, description: text });
  if (has(/retro|piksel|pixel|8.?bit|ретро|пиксел/)) Object.assign(s, presetSpec(PRESETS.find(p => p.id === "p:retro")), { id: s.id, name: s.name, description: text });
  if (has(/ertak|bolalar|kids|fairy|сказ|детск/)) Object.assign(s, presetSpec(PRESETS.find(p => p.id === "p:tale")), { id: s.id, name: s.name, description: text });
  if (has(/hujjatli|kino|cinemat|documentar|документ|кино/)) Object.assign(s, presetSpec(PRESETS.find(p => p.id === "p:doc")), { id: s.id, name: s.name, description: text });
  if (has(/chizma|blueprint|texnik|чертёж|чертеж/)) Object.assign(s, presetSpec(PRESETS.find(p => p.id === "p:blueprint")), { id: s.id, name: s.name, description: text });
  if (has(/minimal|sodda|oddiy|минимал|simple/)) { set("bg", "vignette"); set("energy", .3); set("shading", "flat"); }
  if (has(/qorong'i|tungi|dark|night|тёмн|темн|ноч/)) s.colors.bg = ["#05070c", "#121a2a", "#22324a"];
  if (has(/yorqin|quvnoq|bright|colorful|ярк|весел/)) { s.colors.bg = ["#ff9a3c", "#ffc75f", "#fff1b8"]; s.colors.text = "#2b2340"; set("energy", .8); }
  if (has(/oq fon|white background|белый фон|och fon|light/)) { s.colors.bg = ["#e9edf2", "#f5f7fa", "#ffffff"]; s.colors.text = "#1b1f2a"; }
  for (const [re, c] of COLOR_WORDS) if (re.test(t)) { s.colors.accent = c; break; }
  if (has(/yuz|emoji|smayl|face|лицо|смайл/)) set("character", "face");
  if (has(/jonzot|maxluq|monster|creature|существ|монстр|blob/)) set("character", "blob");
  if (has(/cho'p|stick|палоч/)) set("character", "stick");
  if (has(/odam|inson|person|человек|people/)) set("character", "person");
  if (has(/qahramonsiz|qahramon kerak emas|no character|без персонаж/)) set("character", "none");
  if (has(/tez|dinamik|energ|fast|dynamic|быстр|динам/)) { set("motion", "snappy"); set("camera", "dynamic"); set("trans", "whip"); s.energy = Math.max(s.energy, .75); }
  if (has(/sekin|tinch|sokin|calm|slow|спокой|медлен/)) { set("motion", "slow"); set("camera", "push"); set("trans", "fade"); s.energy = Math.min(s.energy, .35); }
  if (has(/sakra|bouncy|прыг/)) set("motion", "bouncy"); if (has(/elastik|elastic|резин/)) set("motion", "elastic");
  if (has(/qo'lda olingan|titroq|handheld|трясущ/)) set("camera", "handheld");
  if (has(/katta harf|uppercase|заглав/)) set("textCase", "upper");
  if (has(/qo'lyozma|handwrit|рукопис/)) set("font", "Caveat"); if (has(/marker/)) set("font", "Permanent Marker"); if (has(/qalin|bold|жирн/)) set("font", "Anton");
  if (has(/klassik|elegant|classic|классич/)) set("font", "Playfair Display"); if (has(/yumaloq|rounded|округл/)) set("font", "Fredoka");
  if (has(/kontur|outline|обвод/)) { set("textFx", "outline"); s.lines = Math.max(s.lines, .5); } if (has(/nur|glow|свечен/)) set("textFx", "glow");
  if (has(/don|grain|plyonka|film|зерн/)) s.texture = .7;
  // rangli jonzot qorong'i tanada ko'rinmaydi — qo'shimcha rangni beramiz
  if (s.character === "blob") { const n = parseInt(s.colors.char.slice(1), 16), L = ((n >> 16 & 255) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255; if (L < .25) s.colors.char = s.colors.accent2; }
  return normalize(s);
}
// AI uchun: tavsifdan uslub JSON yasash ko'rsatmasi
export function stylePrompt(text, base) {
  return `You design animation styles for a 2D motion-graphics engine. Turn the author's description into ONE style JSON. Use only these values:
bg: ${OPTIONS.bg.map(x => x[0]).join("|")}
character: ${OPTIONS.character.map(x => x[0]).join("|")}
font: ${OPTIONS.font.join("|")}
textCase: normal|upper|lower; textFx: ${OPTIONS.textFx.map(x => x[0]).join("|")}; textAnim: ${OPTIONS.textAnim.map(x => x[0]).join("|")}
motion: ${OPTIONS.motion.map(x => x[0]).join("|")}; camera: ${OPTIONS.camera.map(x => x[0]).join("|")}; trans: ${OPTIONS.trans.map(x => x[0]).join("|")}
texture, vignette, energy, lines: numbers 0..1; shading: soft|flat
colors: { bg: [3 hex colors dark→light or edge→center], accent, hi (highlight words), text, char (character body), line (outlines / face ring), glow, accent2 } — all "#rrggbb".
Pick colors that really match the description (contrast: text must be readable on bg).
Current style to start from: ${JSON.stringify(base ? { ...base, id: undefined } : {})}
Author's description: """${String(text || "").slice(0, 600)}"""
Return ONLY the JSON object in a \`\`\`json block: {"name": "short name", "bg": …, "character": …, "font": …, "textCase": …, "textFx": …, "textAnim": …, "motion": …, "camera": …, "trans": …, "texture": …, "vignette": …, "energy": …, "lines": …, "shading": …, "colors": {…}, "description": "one sentence"}`;
}
export const optLabel = (k, v) => label(OPTIONS[k] || [], v);
