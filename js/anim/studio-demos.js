export const studioDemos = {
  "signal": {
    "name": "Svetofor · 3D",
    "plan": {
      "title": "Svetofor mashinani qanday sezadi?",
      "opening_options": [
        "Bo‘sh chorrahada qizil chiroq yonib turadi. Past rakursda svetofor yonidan uzoqda ko‘ringan mashinaga o‘tiladi. Mashina yaqinlashib to‘xtaydi.",
        "Haydovchi ko‘zi balandligida old oyna orqali chorraha ko‘rinadi. Mashina qizilda to‘xtab, navbati kelguncha kutadi.",
        "Tepa kadrda bo‘sh chorraha ko‘rinadi. Bitta mashina kelib, asfalt ostidagi halqa joylashgan nuqtada to‘xtaydi. Kamera sekin pastga tushadi."
      ],
      "selected_opening": "Bo‘sh chorrahada qizil chiroq yonib turadi. Past rakursda svetofor yonidan uzoqda ko‘ringan mashinaga o‘tiladi. Mashina yaqinlashib to‘xtaydi.",
      "scenes": [
        {
          "start_sec": 0,
          "end_sec": 6,
          "voiceover": "Yo‘l bo‘sh edi. Bitta mashina kelib, qizilda to‘xtadi. Svetofor uning kelganini qanday bildi?",
          "visual": "Qizil chiroq yonib turgan bo‘sh chorrahaga mashina yaqinlashadi va to‘xtash chizig‘i oldida to‘xtaydi.",
          "camera": "Svetofor yonida past rakursda ochiladi, keyin fokus uzoqdagi mashinaga o‘tadi.",
          "on_screen_text": "Svetofor mashinani qanday sezadi?",
          "assets": [
            "chorraha",
            "svetofor",
            "yengil mashina",
            "yo‘l chiziqlari"
          ],
          "new_assets": [],
          "type": "street",
          "angle": "auto",
          "phase": "red",
          "look": "amber"
        },
        {
          "start_sec": 6,
          "end_sec": 12,
          "voiceover": "Bunday chorrahalarda asfalt ostiga induktiv halqa, ya’ni simdan yasalgan sensor joylashtiriladi.",
          "visual": "To‘xtash chizig‘i yaqinida asfaltning bir qismi kesimda ochiladi. Qoplama ostidagi to‘rtburchak sim halqa ko‘rinadi.",
          "camera": "Mashina oldidan pastga tushib, asfalt kesimiga yaqinlashadi.",
          "on_screen_text": "Asfalt ostidagi induktiv halqa",
          "assets": [
            "yengil mashina",
            "yo‘l chiziqlari"
          ],
          "new_assets": [
            "asfalt kesimi",
            "induktiv sim halqa"
          ],
          "type": "sensor",
          "angle": "overhead",
          "phase": "red",
          "look": "amber"
        },
        {
          "start_sec": 12,
          "end_sec": 19,
          "voiceover": "Simdan tok o‘tganda magnit maydon hosil bo‘ladi. Mashina halqa ustiga kelganda halqaning induktivligi o‘zgaradi.",
          "visual": "Halqa atrofida magnit maydonning chizma chiziqlari ko‘rinadi. Mashinaning metall qismlari halqa ustiga kelganda chiziqlar shakli o‘zgaradi.",
          "camera": "Yon kesimda halqa va mashinaning pastki metall qismlari birga ko‘rinadi.",
          "on_screen_text": "Halqaning induktivligi o‘zgaradi",
          "assets": [
            "yengil mashina"
          ],
          "new_assets": [
            "magnit maydon chiziqlari animatsiyasi"
          ],
          "type": "sensor",
          "angle": "close",
          "phase": "red",
          "look": "amber"
        },
        {
          "start_sec": 19,
          "end_sec": 25,
          "voiceover": "Detektor bu o‘zgarishni sezadi va boshqaruvchiga shu yo‘lakda mashina kutayotganini bildiradi.",
          "visual": "Chizmada halqadan kelgan kabel yo‘l chetidagi shkafga ulanadi. Shkaf ichida detektordan boshqaruvchiga signal o‘tadi.",
          "camera": "Asfalt kesimidan kabel bo‘ylab yo‘l chetidagi shkaf tomon ravon harakat qiladi.",
          "on_screen_text": "Halqa → Detektor → Boshqaruvchi",
          "assets": [
            "chorraha",
            "strelkalar",
            "matn animatsiyasi"
          ],
          "new_assets": [
            "kabel",
            "yo‘l chetidagi boshqaruv shkafi",
            "detektor va boshqaruvchi modullari",
            "signal animatsiyasi"
          ],
          "type": "process",
          "angle": "auto",
          "phase": "red",
          "look": "amber"
        },
        {
          "start_sec": 25,
          "end_sec": 32,
          "voiceover": "Boshqaruvchi svetoforning joriy bosqichini hisobga olib, shu yo‘nalishga yashil chiroq qachon berilishini belgilaydi.",
          "visual": "Tepa kadrda mashina qizilda kutadi. Kesishuvchi yo‘nalishning bosqichi tugaydi, keyin kutayotgan yo‘nalish navbati ko‘rsatiladi.",
          "camera": "Shkaf yonidan yuqoriga ko‘tarilib, ikkala yo‘nalishni bitta kadrga oladi.",
          "on_screen_text": "Boshqaruvchi navbatni belgilaydi",
          "assets": [
            "chorraha",
            "svetofor",
            "yengil mashina",
            "strelkalar"
          ],
          "new_assets": [],
          "type": "signal",
          "angle": "close",
          "phase": "red",
          "look": "amber"
        },
        {
          "start_sec": 32,
          "end_sec": 38,
          "voiceover": "Navbat kelgach, yashil chiroq yonadi. Mashina chorrahadan o‘tadi, kesishuvchi yo‘nalishda qizil yonib turadi.",
          "visual": "Kutayotgan mashina yo‘nalishida yashil chiroq yonadi. Mashina chorrahadan o‘tadi. Kesishuvchi yo‘nalish qizilda turadi.",
          "camera": "Yashil chiroqning yaqin planidan chorrahadan o‘tayotgan mashinaga o‘tadi.",
          "on_screen_text": "Yashil chiroq",
          "assets": [
            "svetofor",
            "yengil mashina",
            "chorraha",
            "yo‘l chiziqlari"
          ],
          "new_assets": [],
          "type": "signal",
          "angle": "close",
          "phase": "change",
          "look": "amber"
        },
        {
          "start_sec": 38,
          "end_sec": 45,
          "voiceover": "Asfalt ostidagi shu oddiy sim halqa svetofor tizimiga mashina borligini bildiradi.",
          "visual": "Umumiy kadrda halqa, kabel va boshqaruv shkafi ketma-ket yoritilib, signal yo‘li bir marta ko‘rsatiladi.",
          "camera": "Chorraha ustidan sekin ko‘tarilib, halqa va svetoforni kadrda saqlaydi.",
          "on_screen_text": "Sim halqa mashinani sezadi",
          "assets": [
            "chorraha",
            "svetofor",
            "yengil mashina",
            "matn animatsiyasi"
          ],
          "new_assets": [],
          "type": "street",
          "angle": "overhead",
          "phase": "green",
          "look": "amber"
        }
      ]
    }
  },
  "route": {
    "name": "Yo‘nalish · Xarita",
    "plan": {
      "title": "Toshkentdan Buxoroga",
      "selected_opening": "Yo‘l sxemasida birinchi shahar ko‘rinadi.",
      "scenes": [
        {
          "start_sec": 0,
          "end_sec": 5,
          "voiceover": "Toshkentdan Buxoroga boradigan yo‘nalishni uch bekat orqali ko‘rib chiqamiz.",
          "type": "title",
          "look": "lime",
          "on_screen_text": "Toshkentdan Buxoroga",
          "visual": "Sarlavha va xarita kayfiyati."
        },
        {
          "start_sec": 5,
          "end_sec": 13,
          "voiceover": "Yo‘nalish Toshkentdan boshlanadi, Samarqand orqali davom etib Buxoroda tugaydi.",
          "type": "route",
          "look": "lime",
          "on_screen_text": "Yo‘nalish sxemasi",
          "items": [
            {
              "label": "Toshkent",
              "detail": "Boshlanish"
            },
            {
              "label": "Samarqand",
              "detail": "Oraliq bekat"
            },
            {
              "label": "Buxoro",
              "detail": "Manzil"
            }
          ]
        },
        {
          "start_sec": 13,
          "end_sec": 19,
          "voiceover": "Bekatlarni ketma-ket joylashtirsak, safarni rejalash uchun sodda sxema hosil bo‘ladi.",
          "type": "timeline",
          "look": "lime",
          "on_screen_text": "Uchta bekat",
          "items": [
            {
              "label": "Boshlanish",
              "detail": "Toshkent"
            },
            {
              "label": "Oraliq bekat",
              "detail": "Samarqand"
            },
            {
              "label": "Manzil",
              "detail": "Buxoro"
            }
          ]
        }
      ]
    }
  },
  "comparison": {
    "name": "Kadrlar soni · Grafik",
    "plan": {
      "title": "Kadrlar soni nimani anglatadi?",
      "selected_opening": "Bir daqiqalik video uchun hisob savoli.",
      "scenes": [
        {
          "start_sec": 0,
          "end_sec": 5,
          "voiceover": "Bir daqiqalik videoda nechta kadr bo‘ladi? Bu soniyasiga nechta kadr tanlaganingizga bog‘liq.",
          "type": "title",
          "look": "cyan",
          "on_screen_text": "Bir daqiqada nechta kadr?"
        },
        {
          "start_sec": 5,
          "end_sec": 14,
          "voiceover": "Yigirma to‘rt kadrda ming to‘rt yuz qirq, o‘ttiz kadrda ming sakkiz yuz, oltmishda uch ming olti yuz kadr chiqadi.",
          "type": "comparison",
          "look": "cyan",
          "on_screen_text": "1 daqiqalik video",
          "items": [
            {
              "label": "24 fps",
              "value": 1440
            },
            {
              "label": "30 fps",
              "value": 1800
            },
            {
              "label": "60 fps",
              "value": 3600
            }
          ],
          "unit": "kadr"
        },
        {
          "start_sec": 14,
          "end_sec": 21,
          "voiceover": "Hisob oddiy. Soniyadagi kadrlar sonini video davomiyligiga ko‘paytiring.",
          "type": "process",
          "look": "cyan",
          "on_screen_text": "Kadrlar sonini hisoblash",
          "items": [
            {
              "label": "Soniyadagi kadr",
              "detail": "30 fps"
            },
            {
              "label": "Davomiylik",
              "detail": "60 soniya"
            },
            {
              "label": "Jami",
              "detail": "1 800 kadr"
            }
          ]
        }
      ]
    }
  }
};
