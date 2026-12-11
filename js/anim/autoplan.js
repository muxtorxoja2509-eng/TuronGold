// AI Animatsiya — internetsiz avtomatik sahna rejasi (2026-12-01).
// Har bir gap uchun AI'siz: gapdagi so'zlar (o'zbek, rus, ingliz) bo'yicha andoza (K.tpl), buyum, raqam va sarlavha tanlanadi.
// Natija — oddiy sahna kodi: function scene(ctx, K) { K.tpl("number", {...}); } — keyin uni qo'lda yoki AI bilan yaxshilash mumkin.

const norm = s => String(s || "").toLowerCase().replace(/[ʻʼ’‘`´]/g, "'").replace(/\s+/g, " ").trim();
// buyumlar: kalit so'z (o'zak) → ikonka nomi (kit-pro K.icon yoki eski K.prop)
const ICON_WORDS = [
  ["router", /router|marshrutizator|wi-?fi|vay-?fay|роутер/], ["wifi", /internet|signal|tarmoq|to'lqin|elektromagnit|radio|интернет|сигнал|волн|network|wave/], ["phone", /telefon|smartfon|phone|телефон|смартфон|mobil/],
  ["laptop", /kompyuter|noutbuk|laptop|computer|компьютер|ноутбук/], ["wall", /devor|g'isht|wall|стен/], ["microwave", /mikroto'lqin|pech|microwave|микроволн/],
  ["truck", /yuk mashina|truck|грузовик|fura/], ["car", /mashina|avtomobil|car\b|машин|авто/], ["house", /\buy\b|uyingiz|uyda|uylar|xonadon|house|home|дом/],
  ["earth", /dunyo|yer\b|sayyora|planeta|world|earth|земл|мир/], ["tower", /minora|antenna|tower|вышк|антенн/], ["person", /odam|inson|kishi|olim|person|people|человек|люд/],
  ["table", /stol|table|стол/], ["chip", /chip|protsessor|processor|чип|процессор/], ["coin", /pul|dollar|so'm|narx|kredit|qarz|bank|omonat|maosh|jamg'ar|money|price|credit|debt|деньг|цен|доллар|кредит|долг/],
  ["clock", /vaqt|soat|daqiqa|time|minute|время|час/], ["bulb", /g'oya|fikr|idea|идея|chiroq/], ["book", /kitob|tarix|book|history|книг|истори/],
  ["rocket", /raketa|kosmos|rocket|space|ракет|космос/], ["heart", /yurak|sog'liq|heart|health|сердц|здоров/], ["tree", /daraxt|o'rmon|tree|forest|дерев|лес/],
  ["mountain", /tog'|mountain|гор\b/], ["plane", /samolyot|plane|самолет/], ["cloud", /bulut|cloud|облак/], ["bolt", /\btok\b|elektr(?!omagnit)|energiya|chaqmoq|electric|energy|энерг/],
  ["signal", /tezlik|speed|скорост/]
];
const STOP = new Set("shuning oxirigacha bitta ichidagi qolsangiz atigi umuman birinchi keyin avval doim hatto va bilan uchun lekin ammo esa bu shu u ular siz biz men sen bir har hamma juda eng ham yoki agar chunki kabi xuddi faqat yana endi hozir bugun qanday qilib nega nima qayer qachon bo'ladi bo'lsa bo'lib edi emas yo'q bor ekan deb degan ning dan ga da the a an and or of to in on at is are was were it this that for with but и в на с по что это как не".split(" "));
const UNITS = /^(milliard|million|mln|mlrd|ming|trillion|km|metr|m|kg|tonna|soniya|sekund|daqiqa|soat|yil|kun|gigagers|ghz|mbit|mb|gb|so'm|dollar|\$|foiz|marta|ta)/;
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

function iconsIn(t) {
  const found = [];
  for (const [name, re] of ICON_WORDS) { const m = re.exec(t); if (m) found.push([m.index, name]); }
  return found.sort((a, b) => a[0] - b[0]).map(x => x[1]).filter((v, i, a) => a.indexOf(v) === i);
}
// sarlavha: 2–3 ta eng mazmunli so'z (gapdagi tartibda), eng uzuni — sariq
function headline(text, max = 3) {
  const words = String(text).replace(/[«»"“”().,!?:;—–]/g, " ").split(/\s+/).filter(Boolean);
  // ball: ot va kalit so'zlar yuqori, fe'l qo'shimchalari (-di, -gan, -ib, -sangiz, -ishini…) past
  const VERB = /(adi|aydi|ydi|di|moqda|yapti|gan|ib|sa|sangiz|siz|ishini|ishi|maydi|madi|ladi|ing|ingiz|asiz|ysiz|ish)$/, CASE = /(ning|ni|ga|da|dan|ka|ta)$/;
  const scored = words.map((w, i) => { const n = norm(w); if (STOP.has(n) || n.length < 3) return { w, i, s: -1 };
    let s = Math.min(n.length, 9) + (/\d/.test(n) ? 8 : 0) + (ICON_WORDS.some(([, re]) => re.test(n)) ? 5 : 0);
    if (VERB.test(n)) s -= 6; else if (CASE.test(n)) s -= 1; return { w, i, s }; }).filter(x => x.s > 0);
  const pick = scored.sort((a, b) => b.s - a.s).slice(0, max).sort((a, b) => a.i - b.i).map(x => x.w);
  if (!pick.length) return { title: cap(words.slice(0, 3).join(" ")), hi: [] };
  const title = cap(pick.join(" ")), hi = [pick.reduce((a, b) => (b.length > a.length ? b : a))];
  return { title, hi };
}
// gapdagi raqamlar (birligi bilan): "2,4 milliard" → { value: 2.4, dec: 1, unit: "milliard" }
function numbersIn(text) {
  const out = [], re = /(-?\d+(?:[.,]\d+)?)\s*([^\s.,!?]*)/g; let m;
  while ((m = re.exec(text))) { const raw = m[1].replace(",", "."), unit = norm(m[2]); out.push({ value: +raw, dec: (raw.split(".")[1] || "").length, unit: UNITS.test(unit) ? m[2] : "", rawUnit: unit }); }
  return out;
}

// i — gap tartibi, total — jami gaplar. Qaytaradi { tpl, p, sfx }
export function planShot(text, i = 0, total = 1) {
  const t = norm(text), h = headline(text), icons = iconsIn(t), nums = numbersIn(text), v = i % 3;
  const base = { title: h.title, hi: h.hi, v };
  const ic = icons[0], ic2 = icons[1];
  // 1) chaqiriq
  if (/izoh|obuna|\blayk|comment|subscribe|\blike\b|подпиш|коммент|лайк/.test(t))
    return { tpl: "cta", p: { ...base, label: /obuna|subscribe|подпиш/.test(t) ? "Obuna bo'ling" : "Izohda yozing", icon: ic || "phone" }, sfx: [{ t: .2, id: "pop" }, { t: .9, id: "ding" }] };
  // 2) yil
  const yr = /\b(1[5-9]\d\d|20\d\d)\s*-?\s*(yil|год|year)?/.exec(t);
  if (yr && (yr[2] || nums.length === 1)) return { tpl: "year", p: { year: yr[1], title: h.title.replace(yr[1], "").replace(/-?yil\w*/i, "").trim() || h.title, icon: ic && ic !== "person" ? ic : "book" }, sfx: [{ t: .1, id: "whoosh" }, { t: 1.5, id: "ding" }] };
  // 3) foiz
  const pc = /(-?\d+(?:[.,]\d+)?)\s*(%|foiz|процент|percent)/.exec(t);
  if (pc) { let val = +pc[1].replace(",", "."); if (val > 0 && /kamay|tushir|pasay|yo'qot|yut|qisqar|less|drop|lower|сниж|пада|уменьш/.test(t)) val = -val;
    return { tpl: "percent", p: { ...base, value: val, icon: ic, label: ic2 ? null : null }, sfx: [{ t: .3, id: "tick" }, { t: 1.8, id: val < 0 ? "impact" : "ding" }] }; }
  // 4) savol
  if (/\?\s*$/.test(text.trim()) || /^(nega|nima uchun|qanday qilib|qayer|qachon|why|how|почему|как|зачем)/.test(t))
    return { tpl: icons.length >= 1 && /qurilma|signal|yuzlab|minglab|devices/.test(t) ? "network" : "question", p: { ...base, icon: ic, ask: true }, sfx: [{ t: .4, id: "pop" }] };
  // 4b) raqamli ma'lumot (0 va 1, kod) → bitlar oqimi
  if (/0 va 1|nol va bir|ikkilik|binary|двоичн|kod bo'lib/.test(t))
    return { tpl: "process", p: { ...base, icon: icons.includes("router") ? "router" : "chip", icon2: icons.includes("phone") ? "phone" : ic2 || "laptop", bits: true }, sfx: [{ t: .3, id: "type" }] };
  // 5) solishtirish (ikki raqam yoki ikki buyum + qiyos so'zi)
  const cmpWord = /barobar|qaraganda|nisbatan|\bvs\b|esa\b|aksincha|farq|yoki|than|compared|чем|раза|или/.test(t);
  if (nums.length >= 2 && cmpWord || (icons.length >= 2 && /qaraganda|nisbatan|\bvs\b|farq|than|чем/.test(t))) {
    const [a, b] = nums.length >= 2 ? nums : [{}, {}];
    return { tpl: "compare", p: { ...base, a: { icon: ic || "signal", value: a.value != null ? String(a.value).replace(".", ",") + (a.unit ? " " + a.unit : "") : "", label: "" }, b: { icon: ic2 || ic || "signal", value: b.value != null ? String(b.value).replace(".", ",") + (b.unit ? " " + b.unit : "") : "", label: "" } }, sfx: [{ t: .2, id: "pop" }, { t: .7, id: "pop" }, { t: 1.1, id: "impact" }] };
  }
  // 6) raqam (birligi bilan)
  const big = nums.find(n => n.unit) || (nums.length === 1 ? nums[0] : null);
  if (big) return { tpl: "number", p: { ...base, value: big.value, dec: big.dec, unit: big.unit || "", icon: ic }, sfx: [{ t: .3, id: "tick" }, { t: 2, id: "ding" }] };
  // 7) ko'plik → tarmoq
  if (/yuzlab|minglab|millionlab|milliardlab|ko'p qurilma|hammasi|hundreds|thousands|millions|сотни|тысяч|миллион/.test(t))
    return { tpl: icons.includes("router") || icons.includes("wifi") ? "network" : "hook", p: { ...base, icon: ic || "earth", items: icons.filter(x => x !== ic).length ? icons.filter(x => x !== ic) : null }, sfx: [{ t: .3, id: "whoosh" }] };
  // 8) jarayon: ikki buyum + harakat fe'li
  if (icons.length >= 2 && /o'tib|yubor|uzat|kelad|ulayd|aylantir|otad|boradi|send|transfer|передает|отправ|проход/.test(t))
    return { tpl: "process", p: { ...base, icon: icons.find(x => x !== "wall") || ic, icon2: icons.filter(x => x !== "wall")[1] || "phone", mid: icons.includes("wall") ? "wall" : null, bits: /0 va 1|kod|raqam|ma'lumot|data|данн/.test(t) }, sfx: [{ t: .3, id: "whoosh" }] };
  // 9) salbiy / ijobiy
  if (/xavf|yomon|xato|kuchsiz|yutib|buzil|zarar|muammo|to'siq|sig'maydi|danger|bad|wrong|опас|плох|ошиб/.test(t))
    return { tpl: icons.length >= 2 ? "process" : "warning", p: { ...base, icon: ic, icon2: ic2, mid: icons.includes("wall") ? "wall" : null, weak: true, color: "bad" }, sfx: [{ t: .6, id: "impact" }] };
  if (/eng yaxshi|yechim|to'g'ri|foydali|tavsiya|maslahat|best|solution|tip|лучш|решени|совет/.test(t))
    return { tpl: "success", p: { ...base, icon: ic || "check" }, sfx: [{ t: .8, id: "chime" }] };
  // 10) to'lqin / ilm
  if (/to'lqin|chastota|tebran|wave|frequen|волн|частот/.test(t))
    return { tpl: "wave", p: { ...base, freq: 3, freq2: /qisqa|tez|yuqori|short|high/.test(t) ? 7 : null, icon: ic }, sfx: [{ t: .2, id: "swoosh" }] };
  // 11) birinchi gap — kirish, qolganlari — buyumga e'tibor (joylashuv almashinib turadi)
  if (i === 0) return { tpl: "hook", p: { ...base, icon: ic || "earth", icon2: ic2 }, sfx: [{ t: .2, id: "whoosh" }] };
  return { tpl: "focus", p: { ...base, icon: ic || ["bulb", "earth", "book", "rocket"][i % 4], icon2: ic2, color: ["accent", "gold", "accent"][v], label: null }, sfx: [{ t: .1, id: "pop" }] };
}
const codeFor = (tpl, p) => { const clean = Object.fromEntries(Object.entries(p).filter(([, v]) => v != null && v !== "")); return `function scene(ctx, K) {\n  K.tpl(${JSON.stringify(tpl)}, ${JSON.stringify(clean)});\n}`; };
// Qahramonli sahnalar: gapdagi hissiyot → qahramon ifodasi, kalit so'z yozuvi (uslub ranglari va qahramon turi qafasda qo'llanadi)
const MOOD_WORDS = [["cry", /yig'la|ko'z yosh|плак|\bcry/], ["laugh", /kul(di|ib|gi|asan|amiz|ish)|hazil|смех|смея|laugh|funny/],
  ["shock", /voy|nahotki|dahshat|hayron|shok|kutilmagan|birdan|to'satdan|шок|вдруг|внезапно|shock|sudden/], ["angry", /jahl|g'azab|achchiq|jiddiy|baqir|urish|злой|злит|серд|angry|shout/],
  ["worried", /qo'rq|xavotir|tashvish|uyal|hayajon|qiynal|страх|боя|волну|nervous|afraid|worr/], ["sad", /xafa|g'amgin|afsus|sog'in|yolg'iz|og'ir|грус|жаль|\bsad\b|lonely/],
  ["sleepy", /uxla|charcha|zerik|esna|устал|скуч|sleep|tired|bored/], ["love", /sevgi|sevib|sevad|yaxshi ko'r|muhabbat|люб|\blove/],
  ["happy", /xursand|quvon|zo'r|ajoyib|baxt|mamnun|yoqdi|рад|счаст|отлично|happy|great|glad/], ["think", /o'yla|esla|tasavvur|balki|думa|предста|think|imagine|remember/],
  ["smirk", /ayyor|hiyla|aslida|хитр|секрет|actually|secret/]];
const ACC_WORDS = [["glasses", /o'qituvchi|ustoz|domla|muallim|olim|учител|teacher|professor/], ["bow", /\bqiz|singl|opa|\bona|onang|buvi|девоч|мама|girl|\bmom/],
  ["mustache", /dada|\bota|otang|bobo|amaki|папа|дед|\bdad|grandpa/], ["cap", /bola|o'quvchi|sinfdosh|do'st|мальчик|ученик|\bboy|\bkid|friend/]];
const EMOTE = { worried: "sweat", angry: "anger", love: "heart", sleepy: "zz", shock: "!" };
export function planMinimal(text, i = 0) {
  const raw = String(text || "").trim(), t = norm(raw), h = headline(raw, 3), icons = iconsIn(t).filter(x => x !== "person"), nums = numbersIn(raw);
  const mm = MOOD_WORDS.find(([, re]) => re.test(t)), mood = mm ? mm[0] : ["neutral", "smirk", "neutral", "happy"][i % 4];
  const acc = (ACC_WORDS.find(([, re]) => re.test(t)) || [])[0], label = h.title;
  const glyph = /["«“']([a-zа-яё0-9])["»”']/i.exec(raw), yr = /\b(1[5-9]\d\d|20\d\d)\b/.exec(t);
  if (glyph) return { tpl: "letter", p: { char: glyph[1], label, mood: mood === "neutral" ? "think" : mood }, sfx: [{ t: .1, id: "pop" }] };
  if (/rasm|surat|albom|foto|фото|альбом|photo|picture/.test(t) || yr) return { tpl: "photo", p: { label, caption: yr ? yr[1] + "-yil" : null, people: 10, highlight: 3, mood: mood === "neutral" ? "smirk" : mood }, sfx: [{ t: .1, id: "whoosh" }, { t: .9, id: "pop" }] };
  if (/dedi|deydi|so'radi|javob ber|gapir|сказал|спросил|ответил|\bsaid|asked/.test(t)) return { tpl: "duo", p: { label, a: { mood: "neutral", acc: "cap" }, b: { mood: mood === "neutral" ? "smirk" : mood, acc: acc && acc !== "cap" ? acc : "glasses" }, talk: "b" }, sfx: [{ t: .2, id: "pop" }] };
  if (mood === "shock" || (/!$/.test(raw) && i % 2)) return { tpl: "reveal", p: { label, before: "neutral", mood: mood === "shock" ? "shock" : "happy", at: .6 }, sfx: [{ t: .6, id: "impact" }] };
  if (/\?$/.test(raw) || (mm && mood === "think")) return { tpl: "thought", p: { mood: "think", icon: icons[0] || null, text: icons[0] ? null : nums[0] ? String(nums[0].value).replace(".", ",") + (nums[0].unit ? " " + nums[0].unit : "") : null, label, acc }, sfx: [{ t: .4, id: "pop" }] };
  return { tpl: "face", emo: !!mm, p: { mood, label, icon: icons[0] || null, emote: EMOTE[mood] || null, acc, look: [[0, 0], [.6, -.3], [-.6, -.2]][i % 3] }, sfx: [{ t: .1, id: "pop" }] };
}
export const TPL_CYCLE_MIN = ["face", "thought", "reveal", "duo", "photo", "letter"];
// force — andoza nomini majburlash ("Boshqa andoza" tugmasi); mode — "mix": qahramonli uslub (qahramon sahnalari + buyumli sahnalar aralash)
export function planCode(text, i, total, force, mode) {
  if (mode === "mix") { const r = planMinimal(text, i);
    const pro = planShot(text, i, total), plain = ["focus", "hook"].includes(pro.tpl);   // buyum/raqam/jarayon aniq bo'lsa — buyumli sahna
    if (force ? TPL_CYCLE_MIN.includes(force) : (r.tpl !== "face" || r.emo || (plain && i % 2 === 0))) { const name = force || r.tpl; return { code: codeFor(name, r.p), sfx: r.sfx, tpl: name }; } }
  const { tpl, p, sfx } = planShot(text, i, total), name = force || tpl;
  const fallback = { hook: "earth", focus: "bulb", process: "router", warning: "cross", success: "check", cta: "phone" }[name];
  return { code: codeFor(name, { ...p, icon: p.icon || p.a?.icon || fallback }), sfx, tpl: name };
}
// "Boshqa andoza" tugmasi uchun: shu gapga mos keladigan keyingi variant
export const TPL_CYCLE = ["focus", "hook", "process", "number", "wave", "warning", "success", "question", "network"];
