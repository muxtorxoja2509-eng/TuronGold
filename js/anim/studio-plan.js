import { looseJSON } from "../extai.js";

export const studioTypes = [
  ["street", "3D · Chorraha"], ["sensor", "3D · Yo‘l ostidagi sensor"], ["signal", "3D · Svetofor"],
  ["process", "2D · Jarayon"], ["comparison", "Grafik · Taqqoslash"], ["route", "Xarita · Yo‘nalish"],
  ["timeline", "Tarix · Vaqt chizig‘i"], ["title", "Matn · Kinetik sarlavha"]
];
export const studioCameras = [["auto", "Sahnaga mos"], ["wide", "Umumiy"], ["close", "Yaqin plan"], ["overhead", "Tepadan"], ["track", "Kuzatuv"]];
export const studioLooks = [["amber", "Oltin"], ["cyan", "Havorang"], ["rose", "Marjon"], ["lime", "Yashil"]];
const types = new Set(studioTypes.map(([id]) => id));
const cameras = new Set(studioCameras.map(([id]) => id));
const looks = new Set(studioLooks.map(([id]) => id));
const scalar = (value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : "";
const integer = value => typeof value === "number" && Number.isFinite(value);
const folded = value => value.toLowerCase().replace(/[ʻʼ‘’`]/g, "'");

function guessType(raw) {
  const display = folded(`${raw.on_screen_text || ""} ${raw.visual || ""}`);
  if (/asfalt|induktiv|magnit maydon|sensorli halqa/.test(display)) return "sensor";
  if (/detektor|boshqaruv.*(signal|quti)|signal.*boshqaruv/.test(display)) return "process";
  if (/svetofor.*(yashil|navbat)|yashil.*(chiroq|yonadi)/.test(display)) return "signal";
  if (/chorraha|to'xtash chizig'i/.test(display)) return "street";
  if (/taqqosla|diagramma|ustunli grafik/.test(display)) return "comparison";
  if (/xarita|marshrut/.test(display)) return "route";
  if (/vaqt chizig'i|xronologiya/.test(display)) return "timeline";
  if (/→|bosqich|jarayon|orqali uzat/.test(display)) return "process";
  return "title";
}

function guessCamera(value) {
  const text = folded(scalar(value, 250));
  if (/tepa|yuqoridan|qush/.test(text)) return "overhead";
  if (/yaqin plan|kesim/.test(text)) return "close";
  if (/kuzat|bo'ylab/.test(text)) return "track";
  if (/umumiy/.test(text)) return "wide";
  return "auto";
}

export function studioVisual(raw = {}) {
  const clean = Array.isArray(raw.items) ? raw.items.filter(item => item && typeof item === "object" && scalar(item.label, 40)).slice(0, 6) : [];
  const items = clean.map(item => ({ label: scalar(item.label, 40), detail: scalar(item.detail, 70), ...(integer(item.value) && Math.abs(item.value) <= 1e12 ? { value: item.value } : {}) }));
  if (!items.length && typeof raw.on_screen_text === "string" && raw.on_screen_text.includes("→")) {
    for (const part of raw.on_screen_text.split("→").slice(0, 6)) {
      const label = scalar(part, 40);
      if (label) items.push({ label, detail: "" });
    }
  }
  return {
    type: types.has(raw.type) ? raw.type : guessType(raw),
    look: looks.has(raw.look) ? raw.look : "amber",
    angle: cameras.has(raw.angle) ? raw.angle : guessCamera(raw.camera),
    headline: scalar(raw.headline || raw.on_screen_text, 82),
    visual: scalar(raw.visual, 440),
    direction: scalar(raw.direction || raw.camera, 260),
    phase: ["red", "green", "change"].includes(raw.phase) ? raw.phase : "red",
    items,
    unit: scalar(raw.unit, 10),
    assets: Array.isArray(raw.assets) ? raw.assets.map(x => scalar(x, 70)).filter(Boolean).slice(0, 12) : [],
    newAssets: Array.isArray(raw.newAssets || raw.new_assets) ? (raw.newAssets || raw.new_assets).map(x => scalar(x, 72)).filter(Boolean).slice(0, 12) : []
  };
}

export function parseStudioPlan(answer) {
  if (typeof answer !== "string" || answer.length > 600000) throw new Error("Reja hajmi juda katta yoki matn shaklida emas.");
  const source = looseJSON(answer);
  if (!Array.isArray(source?.scenes) || !source.scenes.length || source.scenes.length > 240) throw new Error("Rejada 1–240 ta sahna bo‘lishi kerak.");
  let end = 0;
  const scenes = source.scenes.map((row, index) => {
    const n = index + 1;
    const { start_sec: start, end_sec: next } = row || {};
    if (!integer(start) || !integer(next) || Math.abs(start - end) > .05 || next - start < .5 || next - start > 180 || next > 1800) {
      throw new Error(`${n}-sahna vaqti noto‘g‘ri. Vaqtlar 0 dan uzluksiz davom etishi va har sahna kamida 0,5 soniya bo‘lishi kerak.`);
    }
    const voiceover = scalar(row.voiceover, 1200);
    if (!voiceover) throw new Error(`${n}-sahnada voiceover matni yo‘q.`);
    const duration = Math.round((next - end) * 1000) / 1000;
    end = next;
    const visual = studioVisual(row);
    if (visual.type === "signal" && row.phase == null) visual.phase = "change";
    return { duration, voiceover, visual };
  });
  return { title: scalar(source.title, 120), opening: scalar(source.selected_opening, 500), duration: end, scenes };
}

export function studioCode(visual) {
  return `function scene(ctx, K) { K.studio(${JSON.stringify(studioVisual(visual))}); }`;
}

export function studioPrompt(P, language, style) {
  const subject = scalar(P.settings?.subject || P.name, 220) || "Video mavzusi";
  const seconds = Math.min(1800, Math.max(10, Math.round((Number(P.settings?.minutes) || 1) * 60)));
  const prior = (P.studioOpenings || []).slice(-5).map(entry => `- ${entry}`).join("\n");
  return `You are a YouTube director planning a finished video for the Turon Gold offline scene editor.
Topic: ${subject}
Narration and visible text language: ${language}. Exact duration: ${seconds} seconds. Aspect ratio: ${P.settings?.ratio || "16:9"}.
Look: ${style}. Keep the voiceover natural and specific. Treat factual claims and numbers carefully.
Propose three genuinely different openings, choose one, and build a visual story around it. Vary the framing, rhythm, and composition as the explanation develops.
${prior ? `Previous openings in this project. Choose a different approach:\n${prior}\n` : ""}
Choose a workable local renderer for every scene:
- street: real-time 3D intersection and approaching car; sensor: 3D road cutaway and wire loop; signal: 3D light changing during its assigned scene. Those three are for road topics.
- process: animated sequence of 2–5 ideas, with items [{"label":"...","detail":"..."}].
- comparison: horizontal bar animation with 2–5 labeled, verified numeric values, items [{"label":"...","value":12}], plus unit when relevant.
- route: animated schematic route, items in waypoint order; timeline: chronological stops with dates in label and event in detail.
- title: animated typography, a short visual hook or a short closing idea.
Alternate purposeful scene compositions. Use angle (auto, wide, close, overhead, track), look (amber, cyan, rose, lime), and phase (red, green, change, for signal). List requested specialty assets in new_assets.
Return one valid JSON object only, with title, opening_options, selected_opening and scenes. Every scene includes start_sec, end_sec, voiceover, type, angle, look, on_screen_text, visual, camera, assets, new_assets, and items when used. Start at 0 and end at ${seconds}; boundaries meet exactly. Aim for 5–10 seconds per scene with speech that fits its time. On-screen text should be short. Use no executable code.`;
}
