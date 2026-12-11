// Rasm uslublari kutubxonasi: shablonlardagi uslublar o'z nomi bilan (shablon nomi emas) + qo'shimchalar.
// src — builtin.json dagi shablon id (prompt o'shandan olinadi), prompt — to'g'ridan-to'g'ri matn.
export const STYLE_LIB = [
  { id: "flat", name: "Tekis vektor multfilm", desc: "Qalin qora kontur, tekis iliq ranglar, oddiy kulgili odamchalar", src: "d_history" },
  { id: "stick", name: "Stickman multfilm", desc: "Dumaloq oq boshli chiziqcha odamlar, toza kontur", src: "d_apoc" },
  { id: "explainer", name: "Tushuntiruvchi multfilm", desc: "Ofis, bank, do'kon — biznes va pul mavzulari uchun", src: "d_finance" },
  { id: "warm", name: "Iliq kino multfilm", desc: "Yumshoq kontur, batafsil iliq xonalar va ish joylari", src: "d_jobs" },
  { id: "doc", name: "Iliq hujjatli vektor", desc: "Kinodek yorug'lik, toza vektor, hujjatli film kayfiyati", src: "d_brand" },
  { id: "nature", name: "Tabiat va qadimiylik multfilmi", desc: "Savanna, g'or, gulxan — iliq tabiat manzaralari", src: "d_ancient" },
  { id: "dark", name: "Qorong'i yumorli komiks", desc: "Xira, atmosferali ko'chalar va zindonlar, qora hazil", src: "d_paint" },
  { id: "mystic", name: "Sirli minimalist komiks", desc: "Sokin, biroz sirli manzaralar, kam detal", src: "d_mind" },
  { id: "horror", name: "Qo'rqinchli grotesk", desc: "Xira kulrang-binafsha ranglar, vahimali chizma", src: "d_horror" },
  { id: "chalk", name: "Qora fonda bo'r chizma", desc: "Qop-qora fon, ingichka oq chiziqlar", src: "d_chalk" },
  { id: "meme", name: "Meme chizma", desc: "Oddiy qora chiziqlar, xira tekis ranglar (Wojak uslubi)", src: "d_wojak" },
  { id: "water", name: "Akvarel ertak kitobi", desc: "Qo'lda chizilgan kontur, yumshoq akvarel bo'yoq", src: "d_agarsen" },
  { id: "render3d", name: "Yorqin 3D render", desc: "Silliq yaltiroq yuzalar, yumshoq yorug'lik, oilaviy", src: "d_medical" },
  { id: "orient", name: "Sharqona tarixiy illyustratsiya", desc: "Moviy gumbazlar, madrasalar, chopon va do'ppi, oltin nur",
    prompt: "Rich 2D historical storybook illustration of Central Asia: warm golden light, detailed Uzbek architecture (blue-tiled domes, madrasas, caravanserais), traditional chapan robes and doppi caps, clean ink outlines with soft painted textures, cinematic composition" },
  { id: "film3d", name: "3D animatsion film", desc: "Katta ko'zli ifodali qahramonlar, kinodek chuqurlik",
    prompt: "3D animated feature film style: expressive stylized characters with big eyes, soft global illumination, rich colors, cinematic depth of field, warm storybook atmosphere" },
  { id: "kids3d", name: "Bolalar 3D multfilmi", desc: "Dumaloq do'stona qahramonlar, quvnoq yorqin ranglar",
    prompt: "bright 3D cartoon style for children: round friendly characters, big eyes, saturated cheerful colors, soft lighting, simple clean backgrounds" },
  { id: "photo", name: "Realistik foto", desc: "Haqiqiy fotosurat yoki film kadri, tabiiy yorug'lik",
    prompt: "Cinematic photorealistic photograph, authentic documentary film still, natural lighting, real textures and skin detail, shallow depth of field, period-accurate details" },
  { id: "oldphoto", name: "Eski oq-qora foto", desc: "Arxiv surati kabi, donador, oq-qora",
    prompt: "Authentic black-and-white archival photograph, film grain, soft focus edges, slightly faded contrast, period-accurate documentary photography" },
  { id: "anime", name: "Anime", desc: "Yapon animesi: toza chiziqlar, yorqin osmon, ifodali yuzlar",
    prompt: "2D anime film style: clean line art, cel shading, expressive faces, vivid painted skies and detailed backgrounds, cinematic anime movie quality" },
  { id: "paint", name: "Moybo'yoq rasm", desc: "Klassik moybo'yoq kartina, cho'tka izlari",
    prompt: "Classical oil painting: visible brush strokes, rich deep colors, dramatic chiaroscuro lighting, museum-quality historical painting composition" }
];

let BUILT = null;
async function builtin() {
  if (!BUILT) { try { const j = await (await fetch("./assets/story/builtin.json")).json(); BUILT = Array.isArray(j) ? j : j.templates; } catch { BUILT = []; } }
  return BUILT;
}
// Ro'yxat: {id, name, desc, prompt}
export async function styleList() {
  const b = await builtin();
  return STYLE_LIB.map(s => ({ id: s.id, name: s.name, desc: s.desc, prompt: s.prompt || b.find(x => x.id === s.src)?.customStyle || "" })).filter(s => s.prompt);
}
// Inglizcha emasligini taxmin qilish (o'zbekcha/ruscha bo'lsa AI o'giradi)
export const notEnglish = s => /[а-яёўқғҳ]/i.test(s) || /[a-z][ʻʼ'‘’`][a-z]/i.test(s) || /\b(va|bilan|rang|ranglar|uslub|uslubi|chizma|rasm|rasmlar|qora|oq|yorqin|qalin|odam|odamlar|kabi|bo'lsin|multfilm|eski|haqiqiy)\b/i.test(s);
