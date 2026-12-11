// Tashqi AI orqali yozish (dasturning hamma joyida bir xil): ChatGPT, Claude, Gemini yoki nusxalash.
// Tugma bosilganda ko'rsatma nusxalanadi va o'sha AI ochiladi (ChatGPT va Claude'da chatga o'zi yoziladi).
// Javob qo'yilishi bilan apply() chaqiriladi — muvaffaqiyatli bo'lsa oyna o'zi yopiladi.
import { esc, icon, toast, copyText, modal } from "./ui.js";
import { t } from "./i18n.js";

export const AIS = [["chatgpt", "ChatGPT", "https://chatgpt.com/", q => "https://chatgpt.com/?q=" + q], ["claude", "Claude", "https://claude.ai/new", q => "https://claude.ai/new?q=" + q], ["gemini", "Gemini", "https://gemini.google.com/app", null]];

export function openAI(id, text) {
  copyText(text);
  const ai = AIS.find(x => x[0] === id); if (!ai) return;
  const q = encodeURIComponent(text), url = ai[3] && q.length < 14000 ? ai[3](q) : ai[2];
  (turon.shell.openApp || turon.shell.open)(url); if (url === ai[2]) toast(`${ai[1]} ochildi — chatga ${turon.platform === "mobile" ? "bosib turib «Qo'yish»" : "Ctrl+V"} bilan qo'ying`);
}
// Belgilar (sodda vektor): ChatGPT — yashil tugun, Claude — to'q sariq yulduz, Gemini — ko'k-binafsha yulduzcha
const AI_LOGO = {
  chatgpt: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5M5.6 5.6l3.5 3.5M14.9 14.9l3.5 3.5M5.6 18.4l3.5-3.5M14.9 9.1l3.5-3.5"/></svg>',
  claude: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2l1.6 7.1L20 6l-4.3 5.3L22 12l-6.3 1.1L20 18l-6.4-3.1L12 22l-1.6-7.1L4 18l4.3-4.9L2 12l6.3-.7L4 6l6.4 3.1z"/></svg>',
  gemini: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2c.6 5.4 4.6 9.4 10 10-5.4.6-9.4 4.6-10 10-.6-5.4-4.6-9.4-10-10 5.4-.6 9.4-4.6 10-10z"/></svg>'
};
export const aiButtonsHtml = () => `<div class="pw-ais">${AIS.map(([id, name]) => `<button class="pw-ai ${id}" data-ai="${id}"><i class="pw-dot">${AI_LOGO[id] || name[0]}</i>${name}</button>`).join("")}<button class="pw-ai copy" data-ai="copy">${icon("copy")} Nusxalash</button></div>`;

// blocks: [{ label, text }] (bitta bo'lsa tanlov ko'rinmaydi). apply(answer) → son yoki true (muvaffaqiyat), aks holda xato matni.
export async function externalAI({ title = "Tashqi AI orqali", intro = "", blocks, placeholder = "AI javobini shu yerga qo'ying (Ctrl+V) — o'zi qo'llanadi", apply, done }) {
  let part = 0;
  const v = await modal(`<h3>${esc(title)}</h3><p class="muted">${intro || "AI'ni tanlang — ko'rsatma nusxalanadi va o'sha AI (ilovasi yoki sayti) ochiladi. Javobni pastga qo'ying — o'zi qo'llanadi."}</p>
    ${blocks.length > 1 ? `<div class="seg" id="xaPart" style="margin-bottom:8px">${blocks.map((b, k) => `<button data-p="${k}" class="${k ? "" : "on"}">${esc(b.label)}</button>`).join("")}</div>` : ""}
    ${aiButtonsHtml()}<textarea class="input" id="xaIn" rows="7" placeholder="${esc(placeholder)}"></textarea><div class="err-msg" id="xaErr"></div>`,
    [{ v: "cancel", l: t("Yopish"), cls: "ghost" }, { v: "apply", l: "Qo'llash", cls: "gold" }],
    { mount: cc => {
        cc.addEventListener("click", ev => {
          const p = ev.target.closest("#xaPart button"); if (p) { part = +p.dataset.p; cc.querySelectorAll("#xaPart button").forEach(b => b.classList.toggle("on", b === p)); return; }
          const a = ev.target.closest("[data-ai]"); if (!a) return;
          if (a.dataset.ai === "copy") copyText(blocks[part].text); else openAI(a.dataset.ai, blocks[part].text);
        });
        const ta = cc.querySelector("#xaIn");
        ta.addEventListener("paste", () => setTimeout(() => {
          let r; try { r = apply(ta.value); } catch (er) { r = er.message || String(er); }
          if (r === true || typeof r === "number" && r > 0) { ta.value = ""; cc.querySelector("#xaErr").textContent = ""; toast(typeof r === "number" ? `${r} ta qo'llandi` : "Qo'llandi"); if (!done || done()) cc.querySelector('[data-mv="cancel"]')?.click(); }
          else cc.querySelector("#xaErr").textContent = typeof r === "string" ? r : "Javobni o'qib bo'lmadi. AI'dan aynan so'ralgan formatda javob bering.";
        }, 30));
      },
      validate: (vv, cc) => {
        if (vv !== "apply") return true; const ta = cc.querySelector("#xaIn"); if (!ta.value.trim()) return true;
        let r; try { r = apply(ta.value); } catch (er) { r = er.message || String(er); }
        if (r === true || typeof r === "number" && r > 0) { toast(typeof r === "number" ? `${r} ta qo'llandi` : "Qo'llandi"); return true; }
        cc.querySelector("#xaErr").textContent = typeof r === "string" ? r : "Javobni o'qib bo'lmadi."; return false;
      } });
  return v;
}

// AI javobidagi JSON'ni bardoshli o'qish: nusxalashda qo'shiladigan HTML belgilar (&#x20;), markdown "\"lari,
// ``` bloklari, “aqlli” qo'shtirnoqlar va oxirgi vergullar tozalanadi.
export function looseJSON(txt) {
  let s = String(txt || "")
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d))
    .replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/```[a-z]*\s*/gi, "").replace(/[\u201C\u201D\u201E\u2033]/g, '"').replace(/\u00A0/g, " ")
    .replace(/\\[ \t]*(\r?\n)/g, "$1")                          // markdown qator oxiridagi "\"
    .replace(/\\([\[\]{}()_*#+\-.!>|~`])/g, "$1");              // markdown qochirishlari (JSON'nikiga tegmaydi)
  const a = s.search(/[\[{]/); if (a < 0) throw new Error("Javobda JSON topilmadi");
  const close = s[a] === "[" ? "]" : "}", b = s.lastIndexOf(close);
  s = s.slice(a, b + 1);
  try { return JSON.parse(s); } catch {}
  try { return JSON.parse(s.replace(/,\s*([\]}])/g, "$1")); } catch {}
  try { return JSON.parse(fixStrings(s).replace(/,\s*([\]}])/g, "$1")); }
  catch (e) { throw new Error("AI javobini o'qib bo'lmadi. Javobni to'liq, o'zgartirmasdan qo'ying. (" + e.message + ")"); }
}
// Satr ichidagi "xom" belgilarni JSON qoidasiga keltirish: AI kod yozganda satr ichida haqiqiy qator ko'chishi,
// tab yoki noto'g'ri qochirish (\' \$) qoldiradi — JSON.parse buni qabul qilmaydi.
export function fixStrings(s) {
  let out = "", inStr = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (!inStr) { if (c === '"') inStr = true; out += c; continue; }
    if (c === "\\") { const n = s[i + 1]; if (n === undefined) break; if ('"\\/bfnrtu'.includes(n)) { out += c + n; i++; } else { out += n === "\n" ? "\\n" : n; i++; } continue; }
    if (c === '"') { inStr = false; out += c; continue; }
    out += c === "\n" ? "\\n" : c === "\r" ? "" : c === "\t" ? "\\t" : c < " " ? " " : c;
  }
  return out;
}
// JS satr/izoh ichidagi qavslarni hisobga olmay, "{" dan unga mos "}" gacha (topilmasa -1)
export function matchBrace(s, open) {
  let depth = 0, q = null;
  for (let i = open; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === "`") { q = c; continue; }
    if (c === "/" && s[i + 1] === "/") { const e = s.indexOf("\n", i); if (e < 0) return -1; i = e; continue; }
    if (c === "/" && s[i + 1] === "*") { const e = s.indexOf("*/", i + 2); if (e < 0) return -1; i = e + 1; continue; }
    if (c === "{") depth++; else if (c === "}" && --depth === 0) return i;
  }
  return -1;
}
