// Interfeys tarjimalari. Kalit — o'zbekcha matn. Topilmasa o'zbekchasi ko'rsatiladi.
// Tartib: ru, en, ky, kk, tg, kaa
const D = `
Bosh sahifa|Главная|Home|Башкы бет|Басты бет|Саҳифаи асосӣ|Bas bet
Loyihalarim|Мои проекты|My projects|Менин долбоорлорум|Менің жобаларым|Лоиҳаҳои ман|Joybarlarım
Yaratish|Создать|Create|Түзүү|Жасау|Сохтан|Jaratıw
Darsliklar|Уроки|Tutorials|Сабактар|Сабақтар|Дарсҳо|Sabaqlar
Sozlamalar|Настройки|Settings|Жөндөөлөр|Баптаулар|Танзимот|Sazlawlar
Shablonlar|Шаблоны|Templates|Шаблондор|Үлгілер|Қолабҳо|Úlgiler
Oxirgi loyihalar|Последние проекты|Recent projects|Акыркы долбоорлор|Соңғы жобалар|Лоиҳаҳои охирин|Sońǵı joybarlar
Hammasi|Все|All|Баары|Барлығы|Ҳама|Barlıǵı
Qo'llash|Применить|Apply|Колдонуу|Қолдану|Истифода|Qollanıw
Tez orada|Скоро|Soon|Жакында|Жақында|Ба наздикӣ|Tez arada
yo'nalish|направлений|topics|багыт|бағыт|самт|baǵdar
Shablonni tanlang|Выберите шаблон|Choose a template|Шаблонду тандаңыз|Үлгіні таңдаңыз|Қолабро интихоб кунед|Úlgini saylań
Hali loyiha yo'q|Проектов пока нет|No projects yet|Азырынча долбоор жок|Әзірге жоба жоқ|Ҳоло лоиҳа нест|Házirshe joybar joq
Shablonni tanlab birinchi videongizni yarating.|Выберите шаблон и создайте первое видео.|Pick a template and make your first video.|Шаблон тандап, биринчи видеоңузду түзүңүз.|Үлгіні таңдап, алғашқы бейнеңізді жасаңыз.|Қолабро интихоб карда, аввалин видеоро созед.|Úlgini saylap, birinshi videońızdı jaratıń.
Yangi loyiha|Новый проект|New project|Жаңы долбоор|Жаңа жоба|Лоиҳаи нав|Jańa joybar
Avtomatik saqlanadi|Сохраняется автоматически|Saved automatically|Автоматтык сакталат|Автоматты сақталады|Худкор нигоҳ дошта мешавад|Avtomat saqlanadı
Loyihalar|Проекты|Projects|Долбоорлор|Жобалар|Лоиҳаҳо|Joybarlar
Sozlash|Настройка|Setup|Жөндөө|Баптау|Танзим|Sazlaw
Savollar|Вопросы|Questions|Суроолор|Сұрақтар|Саволҳо|Sorawlar
Ovoz|Голос|Voice|Үн|Дауыс|Овоз|Dawıs
Studio|Студия|Studio|Студия|Студия|Студия|Studiya
Davom etish|Далее|Continue|Улантуу|Жалғастыру|Идома|Dawam etiw
Orqaga|Назад|Back|Артка|Артқа|Бозгашт|Artqa
Saqlandi|Сохранено|Saved|Сакталды|Сақталды|Нигоҳ дошта шуд|Saqlandı
Saqlanmoqda…|Сохранение…|Saving…|Сакталууда…|Сақталуда…|Нигоҳ дошта мешавад…|Saqlanbaqta…
Eksport|Экспорт|Export|Экспорт|Экспорт|Содирот|Eksport
API kalitlar|API-ключи|API keys|API ачкычтар|API кілттер|Калидҳои API|API giltler
AI modellari|Модели ИИ|AI models|ИИ моделдери|ЖИ модельдері|Моделҳои ЗС|JI modelleri
Dizayn|Дизайн|Design|Дизайн|Дизайн|Тарҳ|Dizayn
Interfeys tili|Язык интерфейса|Interface language|Интерфейс тили|Интерфейс тілі|Забони интерфейс|Interfeys tili
Yangilanish|Обновление|Updates|Жаңыртуу|Жаңарту|Навсозӣ|Jańalanıw
Dastur haqida|О программе|About|Программа жөнүндө|Бағдарлама туралы|Дар бораи барнома|Baǵdarlama haqqında
Qo'shish|Добавить|Add|Кошуу|Қосу|Илова|Qosıw
Tekshirish|Проверить|Check|Текшерүү|Тексеру|Санҷиш|Tekseriw
Ishlaydi|Работает|Works|Иштейт|Жұмыс істейді|Кор мекунад|Isleydi
Yaroqsiz|Недействителен|Invalid|Жараксыз|Жарамсыз|Беэътибор|Jaramsız
Tekshirilmagan|Не проверен|Not checked|Текшерилген эмес|Тексерілмеген|Санҷида нашуд|Tekserilmegen
Bepul kalit olish|Получить ключ|Get a key|Ачкыч алуу|Кілт алу|Гирифтани калид|Gilt alıw
Saqlash|Сохранить|Save|Сактоо|Сақтау|Нигоҳ доштан|Saqlaw
Tungi|Тёмный|Dark|Түнкү|Түнгі|Шаб|Túngi
Kunduzgi|Светлый|Light|Күндүзгү|Күндізгі|Рӯз|Kúndizgi
Rejim|Режим|Mode|Режим|Режим|Ҳолат|Rejim
Loyiha nomi|Название проекта|Project name|Долбоордун аты|Жоба атауы|Номи лоиҳа|Joybar atı
Savollar soni|Количество вопросов|Number of questions|Суроолордун саны|Сұрақтар саны|Шумораи саволҳо|Sorawlar sanı
Video formati|Формат видео|Video format|Видео форматы|Бейне пішімі|Формати видео|Video formatı
Video tili|Язык видео|Video language|Видео тили|Бейне тілі|Забони видео|Video tili
Boshqa til|Другой язык|Other language|Башка тил|Басқа тіл|Забони дигар|Basqa til
Boshidagi huk|Хук в начале|Opening hook|Башындагы хук|Басындағы хук|Хук дар оғоз|Basındaǵı huk
Boshqa variant|Другой вариант|Another variant|Башка вариант|Басқа нұсқа|Варианти дигар|Basqa variant
Savollarni yaratish|Создать вопросы|Generate questions|Суроолорду түзүү|Сұрақтарды жасау|Сохтани саволҳо|Sorawlardı jaratıw
Savol qo'shish|Добавить вопрос|Add question|Суроо кошуу|Сұрақ қосу|Илова кардани савол|Soraw qosıw
Rasm qo'shish|Добавить фото|Add image|Сүрөт кошуу|Сурет қосу|Илова кардани расм|Súwret qosıw
Qo'yish|Вставить|Paste|Коюу|Қою|Гузоштан|Qoyıw
Qidirish|Поиск|Search|Издөө|Іздеу|Ҷустуҷӯ|Izlew
Yopish|Закрыть|Close|Жабуу|Жабу|Пӯшидан|Jabıw
Bekor qilish|Отмена|Cancel|Жокко чыгаруу|Болдырмау|Бекор кардан|Biykar etiw
O'chirish|Удалить|Delete|Өчүрүү|Жою|Нест кардан|Óshiriw
Ha|Да|Yes|Ооба|Иә|Ҳа|Awa
Ko'rish|Смотреть|Preview|Көрүү|Көру|Дидан|Kóriw
Fon|Фон|Background|Фон|Фон|Замина|Fon
Taymer|Таймер|Timer|Таймер|Таймер|Таймер|Taymer
Soat|Часы|Clock|Саат|Сағат|Соат|Saat
Personaj|Персонаж|Character|Каарман|Кейіпкер|Қаҳрамон|Personaj
Belgi|Отметка|Mark|Белги|Белгі|Аломат|Belgi
Stiker|Стикер|Sticker|Стикер|Стикер|Стикер|Stiker
O'tish|Переход|Transition|Өтүү|Өту|Гузариш|Ótiw
Intro|Интро|Intro|Интро|Интро|Интро|Intro
Huk|Хук|Hook|Хук|Хук|Хук|Huk
Outro|Аутро|Outro|Аутро|Аутро|Аутро|Outro
Musiqa|Музыка|Music|Музыка|Музыка|Мусиқӣ|Muzıka
Effekt|Эффект|Effect|Эффект|Әсер|Эффект|Effekt
Shrift|Шрифт|Font|Шрифт|Қаріп|Ҳарф|Shrift
Ranglar|Цвета|Colors|Түстөр|Түстер|Рангҳо|Reńler
Video|Видео|Video|Видео|Бейне|Видео|Video
Sevimlilar|Избранное|Favorites|Тандалмалар|Таңдаулылар|Интихобшуда|Saylanǵanlar
Qidiruv…|Поиск…|Search…|Издөө…|Іздеу…|Ҷустуҷӯ…|Izlew…
Videoga qo'llandi|Применено к видео|Applied to video|Видеого колдонулду|Бейнеге қолданылды|Ба видео татбиқ шуд|Videoǵa qollanıldı
MP4 yaratish|Создать MP4|Create MP4|MP4 түзүү|MP4 жасау|Сохтани MP4|MP4 jaratıw
Sifat|Качество|Quality|Сапат|Сапа|Сифат|Sapa
Video tayyor!|Видео готово!|Video is ready!|Видео даяр!|Бейне дайын!|Видео тайёр!|Video tayar!
Bizni kuzating|Мы в соцсетях|Follow us|Бизди ээрчиңиз|Бізді бақылаңыз|Моро пайгирӣ кунед|Bizdi baqlań
Papkada ko'rsatish|Показать в папке|Show in folder|Папкада көрсөтүү|Қалтада көрсету|Дар папка нишон додан|Papkada kórsetiw
Eksport sozlamalari|Настройки экспорта|Export settings||||
Kadr tezligi (FPS)|Частота кадров (FPS)|Frame rate (FPS)||||
Render afzalligi|Предпочтение рендера|Render preference||||
Videokarta (GPU)|Видеокарта (GPU)|Graphics card (GPU)||||
Protsessor (CPU)|Процессор (CPU)|Processor (CPU)||||
Bekor qilish|Отмена|Cancel||||
Eksportni boshlash|Начать экспорт|Start export||||
Render|Рендер|Render||||
Render jarayoni|Ход рендера|Render progress||||
Kichraytirish|Свернуть|Minimize||||
To'xtatish|Остановить|Stop||||
To'xtatilmoqda…|Остановка…|Stopping…||||
Boshlanmoqda…|Запуск…|Starting…||||
Materiallar tayyorlanmoqda…|Подготовка материалов…|Preparing assets…||||
Ovoz yig'ilmoqda…|Сборка звука…|Building audio…||||
Ovoz yakunlanmoqda…|Завершение звука…|Finishing audio…||||
Video saqlanmoqda…|Сохранение видео…|Saving video…||||
MP4 saqlanmoqda va tekshirilmoqda…|Сохранение и проверка MP4…|Saving and checking MP4…||||
Tayyor|Готово|Done||||
Eksport to'xtatildi|Экспорт остановлен|Export stopped||||
Video saqlanmadi. Mavjud fayl o'zgarmadi.|Видео не сохранено. Существующий файл не изменён.|Video not saved. The existing file is unchanged.||||
Eksport xatosi|Ошибка экспорта|Export error||||
Yopish|Закрыть|Close||||
SEO'ga o'tish|Перейти к SEO|Go to SEO||||
Ulashish|Поделиться|Share||||
Saqlash / Ulashish|Сохранить / Поделиться|Save / Share||||
Galereyaga saqlash|Сохранить в галерею|Save to gallery||||
Saqlash uchun ulashish|Поделиться для сохранения|Share to save||||
Galereyaga saqlandi ✓|Сохранено в галерею ✓|Saved to gallery ✓||||
Ilova ichiga saqlandi (Galereyaga saqlanmadi)|Сохранено в приложении (не в галерее)|Saved inside the app (not in gallery)||||
Ulashildi ✓|Отправлено ✓|Shared ✓||||
Ulashish bekor qilindi — video tayyor, qayta ulashishingiz mumkin.|Отправка отменена — видео готово, можно отправить снова.|Sharing cancelled — the video is ready; you can share it again.||||
Ulashishda xato — qayta urinib ko'ring.|Ошибка отправки — попробуйте снова.|Sharing failed — try again.||||
Ulashish yakunlandi. Galereyani tekshiring.|Отправка завершена. Проверьте галерею.|Sharing finished. Check your photo library.||||
Ulashish bekor qilindi yoki ochilmadi. «MP4 yuklab olish» orqali saqlashingiz mumkin.|Отправка отменена или не открылась. Можно скачать MP4.|Sharing was cancelled or could not open. You can download the MP4.||||
MP4 yuklab olish|Скачать MP4|Download MP4||||
Safari yuklamalaridan videoni Files ilovasida oching, so'ng Ulashish → Videoni saqlash ni tanlang.|Откройте видео из загрузок Safari в приложении «Файлы», затем выберите «Поделиться» → «Сохранить видео».|Open the video from Safari Downloads in Files, then choose Share → Save Video.||||
Fayl yuklab olindi. Faylni bosib «Videoni saqlash»ni tanlang.|Файл скачан. Нажмите на файл и выберите «Сохранить видео».|The file was downloaded. Open it and choose “Save Video”.||||
Bu Safari versiyasi videoni to'g'ridan-to'g'ri ulashishni qo'llamaydi. Safari'ni yangilang yoki PWA'ni qayta oching.|Эта версия Safari не поддерживает прямую отправку видео. Обновите Safari или снова откройте PWA.|This Safari version cannot share the video directly. Update Safari or reopen the PWA.||||
Tayyor — Ulashish orqali «Videoni saqlash» ni tanlang|Готово — выберите «Сохранить видео» в меню «Поделиться»|Ready — choose “Save Video” from the Share menu||||
Render tugagach videoni ko'rib, Ulashish orqali Galereyaga saqlang.|После рендера просмотрите видео и сохраните в галерею через «Поделиться».|Preview the finished video, then save it to Photos from Share.||||
Video tayyor|Видео готово|Video ready||||
Ko'rib chiqing, so'ng Ulashish tugmasini bosing|Просмотрите видео, затем нажмите «Поделиться»|Preview the video, then tap Share||||
Ulashish oynasida «Videoni saqlash»ni tanlang (Save Video)|В меню «Поделиться» выберите «Сохранить видео»|Choose “Save Video” in the iPhone share sheet||||
videokarta afzal ko'rilgan|предпочтена видеокарта|GPU preferred||||
protsessor afzal ko'rilgan|предпочтён процессор|CPU preferred||||
Tiklash|Восстановить|Restore||||
Fayl buzilgan|Файл повреждён|File is damaged||||
Zaxira nusxa yo'q|Нет резервной копии|No backup copy||||
Buzilgan loyiha|Повреждённый проект|Damaged project||||
Loyiha oxirgi yaroqli nusxadan tiklandi|Проект восстановлен из последней рабочей копии|Project restored from the last valid copy||||
Hozircha faol shablon yo'q|Пока нет активных шаблонов|No active templates yet||||
Faol shablon yo'q.|Нет активных шаблонов.|No active templates.||||
Oldingi slayd|Предыдущий слайд|Previous slide||||
Keyingi slayd|Следующий слайд|Next slide||||
Avtomatik almashishni to'xtatish|Остановить автопрокрутку|Pause auto-rotation||||
Avtomatik almashishni yoqish|Включить автопрокрутку|Resume auto-rotation||||
Tekshirish|Проверить|Check||||
Modelni tekshirish|Проверить модель|Check model||||
Ko'rinish|Вид|Look||||
Vaqt|Время|Timing||||
Matn|Текст|Text||||
Obuna|Подписка|Subscribe||||
Diktor|Диктор|Narrator||||
Musiqa|Музыка|Music||||
Effektlar|Эффекты|Effects||||
Fon|Фон|Background||||
Siluet|Силуэт|Silhouette||||
Haqiqiy rasm|Реальное фото|Real photo||||
AI montaj|AI-монтаж|AI edit||||
Kadr|Кадр|Frame||||
Harakat|Движение|Motion||||
O'tish|Переход|Transition||||
Filtr|Фильтр|Filter||||
Overlay|Оверлей|Overlay||||
Subtitr|Субтитры|Subtitles||||
Stikerlar|Стикеры|Stickers||||
Ovoz effekt|Звуковые эффекты|Sound effects||||
Uslub|Стиль|Style||||
Taymer|Таймер|Timer||||
Kirish|Интро|Intro||||
Ovozlar|Звуки|Sounds||||
Brend|Бренд|Brand||||
Mavzu|Тема|Topic||||
Ro'yxat|Список|List||||
Rasmlar|Изображения|Images||||
Montaj|Монтаж|Editing||||
Ssenariy|Сценарий|Script||||
Kadrlar|Кадры|Frames||||
Audio|Аудио|Audio||||
Animatsiya|Анимация|Animation||||
`;
const ORDER = ["ru", "en", "ky", "kk", "tg", "kaa"];
const DICT = {};
D.trim().split("\n").forEach(line => { const p = line.split("|"); DICT[p[0]] = Object.fromEntries(ORDER.map((l, i) => [l, p[i + 1]])); });

let lang = "uz";
export function setUiLang(l) { lang = l || "uz"; document.documentElement.lang = lang === "kaa" ? "kaa" : lang; translateDom(); }
export const uiLang = () => lang;
export function t(s) { if (lang === "uz") return s; return DICT[s]?.[lang] || s; }
// Statik HTML'dagi data-t elementlari
export function translateDom(root = document) {
  root.querySelectorAll("[data-t]").forEach(el => { const k = el.dataset.t; el.textContent = t(k); });
  root.querySelectorAll("[data-tp]").forEach(el => { el.placeholder = t(el.dataset.tp); });
  root.querySelectorAll("[data-tt]").forEach(el => { el.title = t(el.dataset.tt); });
}
