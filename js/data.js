// Shablonlar va yo'nalishlar katalogi (barqaror ID bilan).
export const TEMPLATES = [
  { id: "quiz", name: "Quiz", cover: "template-quiz", ready: true },
  { id: "monster", name: "Monster Size", cover: "template-monster", ready: true },
  { id: "cards", name: "Comparison", cover: "template-cards", ready: true },
  { id: "aistudio", name: "AI Animatsiya", cover: "template-aistudio", ready: true },
  { id: "stickman", name: "Stickman Story", cover: "template-stickman", ready: true },
  { id: "uzbek", name: "O'zbek", cover: "template-uzbek", ready: true }
];

export const TOPICS = {
  quiz: [
    { id: "car", name: "Mashina brendlari", cover: "quiz-car", hero: "hero-quiz-car",
      brief: "avtomobil brendlari, logotiplari, modellari va ularning kelib chiqishi haqida", image: "the car or car brand logo the question is about, centered, clean studio background" },
    { id: "flag", name: "Davlatlar bayroqlari", cover: "quiz-flag", hero: "hero-quiz-flag",
      brief: "davlat bayroqlarini tanish haqida (rasmda bayroq ko'rsatiladi, javob — davlat nomi)", image: "the national flag waving, full frame, bright daylight" },
    { id: "detective", name: "Detektiv quiz", cover: "quiz-detective", hero: "hero-quiz-detective",
      brief: "qisqa detektiv topishmoqlar: kim aybdor, nima yolg'on, mantiqiy jumboqlar", image: "a cinematic crime scene illustration that hints at the riddle, no text" },
    { id: "oddout", name: "Farqlisini toping", cover: "quiz-detective", hero: "hero-quiz-detective",
      brief: "bitta rasm ichidagi ko'p o'xshash obyektlardan bittasi boshqacha bo'lgan vizual topishmoqlar", image: "one wide puzzle board with a neat grid of repeated matching objects and exactly one visibly different object, no text" },
    { id: "football", name: "Futbol", cover: "quiz-football", hero: "hero-quiz-football",
      brief: "futbolchilar, klublar, chempionatlar va mashhur futbol voqealari haqida", image: "football stadium scene related to the question, dramatic lighting, no readable text" },
    { id: "logo", name: "Logoni top", cover: "quiz-logo", hero: "hero-quiz-logo",
      brief: "mashhur kompaniyalar va ilovalarning logotiplarini tanish haqida", image: "a stylized partially hidden logo silhouette on a clean background" },
    { id: "country", name: "Davlatni top", cover: "quiz-country", hero: "hero-quiz-country",
      brief: "mashhur joylar, binolar va tabiat orqali davlatni topish haqida", image: "a famous landmark of the country, wide shot, golden hour" },
    { id: "animal", name: "Hayvonni top", cover: "quiz-animal", hero: "hero-quiz-animal",
      brief: "hayvonlarni tashqi ko'rinishi, ovozi va qiziq faktlari orqali topish haqida", image: "close-up photo of the animal in its natural habitat" },
    { id: "compare", name: "Qaysi biri?", cover: "quiz-country", hero: "hero-quiz-country",
      brief: "ikki narsani taqqoslash: qaysi biri katta, baland, tez, qimmat yoki eski", image: "the item photographed in a fitting real environment" },
    { id: "yesno", name: "Ha yoki yo'q", cover: "quiz-funny", hero: "hero-quiz-funny",
      brief: "hayratlanarli faktlar: rostmi yoki yolg'onmi", image: "a photo illustrating the surprising fact" },
    { id: "funny", name: "Funny Quiz", cover: "quiz-funny", hero: "hero-quiz-funny",
      brief: "kulgili, kutilmagan va qiziqarli savollar, hazil aralash", image: "a funny cartoon illustration of the situation in the question" }
  ],
  aistudio: [
    { id: "explain", name: "Tushuntirish", cover: "aistudio-explain", hero: "hero-aistudio-explain" },
    { id: "whatif", name: "Agar…", cover: "aistudio-whatif", hero: "hero-aistudio-whatif" },
    { id: "history", name: "Tarix", cover: "aistudio-history", hero: "hero-aistudio-history" },
    { id: "science", name: "Ilm-fan", cover: "aistudio-science", hero: "hero-aistudio-science" }
  ],
  monster: [{ id: "creatures", name: "Maxluqlar", cover: "monster-creatures", hero: "hero-monster-creatures" }],
  explainer: [
    { id: "money", name: "Pul va moliya", cover: "explainer-money", hero: "hero-explainer-money" },
    { id: "habits", name: "Odatlar va intizom", cover: "explainer-habits", hero: "hero-explainer-habits" },
    { id: "psychology", name: "Psixologiya", cover: "explainer-psychology", hero: "hero-explainer-psychology" },
    { id: "howto", name: "Qanday qilib…", cover: "explainer-howto", hero: "hero-explainer-howto" },
    { id: "science", name: "Oddiy ilm", cover: "explainer-science", hero: "hero-explainer-science" }
  ],
  cards: [{ id: "levels", name: "Darajalar (har bir…)", cover: "cards-levels", hero: "hero-cards-levels" }, { id: "evo", name: "Evolyutsiya (yillar bo'yicha)", cover: "cards-evo", hero: "hero-cards-evo" }],
  // eski Animatsiya loyihalari ochilishi uchun qoldirilgan (yangi yaratishda ko'rinmaydi)
  anim: [
    { id: "tale", name: "Animatsion ertak", cover: "anim-tale", hero: "hero-anim-tale" },
    { id: "history", name: "Animatsion tarix", cover: "anim-history", hero: "hero-anim-history" },
    { id: "science", name: "Animatsion ilm-fan", cover: "anim-science", hero: "hero-anim-science" },
    { id: "kids", name: "Bolalar multfilmi", cover: "anim-kids", hero: "hero-anim-kids" }
  ],
  stickman: [
    { id: "history", name: "Tarix", cover: "stickman-history", hero: "hero-stickman-history" },
    { id: "business", name: "Biznes", cover: "stickman-business", hero: "hero-stickman-business" },
    { id: "survival", name: "Omon qolish", cover: "stickman-survival", hero: "hero-stickman-survival" },
    { id: "wojak", name: "Wojak Doomer", cover: "stickman-wojak", hero: "hero-stickman-wojak" },
    { id: "brands", name: "Brend tarixi", cover: "stickman-brands", hero: "hero-stickman-brands" },
    { id: "careers", name: "Kasblar va hayot", cover: "stickman-careers", hero: "hero-stickman-careers" },
    { id: "horror", name: "Horror", cover: "stickman-horror", hero: "hero-stickman-horror" }
  ],
  uzbek: [
    { id: "history", name: "Tarix", cover: "uzbek-history", hero: "hero-uzbek-history" },
    { id: "agarda", name: "Agarda sen", cover: "uzbek-agarda-sen", hero: "hero-uzbek-agarda-sen" }
  ]
};
export const cover = name => `./assets/covers/${name}.jpg`;
export const topicOf = (tpl, id) => (TOPICS[tpl] || []).find(t => t.id === id);

// Video tili (savollar, ovoz, matnlar). Ro'yxatda yo'g'ini "Boshqa til" orqali yozish mumkin.
export const LANGS = [
  ["uz", "O'zbekcha (lotin)", "Uzbek (Latin script)"], ["uz-Cyrl", "Ўзбекча (кирилл)", "Uzbek (Cyrillic script)"],
  ["kaa", "Qaraqalpaqsha", "Karakalpak"], ["kk", "Қазақша", "Kazakh"], ["ky", "Кыргызча", "Kyrgyz"], ["tg", "Тоҷикӣ", "Tajik"],
  ["tk", "Türkmençe", "Turkmen"], ["ru", "Русский", "Russian"], ["en", "English", "English"], ["de", "Deutsch", "German"],
  ["fr", "Français", "French"], ["pt", "Português", "Portuguese"], ["es", "Español", "Spanish"], ["tr", "Türkçe", "Turkish"],
  ["az", "Azərbaycanca", "Azerbaijani"], ["ar", "العربية", "Arabic"], ["fa", "فارسی", "Persian"], ["hi", "हिन्दी", "Hindi"],
  ["it", "Italiano", "Italian"], ["pl", "Polski", "Polish"], ["uk", "Українська", "Ukrainian"], ["zh", "中文", "Chinese"],
  ["ja", "日本語", "Japanese"], ["ko", "한국어", "Korean"], ["id", "Bahasa Indonesia", "Indonesian"]
];
export const langName = code => LANGS.find(l => l[0] === code)?.[2] || code; // AI uchun (inglizcha nom)
export const langLabel = code => LANGS.find(l => l[0] === code)?.[1] || code;
export const LANG_NAME = new Proxy({}, { get: (_, k) => langName(k) });

// Interfeys tillari
export const UI_LANGS = [["uz", "O'zbekcha", "uz"], ["ru", "Русский", "ru"], ["en", "English", "gb"], ["ky", "Кыргызча", "kg"], ["kk", "Қазақша", "kz"], ["tg", "Тоҷикӣ", "tj"], ["kaa", "Qaraqalpaqsha", "kaa"]];

// AI xizmatlari va standart modellar
export const PROVIDERS = [
  ["gemini", "Google Gemini", "Savollar, ovoz, rasm, logo topish", "https://aistudio.google.com/apikey"],
  ["openai", "OpenAI (ChatGPT)", "Savollar va rasm yaratish", "https://platform.openai.com/api-keys"],
  ["anthropic", "Anthropic Claude", "Savollar yozish", "https://console.anthropic.com/settings/keys"],
  ["azure", "Microsoft Azure (ovoz)", "Sardor va Madina — o'zbekcha ovozlar. Oyiga 500 000 belgi bepul", "https://portal.azure.com/#create/Microsoft.CognitiveServicesSpeechServices"],
  ["elevenlabs", "ElevenLabs", "Ovoz (keyingi bosqichda)", "https://elevenlabs.io/app/settings/api-keys"],
  ["pixabay", "Pixabay", "Bepul stok rasmlar", "https://pixabay.com/api/docs/"],
  ["pexels", "Pexels", "Bepul stok rasmlar", "https://www.pexels.com/api/"]
];

// FlowCraft'dagi Gemini ovozlari (namuna fayllari assets/voices/ ichida)
// Azure ovozlari "az:" bilan boshlanadi (Sozlamalar → API kalitlar → Microsoft Azure)
export const AZURE_VOICES = [
  ["az:uz-UZ-SardorNeural", "Sardor · o'zbek erkak (Azure)"], ["az:uz-UZ-MadinaNeural", "Madina · o'zbek ayol (Azure)"],
  ["az:ru-RU-DmitryNeural", "Dmitriy · rus erkak (Azure)"], ["az:ru-RU-SvetlanaNeural", "Svetlana · rus ayol (Azure)"],
  ["az:en-US-GuyNeural", "Guy · ingliz erkak (Azure)"], ["az:en-US-JennyNeural", "Jenny · ingliz ayol (Azure)"],
  ["az:tr-TR-AhmetNeural", "Ahmet · turk erkak (Azure)"], ["az:tr-TR-EmelNeural", "Emel · turk ayol (Azure)"],
  ["az:kk-KZ-DauletNeural", "Daulet · qozoq erkak (Azure)"], ["az:kk-KZ-AigulNeural", "Aigul · qozoq ayol (Azure)"]
];
export const VOICES = [...AZURE_VOICES,
  ["Kore", "Ayol · qat'iy"], ["Puck", "Erkak · quvnoq"], ["Charon", "Erkak · ma'lumot beruvchi"], ["Zephyr", "Ayol · yorqin"],
  ["Fenrir", "Erkak · hayajonli"], ["Leda", "Ayol · yosh"], ["Orus", "Erkak · qat'iy"], ["Aoede", "Ayol · yengil"],
  ["Callirrhoe", "Ayol · bosiq"], ["Autonoe", "Ayol · yorqin"], ["Enceladus", "Erkak · nafasli"], ["Iapetus", "Erkak · aniq"],
  ["Umbriel", "Erkak · bosiq"], ["Algieba", "Erkak · silliq"], ["Despina", "Ayol · silliq"], ["Erinome", "Ayol · aniq"],
  ["Algenib", "Erkak · bo'g'iq"], ["Rasalgethi", "Erkak · ma'lumot beruvchi"], ["Laomedeia", "Ayol · quvnoq"], ["Achernar", "Ayol · yumshoq"],
  ["Alnilam", "Erkak · qat'iy"], ["Schedar", "Erkak · tekis"], ["Gacrux", "Ayol · yetuk"], ["Pulcherrima", "Ayol · dadil"],
  ["Achird", "Erkak · do'stona"], ["Vindemiatrix", "Ayol · muloyim"], ["Sadachbia", "Erkak · jonli"],
  ["Sadaltager", "Erkak · bilimdon"], ["Sulafat", "Ayol · iliq"]
];
export const DEFAULT_MODELS = {
  textProvider: "gemini", text: "gemini-3.8-flash", openaiText: "gpt-4.1-mini", claudeText: "claude-sonnet-5-5",
  tts: "gemini-3.8-flash-tts", video: "veo-3.1-fast-generate-preview", imageProvider: "gemini", image: "gemini-3.1-flash-image", openaiImage: "gpt-image-1"
};
// Google yopgan eski modellar saqlangan bo'lsa, yangisiga almashtiriladi
const RETIRED = { "gemini-2.5-flash": "gemini-3.8-flash", "gemini-2.0-flash": "gemini-3.8-flash", "gemini-2.5-flash-preview-tts": "gemini-3.8-flash-tts", "gemini-2.5-flash-image": "gemini-3.1-flash-image", "gemini-2.5-flash-image-preview": "gemini-3.1-flash-image" };
export const models = s => { const m = { ...DEFAULT_MODELS, ...(s?.models || {}) }; for (const k of ["text", "tts", "image"]) if (RETIRED[m[k]]) m[k] = RETIRED[m[k]]; return m; };
// Tanlangan provayder bo'yicha matn so'rovi parametrlari
export function textModel(s) {
  const m = models(s);
  return m.textProvider === "openai" ? { provider: "openai", model: m.openaiText } : m.textProvider === "anthropic" ? { provider: "anthropic", model: m.claudeText } : { provider: "gemini", model: m.text };
}
export function imageModel(s) { const m = models(s); return m.imageProvider === "openai" ? { provider: "openai", model: m.openaiImage } : { provider: "gemini", model: m.image }; }
