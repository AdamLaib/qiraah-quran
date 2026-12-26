// Auto-generated from verified Quran Foundation API v4 metadata
export interface ChapterMeta {
  id: number;
  nameSimple: string;
  nameArabic: string;
  translatedName: string;
  revelationPlace: "makkah" | "madinah" | string;
  revelationOrder: number;
  bismillahPre: boolean;
  versesCount: number;
  pages: [number, number];
  juzStart: number;
}

export interface JuzMeta {
  juzNumber: number;
  startSurah: number;
  startAyah: number;
}

export interface ReciterOption {
  id: number;
  name: string;
  style?: string;
  playbackMode?: "ayah" | "chapter";
  audioPathPrefix: string; // relative/full base for per-ayah fallback MP3s
  chapterAudioPrefix?: string; // base URL for full-surah chapter MP3s (e.g. Husary Broadcast)
}

export interface TranslationOption {
  id: number;
  name: string;
  author: string;
  alquranCloudEdition: string;
}

export interface TafsirOption {
  id: number;
  name: string;
  author: string;
  language: "en" | "ar";
}

export const RECITERS: ReciterOption[] = [
  {
    id: 122,
    name: "Mahmoud Khalil Al-Husary",
    style: "Broadcast",
    playbackMode: "chapter",
    audioPathPrefix: "https://mirrors.quranicaudio.com/everyayah/Husary_128kbps",
    chapterAudioPrefix: "https://download.quranicaudio.com/quran/mahmood_khaleel_al-husaree_iza3a",
  },
  { id: 6, name: "Mahmoud Khalil Al-Husary", style: "Murattal", playbackMode: "ayah", audioPathPrefix: "https://mirrors.quranicaudio.com/everyayah/Husary_128kbps" },
  { id: 12, name: "Mahmoud Khalil Al-Husary", style: "Muallim", playbackMode: "ayah", audioPathPrefix: "https://mirrors.quranicaudio.com/everyayah/Husary_Muallim_128kbps" },
  { id: 7, name: "Mishary Rashid Alafasy", style: "Murattal", playbackMode: "ayah", audioPathPrefix: "https://verses.quran.com/Alafasy/mp3" },
  { id: 2, name: "AbdulBaset AbdulSamad", style: "Murattal", playbackMode: "ayah", audioPathPrefix: "https://verses.quran.com/AbdulBaset/Murattal/mp3" },
  { id: 9, name: "Mohamed Siddiq Al-Minshawi", style: "Murattal", playbackMode: "ayah", audioPathPrefix: "https://verses.quran.com/Minshawi/Murattal/mp3" },
  { id: 3, name: "Abdur-Rahman as-Sudais", style: "Murattal", playbackMode: "ayah", audioPathPrefix: "https://verses.quran.com/Sudais/mp3" },
  { id: 4, name: "Abu Bakr al-Shatri", style: "Murattal", playbackMode: "ayah", audioPathPrefix: "https://verses.quran.com/Shatri/mp3" },
];

export const TRANSLATIONS: TranslationOption[] = [
  { id: 20, name: "Saheeh International", author: "Saheeh International", alquranCloudEdition: "en.sahih" },
  { id: 85, name: "M.A.S. Abdel Haleem", author: "Abdul Haleem", alquranCloudEdition: "en.haleem" },
  { id: 84, name: "Mufti Taqi Usmani", author: "Mufti Taqi Usmani", alquranCloudEdition: "en.taqi" },
  { id: 19, name: "M. Pickthall", author: "Marmaduke Pickthall", alquranCloudEdition: "en.pickthall" },
];

export const TAFSIRS: TafsirOption[] = [
  { id: 169, name: "Ibn Kathir (Abridged)", author: "Hafiz Ibn Kathir", language: "en" },
  { id: 168, name: "Ma'arif al-Qur'an", author: "Mufti Muhammad Shafi", language: "en" },
  { id: 817, name: "Tazkirul Quran", author: "Maulana Wahiduddin Khan", language: "en" },
  { id: 16, name: "Tafsir Al-Muyassar", author: "King Fahd Complex", language: "ar" },
];

export const CHAPTERS: ChapterMeta[] = [
  {
    "id": 1,
    "nameSimple": "Al-Fatihah",
    "nameArabic": "الفاتحة",
    "translatedName": "The Opener",
    "revelationPlace": "makkah",
    "revelationOrder": 5,
    "bismillahPre": false,
    "versesCount": 7,
    "pages": [
      1,
      1
    ],
    "juzStart": 1
  },
  {
    "id": 2,
    "nameSimple": "Al-Baqarah",
    "nameArabic": "البقرة",
    "translatedName": "The Cow",
    "revelationPlace": "madinah",
    "revelationOrder": 87,
    "bismillahPre": true,
    "versesCount": 286,
    "pages": [
      2,
      49
    ],
    "juzStart": 1
  },
  {
    "id": 3,
    "nameSimple": "Ali 'Imran",
    "nameArabic": "آل عمران",
    "translatedName": "Family of Imran",
    "revelationPlace": "madinah",
    "revelationOrder": 89,
    "bismillahPre": true,
    "versesCount": 200,
    "pages": [
      50,
      76
    ],
    "juzStart": 3
  },
  {
    "id": 4,
    "nameSimple": "An-Nisa",
    "nameArabic": "النساء",
    "translatedName": "The Women",
    "revelationPlace": "madinah",
    "revelationOrder": 92,
    "bismillahPre": true,
    "versesCount": 176,
    "pages": [
      77,
      106
    ],
    "juzStart": 4
  },
  {
    "id": 5,
    "nameSimple": "Al-Ma'idah",
    "nameArabic": "المائدة",
    "translatedName": "The Table Spread",
    "revelationPlace": "madinah",
    "revelationOrder": 112,
    "bismillahPre": true,
    "versesCount": 120,
    "pages": [
      106,
      127
    ],
    "juzStart": 6
  },
  {
    "id": 6,
    "nameSimple": "Al-An'am",
    "nameArabic": "الأنعام",
    "translatedName": "The Cattle",
    "revelationPlace": "makkah",
    "revelationOrder": 55,
    "bismillahPre": true,
    "versesCount": 165,
    "pages": [
      128,
      150
    ],
    "juzStart": 7
  },
  {
    "id": 7,
    "nameSimple": "Al-A'raf",
    "nameArabic": "الأعراف",
    "translatedName": "The Heights",
    "revelationPlace": "makkah",
    "revelationOrder": 39,
    "bismillahPre": true,
    "versesCount": 206,
    "pages": [
      151,
      176
    ],
    "juzStart": 8
  },
  {
    "id": 8,
    "nameSimple": "Al-Anfal",
    "nameArabic": "الأنفال",
    "translatedName": "The Spoils of War",
    "revelationPlace": "madinah",
    "revelationOrder": 88,
    "bismillahPre": true,
    "versesCount": 75,
    "pages": [
      177,
      186
    ],
    "juzStart": 9
  },
  {
    "id": 9,
    "nameSimple": "At-Tawbah",
    "nameArabic": "التوبة",
    "translatedName": "The Repentance",
    "revelationPlace": "madinah",
    "revelationOrder": 113,
    "bismillahPre": false,
    "versesCount": 129,
    "pages": [
      187,
      207
    ],
    "juzStart": 10
  },
  {
    "id": 10,
    "nameSimple": "Yunus",
    "nameArabic": "يونس",
    "translatedName": "Jonah",
    "revelationPlace": "makkah",
    "revelationOrder": 51,
    "bismillahPre": true,
    "versesCount": 109,
    "pages": [
      208,
      221
    ],
    "juzStart": 11
  },
  {
    "id": 11,
    "nameSimple": "Hud",
    "nameArabic": "هود",
    "translatedName": "Hud",
    "revelationPlace": "makkah",
    "revelationOrder": 52,
    "bismillahPre": true,
    "versesCount": 123,
    "pages": [
      221,
      235
    ],
    "juzStart": 11
  },
  {
    "id": 12,
    "nameSimple": "Yusuf",
    "nameArabic": "يوسف",
    "translatedName": "Joseph",
    "revelationPlace": "makkah",
    "revelationOrder": 53,
    "bismillahPre": true,
    "versesCount": 111,
    "pages": [
      235,
      248
    ],
    "juzStart": 12
  },
  {
    "id": 13,
    "nameSimple": "Ar-Ra'd",
    "nameArabic": "الرعد",
    "translatedName": "The Thunder",
    "revelationPlace": "madinah",
    "revelationOrder": 96,
    "bismillahPre": true,
    "versesCount": 43,
    "pages": [
      249,
      255
    ],
    "juzStart": 13
  },
  {
    "id": 14,
    "nameSimple": "Ibrahim",
    "nameArabic": "ابراهيم",
    "translatedName": "Abraham",
    "revelationPlace": "makkah",
    "revelationOrder": 72,
    "bismillahPre": true,
    "versesCount": 52,
    "pages": [
      255,
      261
    ],
    "juzStart": 13
  },
  {
    "id": 15,
    "nameSimple": "Al-Hijr",
    "nameArabic": "الحجر",
    "translatedName": "The Rocky Tract",
    "revelationPlace": "makkah",
    "revelationOrder": 54,
    "bismillahPre": true,
    "versesCount": 99,
    "pages": [
      262,
      267
    ],
    "juzStart": 14
  },
  {
    "id": 16,
    "nameSimple": "An-Nahl",
    "nameArabic": "النحل",
    "translatedName": "The Bee",
    "revelationPlace": "makkah",
    "revelationOrder": 70,
    "bismillahPre": true,
    "versesCount": 128,
    "pages": [
      267,
      281
    ],
    "juzStart": 14
  },
  {
    "id": 17,
    "nameSimple": "Al-Isra",
    "nameArabic": "الإسراء",
    "translatedName": "The Night Journey",
    "revelationPlace": "makkah",
    "revelationOrder": 50,
    "bismillahPre": true,
    "versesCount": 111,
    "pages": [
      282,
      293
    ],
    "juzStart": 15
  },
  {
    "id": 18,
    "nameSimple": "Al-Kahf",
    "nameArabic": "الكهف",
    "translatedName": "The Cave",
    "revelationPlace": "makkah",
    "revelationOrder": 69,
    "bismillahPre": true,
    "versesCount": 110,
    "pages": [
      293,
      304
    ],
    "juzStart": 15
  },
  {
    "id": 19,
    "nameSimple": "Maryam",
    "nameArabic": "مريم",
    "translatedName": "Mary",
    "revelationPlace": "makkah",
    "revelationOrder": 44,
    "bismillahPre": true,
    "versesCount": 98,
    "pages": [
      305,
      312
    ],
    "juzStart": 16
  },
  {
    "id": 20,
    "nameSimple": "Taha",
    "nameArabic": "طه",
    "translatedName": "Ta-Ha",
    "revelationPlace": "makkah",
    "revelationOrder": 45,
    "bismillahPre": true,
    "versesCount": 135,
    "pages": [
      312,
      321
    ],
    "juzStart": 16
  },
  {
    "id": 21,
    "nameSimple": "Al-Anbya",
    "nameArabic": "الأنبياء",
    "translatedName": "The Prophets",
    "revelationPlace": "makkah",
    "revelationOrder": 73,
    "bismillahPre": true,
    "versesCount": 112,
    "pages": [
      322,
      331
    ],
    "juzStart": 17
  },
  {
    "id": 22,
    "nameSimple": "Al-Hajj",
    "nameArabic": "الحج",
    "translatedName": "The Pilgrimage",
    "revelationPlace": "madinah",
    "revelationOrder": 103,
    "bismillahPre": true,
    "versesCount": 78,
    "pages": [
      332,
      341
    ],
    "juzStart": 17
  },
  {
    "id": 23,
    "nameSimple": "Al-Mu'minun",
    "nameArabic": "المؤمنون",
    "translatedName": "The Believers",
    "revelationPlace": "makkah",
    "revelationOrder": 74,
    "bismillahPre": true,
    "versesCount": 118,
    "pages": [
      342,
      349
    ],
    "juzStart": 18
  },
  {
    "id": 24,
    "nameSimple": "An-Nur",
    "nameArabic": "النور",
    "translatedName": "The Light",
    "revelationPlace": "madinah",
    "revelationOrder": 102,
    "bismillahPre": true,
    "versesCount": 64,
    "pages": [
      350,
      359
    ],
    "juzStart": 18
  },
  {
    "id": 25,
    "nameSimple": "Al-Furqan",
    "nameArabic": "الفرقان",
    "translatedName": "The Criterion",
    "revelationPlace": "makkah",
    "revelationOrder": 42,
    "bismillahPre": true,
    "versesCount": 77,
    "pages": [
      359,
      366
    ],
    "juzStart": 18
  },
  {
    "id": 26,
    "nameSimple": "Ash-Shu'ara",
    "nameArabic": "الشعراء",
    "translatedName": "The Poets",
    "revelationPlace": "makkah",
    "revelationOrder": 47,
    "bismillahPre": true,
    "versesCount": 227,
    "pages": [
      367,
      376
    ],
    "juzStart": 19
  },
  {
    "id": 27,
    "nameSimple": "An-Naml",
    "nameArabic": "النمل",
    "translatedName": "The Ant",
    "revelationPlace": "makkah",
    "revelationOrder": 48,
    "bismillahPre": true,
    "versesCount": 93,
    "pages": [
      377,
      385
    ],
    "juzStart": 19
  },
  {
    "id": 28,
    "nameSimple": "Al-Qasas",
    "nameArabic": "القصص",
    "translatedName": "The Stories",
    "revelationPlace": "makkah",
    "revelationOrder": 49,
    "bismillahPre": true,
    "versesCount": 88,
    "pages": [
      385,
      396
    ],
    "juzStart": 20
  },
  {
    "id": 29,
    "nameSimple": "Al-'Ankabut",
    "nameArabic": "العنكبوت",
    "translatedName": "The Spider",
    "revelationPlace": "makkah",
    "revelationOrder": 85,
    "bismillahPre": true,
    "versesCount": 69,
    "pages": [
      396,
      404
    ],
    "juzStart": 20
  },
  {
    "id": 30,
    "nameSimple": "Ar-Rum",
    "nameArabic": "الروم",
    "translatedName": "The Romans",
    "revelationPlace": "makkah",
    "revelationOrder": 84,
    "bismillahPre": true,
    "versesCount": 60,
    "pages": [
      404,
      410
    ],
    "juzStart": 21
  },
  {
    "id": 31,
    "nameSimple": "Luqman",
    "nameArabic": "لقمان",
    "translatedName": "Luqman",
    "revelationPlace": "makkah",
    "revelationOrder": 57,
    "bismillahPre": true,
    "versesCount": 34,
    "pages": [
      411,
      414
    ],
    "juzStart": 21
  },
  {
    "id": 32,
    "nameSimple": "As-Sajdah",
    "nameArabic": "السجدة",
    "translatedName": "The Prostration",
    "revelationPlace": "makkah",
    "revelationOrder": 75,
    "bismillahPre": true,
    "versesCount": 30,
    "pages": [
      415,
      417
    ],
    "juzStart": 21
  },
  {
    "id": 33,
    "nameSimple": "Al-Ahzab",
    "nameArabic": "الأحزاب",
    "translatedName": "The Combined Forces",
    "revelationPlace": "madinah",
    "revelationOrder": 90,
    "bismillahPre": true,
    "versesCount": 73,
    "pages": [
      418,
      427
    ],
    "juzStart": 21
  },
  {
    "id": 34,
    "nameSimple": "Saba",
    "nameArabic": "سبإ",
    "translatedName": "Sheba",
    "revelationPlace": "makkah",
    "revelationOrder": 58,
    "bismillahPre": true,
    "versesCount": 54,
    "pages": [
      428,
      434
    ],
    "juzStart": 22
  },
  {
    "id": 35,
    "nameSimple": "Fatir",
    "nameArabic": "فاطر",
    "translatedName": "Originator",
    "revelationPlace": "makkah",
    "revelationOrder": 43,
    "bismillahPre": true,
    "versesCount": 45,
    "pages": [
      434,
      440
    ],
    "juzStart": 22
  },
  {
    "id": 36,
    "nameSimple": "Ya-Sin",
    "nameArabic": "يس",
    "translatedName": "Ya Sin",
    "revelationPlace": "makkah",
    "revelationOrder": 41,
    "bismillahPre": true,
    "versesCount": 83,
    "pages": [
      440,
      445
    ],
    "juzStart": 22
  },
  {
    "id": 37,
    "nameSimple": "As-Saffat",
    "nameArabic": "الصافات",
    "translatedName": "Those who set the Ranks",
    "revelationPlace": "makkah",
    "revelationOrder": 56,
    "bismillahPre": true,
    "versesCount": 182,
    "pages": [
      446,
      452
    ],
    "juzStart": 23
  },
  {
    "id": 38,
    "nameSimple": "Sad",
    "nameArabic": "ص",
    "translatedName": "The Letter \"Saad\"",
    "revelationPlace": "makkah",
    "revelationOrder": 38,
    "bismillahPre": true,
    "versesCount": 88,
    "pages": [
      453,
      458
    ],
    "juzStart": 23
  },
  {
    "id": 39,
    "nameSimple": "Az-Zumar",
    "nameArabic": "الزمر",
    "translatedName": "The Troops",
    "revelationPlace": "makkah",
    "revelationOrder": 59,
    "bismillahPre": true,
    "versesCount": 75,
    "pages": [
      458,
      467
    ],
    "juzStart": 23
  },
  {
    "id": 40,
    "nameSimple": "Ghafir",
    "nameArabic": "غافر",
    "translatedName": "The Forgiver",
    "revelationPlace": "makkah",
    "revelationOrder": 60,
    "bismillahPre": true,
    "versesCount": 85,
    "pages": [
      467,
      476
    ],
    "juzStart": 24
  },
  {
    "id": 41,
    "nameSimple": "Fussilat",
    "nameArabic": "فصلت",
    "translatedName": "Explained in Detail",
    "revelationPlace": "makkah",
    "revelationOrder": 61,
    "bismillahPre": true,
    "versesCount": 54,
    "pages": [
      477,
      482
    ],
    "juzStart": 24
  },
  {
    "id": 42,
    "nameSimple": "Ash-Shuraa",
    "nameArabic": "الشورى",
    "translatedName": "The Consultation",
    "revelationPlace": "makkah",
    "revelationOrder": 62,
    "bismillahPre": true,
    "versesCount": 53,
    "pages": [
      483,
      489
    ],
    "juzStart": 25
  },
  {
    "id": 43,
    "nameSimple": "Az-Zukhruf",
    "nameArabic": "الزخرف",
    "translatedName": "The Ornaments of Gold",
    "revelationPlace": "makkah",
    "revelationOrder": 63,
    "bismillahPre": true,
    "versesCount": 89,
    "pages": [
      489,
      495
    ],
    "juzStart": 25
  },
  {
    "id": 44,
    "nameSimple": "Ad-Dukhan",
    "nameArabic": "الدخان",
    "translatedName": "The Smoke",
    "revelationPlace": "makkah",
    "revelationOrder": 64,
    "bismillahPre": true,
    "versesCount": 59,
    "pages": [
      496,
      498
    ],
    "juzStart": 25
  },
  {
    "id": 45,
    "nameSimple": "Al-Jathiyah",
    "nameArabic": "الجاثية",
    "translatedName": "The Crouching",
    "revelationPlace": "makkah",
    "revelationOrder": 65,
    "bismillahPre": true,
    "versesCount": 37,
    "pages": [
      499,
      502
    ],
    "juzStart": 25
  },
  {
    "id": 46,
    "nameSimple": "Al-Ahqaf",
    "nameArabic": "الأحقاف",
    "translatedName": "The Wind-Curved Sandhills",
    "revelationPlace": "makkah",
    "revelationOrder": 66,
    "bismillahPre": true,
    "versesCount": 35,
    "pages": [
      502,
      506
    ],
    "juzStart": 26
  },
  {
    "id": 47,
    "nameSimple": "Muhammad",
    "nameArabic": "محمد",
    "translatedName": "Muhammad",
    "revelationPlace": "madinah",
    "revelationOrder": 95,
    "bismillahPre": true,
    "versesCount": 38,
    "pages": [
      507,
      510
    ],
    "juzStart": 26
  },
  {
    "id": 48,
    "nameSimple": "Al-Fath",
    "nameArabic": "الفتح",
    "translatedName": "The Victory",
    "revelationPlace": "madinah",
    "revelationOrder": 111,
    "bismillahPre": true,
    "versesCount": 29,
    "pages": [
      511,
      515
    ],
    "juzStart": 26
  },
  {
    "id": 49,
    "nameSimple": "Al-Hujurat",
    "nameArabic": "الحجرات",
    "translatedName": "The Rooms",
    "revelationPlace": "madinah",
    "revelationOrder": 106,
    "bismillahPre": true,
    "versesCount": 18,
    "pages": [
      515,
      517
    ],
    "juzStart": 26
  },
  {
    "id": 50,
    "nameSimple": "Qaf",
    "nameArabic": "ق",
    "translatedName": "The Letter \"Qaf\"",
    "revelationPlace": "makkah",
    "revelationOrder": 34,
    "bismillahPre": true,
    "versesCount": 45,
    "pages": [
      518,
      520
    ],
    "juzStart": 26
  },
  {
    "id": 51,
    "nameSimple": "Adh-Dhariyat",
    "nameArabic": "الذاريات",
    "translatedName": "The Winnowing Winds",
    "revelationPlace": "makkah",
    "revelationOrder": 67,
    "bismillahPre": true,
    "versesCount": 60,
    "pages": [
      520,
      523
    ],
    "juzStart": 26
  },
  {
    "id": 52,
    "nameSimple": "At-Tur",
    "nameArabic": "الطور",
    "translatedName": "The Mount",
    "revelationPlace": "makkah",
    "revelationOrder": 76,
    "bismillahPre": true,
    "versesCount": 49,
    "pages": [
      523,
      525
    ],
    "juzStart": 27
  },
  {
    "id": 53,
    "nameSimple": "An-Najm",
    "nameArabic": "النجم",
    "translatedName": "The Star",
    "revelationPlace": "makkah",
    "revelationOrder": 23,
    "bismillahPre": true,
    "versesCount": 62,
    "pages": [
      526,
      528
    ],
    "juzStart": 27
  },
  {
    "id": 54,
    "nameSimple": "Al-Qamar",
    "nameArabic": "القمر",
    "translatedName": "The Moon",
    "revelationPlace": "makkah",
    "revelationOrder": 37,
    "bismillahPre": true,
    "versesCount": 55,
    "pages": [
      528,
      531
    ],
    "juzStart": 27
  },
  {
    "id": 55,
    "nameSimple": "Ar-Rahman",
    "nameArabic": "الرحمن",
    "translatedName": "The Beneficent",
    "revelationPlace": "madinah",
    "revelationOrder": 97,
    "bismillahPre": true,
    "versesCount": 78,
    "pages": [
      531,
      534
    ],
    "juzStart": 27
  },
  {
    "id": 56,
    "nameSimple": "Al-Waqi'ah",
    "nameArabic": "الواقعة",
    "translatedName": "The Inevitable",
    "revelationPlace": "makkah",
    "revelationOrder": 46,
    "bismillahPre": true,
    "versesCount": 96,
    "pages": [
      534,
      537
    ],
    "juzStart": 27
  },
  {
    "id": 57,
    "nameSimple": "Al-Hadid",
    "nameArabic": "الحديد",
    "translatedName": "The Iron",
    "revelationPlace": "madinah",
    "revelationOrder": 94,
    "bismillahPre": true,
    "versesCount": 29,
    "pages": [
      537,
      541
    ],
    "juzStart": 27
  },
  {
    "id": 58,
    "nameSimple": "Al-Mujadila",
    "nameArabic": "المجادلة",
    "translatedName": "The Pleading Woman",
    "revelationPlace": "madinah",
    "revelationOrder": 105,
    "bismillahPre": true,
    "versesCount": 22,
    "pages": [
      542,
      545
    ],
    "juzStart": 28
  },
  {
    "id": 59,
    "nameSimple": "Al-Hashr",
    "nameArabic": "الحشر",
    "translatedName": "The Exile",
    "revelationPlace": "madinah",
    "revelationOrder": 101,
    "bismillahPre": true,
    "versesCount": 24,
    "pages": [
      545,
      548
    ],
    "juzStart": 28
  },
  {
    "id": 60,
    "nameSimple": "Al-Mumtahanah",
    "nameArabic": "الممتحنة",
    "translatedName": "She that is to be examined",
    "revelationPlace": "madinah",
    "revelationOrder": 91,
    "bismillahPre": true,
    "versesCount": 13,
    "pages": [
      549,
      551
    ],
    "juzStart": 28
  },
  {
    "id": 61,
    "nameSimple": "As-Saf",
    "nameArabic": "الصف",
    "translatedName": "The Ranks",
    "revelationPlace": "madinah",
    "revelationOrder": 109,
    "bismillahPre": true,
    "versesCount": 14,
    "pages": [
      551,
      552
    ],
    "juzStart": 28
  },
  {
    "id": 62,
    "nameSimple": "Al-Jumu'ah",
    "nameArabic": "الجمعة",
    "translatedName": "The Congregation, Friday",
    "revelationPlace": "madinah",
    "revelationOrder": 110,
    "bismillahPre": true,
    "versesCount": 11,
    "pages": [
      553,
      554
    ],
    "juzStart": 28
  },
  {
    "id": 63,
    "nameSimple": "Al-Munafiqun",
    "nameArabic": "المنافقون",
    "translatedName": "The Hypocrites",
    "revelationPlace": "madinah",
    "revelationOrder": 104,
    "bismillahPre": true,
    "versesCount": 11,
    "pages": [
      554,
      555
    ],
    "juzStart": 28
  },
  {
    "id": 64,
    "nameSimple": "At-Taghabun",
    "nameArabic": "التغابن",
    "translatedName": "The Mutual Disillusion",
    "revelationPlace": "madinah",
    "revelationOrder": 108,
    "bismillahPre": true,
    "versesCount": 18,
    "pages": [
      556,
      557
    ],
    "juzStart": 28
  },
  {
    "id": 65,
    "nameSimple": "At-Talaq",
    "nameArabic": "الطلاق",
    "translatedName": "The Divorce",
    "revelationPlace": "madinah",
    "revelationOrder": 99,
    "bismillahPre": true,
    "versesCount": 12,
    "pages": [
      558,
      559
    ],
    "juzStart": 28
  },
  {
    "id": 66,
    "nameSimple": "At-Tahrim",
    "nameArabic": "التحريم",
    "translatedName": "The Prohibition",
    "revelationPlace": "madinah",
    "revelationOrder": 107,
    "bismillahPre": true,
    "versesCount": 12,
    "pages": [
      560,
      561
    ],
    "juzStart": 28
  },
  {
    "id": 67,
    "nameSimple": "Al-Mulk",
    "nameArabic": "الملك",
    "translatedName": "The Sovereignty",
    "revelationPlace": "makkah",
    "revelationOrder": 77,
    "bismillahPre": true,
    "versesCount": 30,
    "pages": [
      562,
      564
    ],
    "juzStart": 29
  },
  {
    "id": 68,
    "nameSimple": "Al-Qalam",
    "nameArabic": "القلم",
    "translatedName": "The Pen",
    "revelationPlace": "makkah",
    "revelationOrder": 2,
    "bismillahPre": true,
    "versesCount": 52,
    "pages": [
      564,
      566
    ],
    "juzStart": 29
  },
  {
    "id": 69,
    "nameSimple": "Al-Haqqah",
    "nameArabic": "الحاقة",
    "translatedName": "The Reality",
    "revelationPlace": "makkah",
    "revelationOrder": 78,
    "bismillahPre": true,
    "versesCount": 52,
    "pages": [
      566,
      568
    ],
    "juzStart": 29
  },
  {
    "id": 70,
    "nameSimple": "Al-Ma'arij",
    "nameArabic": "المعارج",
    "translatedName": "The Ascending Stairways",
    "revelationPlace": "makkah",
    "revelationOrder": 79,
    "bismillahPre": true,
    "versesCount": 44,
    "pages": [
      568,
      570
    ],
    "juzStart": 29
  },
  {
    "id": 71,
    "nameSimple": "Nuh",
    "nameArabic": "نوح",
    "translatedName": "Noah",
    "revelationPlace": "makkah",
    "revelationOrder": 71,
    "bismillahPre": true,
    "versesCount": 28,
    "pages": [
      570,
      571
    ],
    "juzStart": 29
  },
  {
    "id": 72,
    "nameSimple": "Al-Jinn",
    "nameArabic": "الجن",
    "translatedName": "The Jinn",
    "revelationPlace": "makkah",
    "revelationOrder": 40,
    "bismillahPre": true,
    "versesCount": 28,
    "pages": [
      572,
      573
    ],
    "juzStart": 29
  },
  {
    "id": 73,
    "nameSimple": "Al-Muzzammil",
    "nameArabic": "المزمل",
    "translatedName": "The Enshrouded One",
    "revelationPlace": "makkah",
    "revelationOrder": 3,
    "bismillahPre": true,
    "versesCount": 20,
    "pages": [
      574,
      575
    ],
    "juzStart": 29
  },
  {
    "id": 74,
    "nameSimple": "Al-Muddaththir",
    "nameArabic": "المدثر",
    "translatedName": "The Cloaked One",
    "revelationPlace": "makkah",
    "revelationOrder": 4,
    "bismillahPre": true,
    "versesCount": 56,
    "pages": [
      575,
      577
    ],
    "juzStart": 29
  },
  {
    "id": 75,
    "nameSimple": "Al-Qiyamah",
    "nameArabic": "القيامة",
    "translatedName": "The Resurrection",
    "revelationPlace": "makkah",
    "revelationOrder": 31,
    "bismillahPre": true,
    "versesCount": 40,
    "pages": [
      577,
      578
    ],
    "juzStart": 29
  },
  {
    "id": 76,
    "nameSimple": "Al-Insan",
    "nameArabic": "الانسان",
    "translatedName": "The Man",
    "revelationPlace": "madinah",
    "revelationOrder": 98,
    "bismillahPre": true,
    "versesCount": 31,
    "pages": [
      578,
      580
    ],
    "juzStart": 29
  },
  {
    "id": 77,
    "nameSimple": "Al-Mursalat",
    "nameArabic": "المرسلات",
    "translatedName": "The Emissaries",
    "revelationPlace": "makkah",
    "revelationOrder": 33,
    "bismillahPre": true,
    "versesCount": 50,
    "pages": [
      580,
      581
    ],
    "juzStart": 29
  },
  {
    "id": 78,
    "nameSimple": "An-Naba",
    "nameArabic": "النبإ",
    "translatedName": "The Tidings",
    "revelationPlace": "makkah",
    "revelationOrder": 80,
    "bismillahPre": true,
    "versesCount": 40,
    "pages": [
      582,
      583
    ],
    "juzStart": 30
  },
  {
    "id": 79,
    "nameSimple": "An-Nazi'at",
    "nameArabic": "النازعات",
    "translatedName": "Those who drag forth",
    "revelationPlace": "makkah",
    "revelationOrder": 81,
    "bismillahPre": true,
    "versesCount": 46,
    "pages": [
      583,
      584
    ],
    "juzStart": 30
  },
  {
    "id": 80,
    "nameSimple": "'Abasa",
    "nameArabic": "عبس",
    "translatedName": "He Frowned",
    "revelationPlace": "makkah",
    "revelationOrder": 24,
    "bismillahPre": true,
    "versesCount": 42,
    "pages": [
      585,
      585
    ],
    "juzStart": 30
  },
  {
    "id": 81,
    "nameSimple": "At-Takwir",
    "nameArabic": "التكوير",
    "translatedName": "The Overthrowing",
    "revelationPlace": "makkah",
    "revelationOrder": 7,
    "bismillahPre": true,
    "versesCount": 29,
    "pages": [
      586,
      586
    ],
    "juzStart": 30
  },
  {
    "id": 82,
    "nameSimple": "Al-Infitar",
    "nameArabic": "الإنفطار",
    "translatedName": "The Cleaving",
    "revelationPlace": "makkah",
    "revelationOrder": 82,
    "bismillahPre": true,
    "versesCount": 19,
    "pages": [
      587,
      587
    ],
    "juzStart": 30
  },
  {
    "id": 83,
    "nameSimple": "Al-Mutaffifin",
    "nameArabic": "المطففين",
    "translatedName": "The Defrauding",
    "revelationPlace": "makkah",
    "revelationOrder": 86,
    "bismillahPre": true,
    "versesCount": 36,
    "pages": [
      587,
      589
    ],
    "juzStart": 30
  },
  {
    "id": 84,
    "nameSimple": "Al-Inshiqaq",
    "nameArabic": "الإنشقاق",
    "translatedName": "The Sundering",
    "revelationPlace": "makkah",
    "revelationOrder": 83,
    "bismillahPre": true,
    "versesCount": 25,
    "pages": [
      589,
      589
    ],
    "juzStart": 30
  },
  {
    "id": 85,
    "nameSimple": "Al-Buruj",
    "nameArabic": "البروج",
    "translatedName": "The Mansions of the Stars",
    "revelationPlace": "makkah",
    "revelationOrder": 27,
    "bismillahPre": true,
    "versesCount": 22,
    "pages": [
      590,
      590
    ],
    "juzStart": 30
  },
  {
    "id": 86,
    "nameSimple": "At-Tariq",
    "nameArabic": "الطارق",
    "translatedName": "The Nightcommer",
    "revelationPlace": "makkah",
    "revelationOrder": 36,
    "bismillahPre": true,
    "versesCount": 17,
    "pages": [
      591,
      591
    ],
    "juzStart": 30
  },
  {
    "id": 87,
    "nameSimple": "Al-A'la",
    "nameArabic": "الأعلى",
    "translatedName": "The Most High",
    "revelationPlace": "makkah",
    "revelationOrder": 8,
    "bismillahPre": true,
    "versesCount": 19,
    "pages": [
      591,
      592
    ],
    "juzStart": 30
  },
  {
    "id": 88,
    "nameSimple": "Al-Ghashiyah",
    "nameArabic": "الغاشية",
    "translatedName": "The Overwhelming",
    "revelationPlace": "makkah",
    "revelationOrder": 68,
    "bismillahPre": true,
    "versesCount": 26,
    "pages": [
      592,
      592
    ],
    "juzStart": 30
  },
  {
    "id": 89,
    "nameSimple": "Al-Fajr",
    "nameArabic": "الفجر",
    "translatedName": "The Dawn",
    "revelationPlace": "makkah",
    "revelationOrder": 10,
    "bismillahPre": true,
    "versesCount": 30,
    "pages": [
      593,
      594
    ],
    "juzStart": 30
  },
  {
    "id": 90,
    "nameSimple": "Al-Balad",
    "nameArabic": "البلد",
    "translatedName": "The City",
    "revelationPlace": "makkah",
    "revelationOrder": 35,
    "bismillahPre": true,
    "versesCount": 20,
    "pages": [
      594,
      594
    ],
    "juzStart": 30
  },
  {
    "id": 91,
    "nameSimple": "Ash-Shams",
    "nameArabic": "الشمس",
    "translatedName": "The Sun",
    "revelationPlace": "makkah",
    "revelationOrder": 26,
    "bismillahPre": true,
    "versesCount": 15,
    "pages": [
      595,
      595
    ],
    "juzStart": 30
  },
  {
    "id": 92,
    "nameSimple": "Al-Layl",
    "nameArabic": "الليل",
    "translatedName": "The Night",
    "revelationPlace": "makkah",
    "revelationOrder": 9,
    "bismillahPre": true,
    "versesCount": 21,
    "pages": [
      595,
      596
    ],
    "juzStart": 30
  },
  {
    "id": 93,
    "nameSimple": "Ad-Duhaa",
    "nameArabic": "الضحى",
    "translatedName": "The Morning Hours",
    "revelationPlace": "makkah",
    "revelationOrder": 11,
    "bismillahPre": true,
    "versesCount": 11,
    "pages": [
      596,
      596
    ],
    "juzStart": 30
  },
  {
    "id": 94,
    "nameSimple": "Ash-Sharh",
    "nameArabic": "الشرح",
    "translatedName": "The Relief",
    "revelationPlace": "makkah",
    "revelationOrder": 12,
    "bismillahPre": true,
    "versesCount": 8,
    "pages": [
      596,
      596
    ],
    "juzStart": 30
  },
  {
    "id": 95,
    "nameSimple": "At-Tin",
    "nameArabic": "التين",
    "translatedName": "The Fig",
    "revelationPlace": "makkah",
    "revelationOrder": 28,
    "bismillahPre": true,
    "versesCount": 8,
    "pages": [
      597,
      597
    ],
    "juzStart": 30
  },
  {
    "id": 96,
    "nameSimple": "Al-'Alaq",
    "nameArabic": "العلق",
    "translatedName": "The Clot",
    "revelationPlace": "makkah",
    "revelationOrder": 1,
    "bismillahPre": true,
    "versesCount": 19,
    "pages": [
      597,
      597
    ],
    "juzStart": 30
  },
  {
    "id": 97,
    "nameSimple": "Al-Qadr",
    "nameArabic": "القدر",
    "translatedName": "The Power",
    "revelationPlace": "makkah",
    "revelationOrder": 25,
    "bismillahPre": true,
    "versesCount": 5,
    "pages": [
      598,
      598
    ],
    "juzStart": 30
  },
  {
    "id": 98,
    "nameSimple": "Al-Bayyinah",
    "nameArabic": "البينة",
    "translatedName": "The Clear Proof",
    "revelationPlace": "madinah",
    "revelationOrder": 100,
    "bismillahPre": true,
    "versesCount": 8,
    "pages": [
      598,
      599
    ],
    "juzStart": 30
  },
  {
    "id": 99,
    "nameSimple": "Az-Zalzalah",
    "nameArabic": "الزلزلة",
    "translatedName": "The Earthquake",
    "revelationPlace": "madinah",
    "revelationOrder": 93,
    "bismillahPre": true,
    "versesCount": 8,
    "pages": [
      599,
      599
    ],
    "juzStart": 30
  },
  {
    "id": 100,
    "nameSimple": "Al-'Adiyat",
    "nameArabic": "العاديات",
    "translatedName": "The Courser",
    "revelationPlace": "makkah",
    "revelationOrder": 14,
    "bismillahPre": true,
    "versesCount": 11,
    "pages": [
      599,
      600
    ],
    "juzStart": 30
  },
  {
    "id": 101,
    "nameSimple": "Al-Qari'ah",
    "nameArabic": "القارعة",
    "translatedName": "The Calamity",
    "revelationPlace": "makkah",
    "revelationOrder": 30,
    "bismillahPre": true,
    "versesCount": 11,
    "pages": [
      600,
      600
    ],
    "juzStart": 30
  },
  {
    "id": 102,
    "nameSimple": "At-Takathur",
    "nameArabic": "التكاثر",
    "translatedName": "The Rivalry in world increase",
    "revelationPlace": "makkah",
    "revelationOrder": 16,
    "bismillahPre": true,
    "versesCount": 8,
    "pages": [
      600,
      600
    ],
    "juzStart": 30
  },
  {
    "id": 103,
    "nameSimple": "Al-'Asr",
    "nameArabic": "العصر",
    "translatedName": "The Declining Day",
    "revelationPlace": "makkah",
    "revelationOrder": 13,
    "bismillahPre": true,
    "versesCount": 3,
    "pages": [
      601,
      601
    ],
    "juzStart": 30
  },
  {
    "id": 104,
    "nameSimple": "Al-Humazah",
    "nameArabic": "الهمزة",
    "translatedName": "The Traducer",
    "revelationPlace": "makkah",
    "revelationOrder": 32,
    "bismillahPre": true,
    "versesCount": 9,
    "pages": [
      601,
      601
    ],
    "juzStart": 30
  },
  {
    "id": 105,
    "nameSimple": "Al-Fil",
    "nameArabic": "الفيل",
    "translatedName": "The Elephant",
    "revelationPlace": "makkah",
    "revelationOrder": 19,
    "bismillahPre": true,
    "versesCount": 5,
    "pages": [
      601,
      601
    ],
    "juzStart": 30
  },
  {
    "id": 106,
    "nameSimple": "Quraysh",
    "nameArabic": "قريش",
    "translatedName": "Quraysh",
    "revelationPlace": "makkah",
    "revelationOrder": 29,
    "bismillahPre": true,
    "versesCount": 4,
    "pages": [
      602,
      602
    ],
    "juzStart": 30
  },
  {
    "id": 107,
    "nameSimple": "Al-Ma'un",
    "nameArabic": "الماعون",
    "translatedName": "The Small kindnesses",
    "revelationPlace": "makkah",
    "revelationOrder": 17,
    "bismillahPre": true,
    "versesCount": 7,
    "pages": [
      602,
      602
    ],
    "juzStart": 30
  },
  {
    "id": 108,
    "nameSimple": "Al-Kawthar",
    "nameArabic": "الكوثر",
    "translatedName": "The Abundance",
    "revelationPlace": "makkah",
    "revelationOrder": 15,
    "bismillahPre": true,
    "versesCount": 3,
    "pages": [
      602,
      602
    ],
    "juzStart": 30
  },
  {
    "id": 109,
    "nameSimple": "Al-Kafirun",
    "nameArabic": "الكافرون",
    "translatedName": "The Disbelievers",
    "revelationPlace": "makkah",
    "revelationOrder": 18,
    "bismillahPre": true,
    "versesCount": 6,
    "pages": [
      603,
      603
    ],
    "juzStart": 30
  },
  {
    "id": 110,
    "nameSimple": "An-Nasr",
    "nameArabic": "النصر",
    "translatedName": "The Divine Support",
    "revelationPlace": "madinah",
    "revelationOrder": 114,
    "bismillahPre": true,
    "versesCount": 3,
    "pages": [
      603,
      603
    ],
    "juzStart": 30
  },
  {
    "id": 111,
    "nameSimple": "Al-Masad",
    "nameArabic": "المسد",
    "translatedName": "The Palm Fiber",
    "revelationPlace": "makkah",
    "revelationOrder": 6,
    "bismillahPre": true,
    "versesCount": 5,
    "pages": [
      603,
      603
    ],
    "juzStart": 30
  },
  {
    "id": 112,
    "nameSimple": "Al-Ikhlas",
    "nameArabic": "الإخلاص",
    "translatedName": "The Sincerity",
    "revelationPlace": "makkah",
    "revelationOrder": 22,
    "bismillahPre": true,
    "versesCount": 4,
    "pages": [
      604,
      604
    ],
    "juzStart": 30
  },
  {
    "id": 113,
    "nameSimple": "Al-Falaq",
    "nameArabic": "الفلق",
    "translatedName": "The Daybreak",
    "revelationPlace": "makkah",
    "revelationOrder": 20,
    "bismillahPre": true,
    "versesCount": 5,
    "pages": [
      604,
      604
    ],
    "juzStart": 30
  },
  {
    "id": 114,
    "nameSimple": "An-Nas",
    "nameArabic": "الناس",
    "translatedName": "Mankind",
    "revelationPlace": "makkah",
    "revelationOrder": 21,
    "bismillahPre": true,
    "versesCount": 6,
    "pages": [
      604,
      604
    ],
    "juzStart": 30
  }
];

export const JUZS: JuzMeta[] = [
  {
    "juzNumber": 1,
    "startSurah": 1,
    "startAyah": 1
  },
  {
    "juzNumber": 2,
    "startSurah": 2,
    "startAyah": 142
  },
  {
    "juzNumber": 3,
    "startSurah": 2,
    "startAyah": 253
  },
  {
    "juzNumber": 4,
    "startSurah": 3,
    "startAyah": 93
  },
  {
    "juzNumber": 5,
    "startSurah": 4,
    "startAyah": 24
  },
  {
    "juzNumber": 6,
    "startSurah": 4,
    "startAyah": 148
  },
  {
    "juzNumber": 7,
    "startSurah": 5,
    "startAyah": 82
  },
  {
    "juzNumber": 8,
    "startSurah": 6,
    "startAyah": 111
  },
  {
    "juzNumber": 9,
    "startSurah": 7,
    "startAyah": 88
  },
  {
    "juzNumber": 10,
    "startSurah": 8,
    "startAyah": 41
  },
  {
    "juzNumber": 11,
    "startSurah": 9,
    "startAyah": 93
  },
  {
    "juzNumber": 12,
    "startSurah": 11,
    "startAyah": 6
  },
  {
    "juzNumber": 13,
    "startSurah": 12,
    "startAyah": 53
  },
  {
    "juzNumber": 14,
    "startSurah": 15,
    "startAyah": 1
  },
  {
    "juzNumber": 15,
    "startSurah": 17,
    "startAyah": 1
  },
  {
    "juzNumber": 16,
    "startSurah": 18,
    "startAyah": 75
  },
  {
    "juzNumber": 17,
    "startSurah": 21,
    "startAyah": 1
  },
  {
    "juzNumber": 18,
    "startSurah": 23,
    "startAyah": 1
  },
  {
    "juzNumber": 19,
    "startSurah": 25,
    "startAyah": 21
  },
  {
    "juzNumber": 20,
    "startSurah": 27,
    "startAyah": 56
  },
  {
    "juzNumber": 21,
    "startSurah": 29,
    "startAyah": 46
  },
  {
    "juzNumber": 22,
    "startSurah": 33,
    "startAyah": 31
  },
  {
    "juzNumber": 23,
    "startSurah": 36,
    "startAyah": 28
  },
  {
    "juzNumber": 24,
    "startSurah": 39,
    "startAyah": 32
  },
  {
    "juzNumber": 25,
    "startSurah": 41,
    "startAyah": 47
  },
  {
    "juzNumber": 26,
    "startSurah": 46,
    "startAyah": 1
  },
  {
    "juzNumber": 27,
    "startSurah": 51,
    "startAyah": 31
  },
  {
    "juzNumber": 28,
    "startSurah": 58,
    "startAyah": 1
  },
  {
    "juzNumber": 29,
    "startSurah": 67,
    "startAyah": 1
  },
  {
    "juzNumber": 30,
    "startSurah": 78,
    "startAyah": 1
  }
];

export function getChapterMeta(id: number): ChapterMeta {
  return CHAPTERS[id - 1] ?? CHAPTERS[0];
}

export function getSurahsForJuz(juzNumber: number): number[] {
  const idx = juzNumber - 1;
  const current = JUZS[idx];
  if (!current) return [];
  const next = JUZS[idx + 1];
  const startSurah = current.startSurah;
  const endSurah = !next
    ? 114
    : next.startAyah === 1
      ? Math.max(startSurah, next.startSurah - 1)
      : next.startSurah;

  const ids: number[] = [];
  for (let s = startSurah; s <= endSurah; s++) {
    ids.push(s);
  }
  return ids;
}
