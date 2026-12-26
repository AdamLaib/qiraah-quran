export interface UthmaniToken {
  text: string;
  isSignOnly: boolean;
  wordPosition: number | null; // 1-based Quranic Corpus word index, null for standalone Waqf/Rub symbols
}

export interface ArabicSignExplanation {
  symbol: string;
  codePoint: string;
  nameDe: string;
  nameAr: string;
  category: "Vokalzeichen" | "Uthmani / Tajweed" | "Pausenzeichen (Waqf)";
  description: string;
}

export interface MorphWordRecord {
  r?: string; // Arabic root e.g. "رحم"
  l?: string; // Lemma e.g. "رَحْمٰن"
  p: string; // Primary POS ("N" | "V" | "P")
  s: Array<[string, string, string]>; // [form, pos, rawFeatures]
}

export interface RootIndexEntry {
  c: number; // total occurrences in the Quran
  l: string[]; // top derived lemmas
  e: string[]; // sample verse keys ("1:1", ...)
}

export interface WordGloss {
  position: number;
  translation: string;
  transliteration: string;
  audioUrl: string | null;
}

export interface SegmentExplanation {
  form: string;
  role: "Präfix" | "Stamm" | "Suffix";
  posLabel: string;
  tags: string[];
  verbFormNote?: string;
}

const STANDALONE_SIGN_RE = /^[\u06D6-\u06ED\u06DE\u06E9]+$/;

/**
 * Splits a Quran.com Uthmani verse string into clickable tokens while keeping
 * 1-based word positions 100% aligned with the Quranic Arabic Corpus morphology dataset.
 */
export function tokenizeUthmaniVerse(textUthmani: string): UthmaniToken[] {
  const parts = textUthmani.trim().split(/\s+/).filter(Boolean);
  let pos = 0;
  return parts.map((text) => {
    if (STANDALONE_SIGN_RE.test(text)) {
      return { text, isSignOnly: true, wordPosition: null };
    }
    pos += 1;
    return { text, isSignOnly: false, wordPosition: pos };
  });
}

// Comprehensive map of Arabic diacritics, Uthmani script marks, Tajweed cues, and Waqf pause signs
const SIGN_CATALOG: Record<string, Omit<ArabicSignExplanation, "codePoint">> = {
  "\u064E": {
    symbol: "ـَ",
    nameDe: "Fatha",
    nameAr: "فَتْحَة",
    category: "Vokalzeichen",
    description: "Kurzer „a“-Vokal über dem Buchstaben (bei dumpfen Lauten wie ق/ص eher dunkles „a“).",
  },
  "\u0650": {
    symbol: "ـِ",
    nameDe: "Kasra",
    nameAr: "كَسْرَة",
    category: "Vokalzeichen",
    description: "Kurzer „i“-Vokal unter dem Buchstaben; markiert am Wortende oft den Genitiv (Jarr).",
  },
  "\u064F": {
    symbol: "ـُ",
    nameDe: "Damma",
    nameAr: "ضَمَّة",
    category: "Vokalzeichen",
    description: "Kurzer „u“-Vokal über dem Buchstaben; markiert am Wortende oft den Nominativ (Raf').",
  },
  "\u0652": {
    symbol: "ـْ",
    nameDe: "Sukun",
    nameAr: "سُكُون",
    category: "Vokalzeichen",
    description: "Vokallosigkeit — der Konsonant wird ohne folgenden Vokal direkt ausgesprochen.",
  },
  "\u06E1": {
    symbol: "ـۡ",
    nameDe: "Uthmani Sukun (Ra's al-Kha)",
    nameAr: "رَأْس الْخَاء",
    category: "Uthmani / Tajweed",
    description: "Kleine geschwungene Sukun-Form im Madani-Mushaf: Der Buchstabe wird deutlich und vokallos (Izhar) gesprochen.",
  },
  "\u0651": {
    symbol: "ـّ",
    nameDe: "Shadda (Verdopplung)",
    nameAr: "شَدَّة",
    category: "Vokalzeichen",
    description: "Verdoppelt den Konsonanten (Kräftige Betonung). Bei نّ oder مّ entsteht eine Ghunnah (2 Zählzeiten Nasalton).",
  },
  "\u064B": {
    symbol: "ـً",
    nameDe: "Fathatan (Tanwin „-an“)",
    nameAr: "تَنْوِين فَتْح",
    category: "Vokalzeichen",
    description: "Unbestimmte Akkusativ-Endung „-an“. Bei einer Pause am Versende meist als langes „-ā“ gesprochen (Madd 'Iwad).",
  },
  "\u064D": {
    symbol: "ـٍ",
    nameDe: "Kasratan (Tanwin „-in“)",
    nameAr: "تَنْوِين كَسْر",
    category: "Vokalzeichen",
    description: "Unbestimmte Genitiv-Endung „-in“. Bei parallelen Strichen deutliche Aussprache, bei versetzten Strichen Idgham/Ikhfa.",
  },
  "\u064C": {
    symbol: "ـٌ",
    nameDe: "Dammatan (Tanwin „-un“)",
    nameAr: "تَنْوِين ضَمّ",
    category: "Vokalzeichen",
    description: "Unbestimmte Nominativ-Endung „-un“ am Wortende.",
  },
  "\u06F0": {
    symbol: "ـࣰ",
    nameDe: "Offenes Fathatan",
    nameAr: "تَنْوِين فَتْح",
    category: "Uthmani / Tajweed",
    description: "Versetztes Tanwin „-an“ — Tajweed-Hinweis auf Verschmelzung (Idgham) oder Verbergen (Ikhfa) mit dem nächsten Laut.",
  },
  "\u08F0": {
    symbol: "ـࣰ",
    nameDe: "Offenes Fathatan (Tajweed)",
    nameAr: "تَنْوِين مُتَتَابِع",
    category: "Uthmani / Tajweed",
    description: "Versetztes Tanwin „-an“ — weist im Mushaf auf Idgham (Verschmelzung) oder Ikhfa (Verbergen) hin.",
  },
  "\u08F1": {
    symbol: "ـࣱ",
    nameDe: "Offenes Dammatan (Tajweed)",
    nameAr: "تَنْوِين مُتَتَابِع",
    category: "Uthmani / Tajweed",
    description: "Versetztes Tanwin „-un“ — weist auf Idgham oder Ikhfa mit dem folgenden Buchstaben hin.",
  },
  "\u08F2": {
    symbol: "ـࣲ",
    nameDe: "Offenes Kasratan (Tajweed)",
    nameAr: "تَنْوِين مُتَتَابِع",
    category: "Uthmani / Tajweed",
    description: "Versetztes Tanwin „-in“ — weist auf Idgham oder Ikhfa mit dem folgenden Buchstaben hin.",
  },
  "\u0671": {
    symbol: "ٱ",
    nameDe: "Hamzat al-Wasl (Verbindungs-Hamza)",
    nameAr: "هَمْزَةُ الْوَصْل",
    category: "Uthmani / Tajweed",
    description: "Kleines Sad (ص) über dem Alif: Fällt beim flüssigen Weiterlesen weg und wird nur ausgesprochen, wenn man mit diesem Wort neu beginnt.",
  },
  "\u0670": {
    symbol: "ـٰ",
    nameDe: "Alif Khanjariyyah (Dolch-Alif)",
    nameAr: "أَلِف خَنْجَرِيَّة",
    category: "Uthmani / Tajweed",
    description: "Kleines senkrechtes Alif über dem Buchstaben: Wird genau wie ein normales langes „ā“ (2 Zählzeiten) gedehnt (z. B. ٱلرَّحْمَـٰنِ).",
  },
  "\u0653": {
    symbol: "ـٓ",
    nameDe: "Maddah (Dehnungszeichen)",
    nameAr: "عَلَامَةُ الْمَدّ",
    category: "Uthmani / Tajweed",
    description: "Zeigt eine verlängerte Vokaldehnung (Madd) über 4 bis 6 Zählzeiten an — meist vor einem Hamza oder einer Shadda.",
  },
  "\u06E5": {
    symbol: "ۥ",
    nameDe: "Kleines Waw (Madd Silah)",
    nameAr: "وَاو صَغِيرَة",
    category: "Uthmani / Tajweed",
    description: "Kleines angehängtes Waw nach dem Pronomen „-hu“: Dehnt das „u“ beim Weiterlesen auf 2 Zählzeiten (fällt bei Pause weg).",
  },
  "\u06E6": {
    symbol: "ۦ",
    nameDe: "Kleines Ya (Madd Silah)",
    nameAr: "يَاء صَغِيرَة",
    category: "Uthmani / Tajweed",
    description: "Kleines angehängtes Ya nach dem Pronomen „-hi“: Dehnt das „i“ beim Weiterlesen auf 2 Zählzeiten (fällt bei Pause weg).",
  },
  "\u06DF": {
    symbol: "ـ۟",
    nameDe: "Sifr Mustadir (Kleiner Kreis)",
    nameAr: "صِفْر مُسْتَدِير",
    category: "Uthmani / Tajweed",
    description: "Kleiner runder Kreis über einem Buchstaben (meist Alif nach Waw wie كَفَرُوا۟): Dieser Buchstabe ist stumm und wird nie gesprochen.",
  },
  "\u06E0": {
    symbol: "ـ۠",
    nameDe: "Sifr Mustatil (Stehendes Oval)",
    nameAr: "صِفْر مُسْتَطِيل",
    category: "Uthmani / Tajweed",
    description: "Aufrechtes Oval über Alif (z. B. أَنَا۠): Beim Weiterlesen stumm, wird aber beim Anhalten an diesem Wort als langes „ā“ gesprochen.",
  },
  "\u06E2": {
    symbol: "ـۢ",
    nameDe: "Kleines hohes Mim (Iqlab)",
    nameAr: "مِيم الْإِقْلَاب",
    category: "Uthmani / Tajweed",
    description: "Iqlab-Regel: Ein vokalloses Nun (ن) oder Tanwin vor Ba (ب) wird in ein leichtes, nasales „m“ (2 Zählzeiten Ghunnah) umgewandelt.",
  },
  "\u06ED": {
    symbol: "ـۭ",
    nameDe: "Kleines tiefes Mim (Iqlab)",
    nameAr: "مِيم الْإِقْلَاب",
    category: "Uthmani / Tajweed",
    description: "Iqlab-Regel bei Kasratan: Verwandelt den n-Laut vor Ba (ب) in ein nasales „m“ mit 2 Zählzeiten Ghunnah.",
  },
  "\u0654": {
    symbol: "ـٔ",
    nameDe: "Hamza oben",
    nameAr: "هَمْزَة",
    category: "Vokalzeichen",
    description: "Fester Stimmansatz (Glottisschlag) über einem Trägerbuchstaben.",
  },
  "\u0655": {
    symbol: "ـٕ",
    nameDe: "Hamza unten",
    nameAr: "هَمْزَة تَحْتِيَّة",
    category: "Vokalzeichen",
    description: "Fester Stimmansatz (Glottisschlag) unter dem Alif (meist mit Kasra „i“).",
  },
  "\u0640": {
    symbol: "ـ",
    nameDe: "Tatwil (Verbindungslinie)",
    nameAr: "تَطْوِيل / كَشِيدَة",
    category: "Uthmani / Tajweed",
    description: "Typografische Verlängerung der Grundlinie, damit Zeichen wie das Dolch-Alif klar und gut lesbar stehen.",
  },
  "\u06D6": {
    symbol: "ۖ",
    nameDe: "Al-Wasl Awla (Weiterlesen bevorzugt)",
    nameAr: "صلى — الْوَصْلُ أَوْلَى",
    category: "Pausenzeichen (Waqf)",
    description: "Ein Anhalten ist erlaubt, aber das flüssige Weiterlesen ist inhaltlich besser.",
  },
  "\u06D7": {
    symbol: "ۗ",
    nameDe: "Al-Waqf Awla (Anhalten bevorzugt)",
    nameAr: "قلى — الْوَقْفُ أَوْلَى",
    category: "Pausenzeichen (Waqf)",
    description: "Weiterlesen ist erlaubt, aber eine Pause an dieser Stelle ist inhaltlich klarer und bevorzugt.",
  },
  "\u06D8": {
    symbol: "ۘ",
    nameDe: "Waqf Lazim (Pflichtpause)",
    nameAr: "مـ — وَقْف لَازِم",
    category: "Pausenzeichen (Waqf)",
    description: "Notwendige Pause: Ohne Pause an dieser Stelle könnte sich der Satzsinn ungewollt verändern.",
  },
  "\u06D9": {
    symbol: "ۙ",
    nameDe: "La Waqf (Nicht anhalten)",
    nameAr: "لا — لَا وَقْف",
    category: "Pausenzeichen (Waqf)",
    description: "Hier nicht anhalten — der Satz ist inhaltlich noch nicht abgeschlossen (falls Atem ausgeht, kurz davor neu ansetzen).",
  },
  "\u06DA": {
    symbol: "ۚ",
    nameDe: "Waqf Ja'iz (Freie Pause)",
    nameAr: "ج — وَقْف جَائِز",
    category: "Pausenzeichen (Waqf)",
    description: "Anhalten und Weiterlesen sind hier beide gleichermaßen gut und zulässig.",
  },
  "\u06DB": {
    symbol: "ۛ",
    nameDe: "Mu'anaqah (Paarpause)",
    nameAr: "مُعَانَقَة",
    category: "Pausenzeichen (Waqf)",
    description: "Erscheint immer paarweise: Du darfst an einer der beiden Stellen anhalten — aber nicht an beiden.",
  },
  "\u06DE": {
    symbol: "۞",
    nameDe: "Rub el-Hizb",
    nameAr: "رُبْع الْحِزْب",
    category: "Pausenzeichen (Waqf)",
    description: "Strukturzeichen des Mushaf: Markiert den Beginn eines neuen Viertel-Hizb (1/8 eines Juz).",
  },
  "\u06E9": {
    symbol: "۩",
    nameDe: "Sajdah-Zeichen (Niederwerfung)",
    nameAr: "سَجْدَةُ التِّلَاوَة",
    category: "Pausenzeichen (Waqf)",
    description: "Markiert eine Sajdah-Stelle: Beim Lesen oder Hören dieser Ayah ist eine Niederwerfung (Sajdat at-Tilawah) empfohlen.",
  },
};

/**
 * Analyzes every Unicode diacritic, Uthmani Tajweed cue, and Waqf mark present inside a word/token.
 */
export function analyzeArabicSigns(text: string): ArabicSignExplanation[] {
  const seen = new Set<string>();
  const results: ArabicSignExplanation[] = [];

  for (const ch of text) {
    if (seen.has(ch)) continue;
    const entry = SIGN_CATALOG[ch];
    if (entry) {
      seen.add(ch);
      const cp = `U+${ch.codePointAt(0)?.toString(16).toUpperCase().padStart(4, "0")}`;
      results.push({ ...entry, codePoint: cp });
    }
  }
  return results;
}

// Curated German core meanings for high-frequency & thematically central Quranic Arabic roots
export const ROOT_LEXICON_DE: Record<string, string> = {
  رحم: "Barmherzigkeit, Güte, liebevolle Fürsorge (verwandt mit „Rahim“ = Mutterleib: umhüllendes, bewahrendes Erbarmen).",
  أله: "Gottheit, Anbetungswürdigkeit, innigste Zuwendung — daraus der Eigenname Allah (ٱللَّه).",
  ربب: "Herr sein, erziehen, nähren, Schritt für Schritt zur Vollendung führen (Rabb).",
  سمو: "Höhe, Erhabenheit, Name/Kennzeichen — daraus „Ism“ (Name) und „Sama'“ (Himmel).",
  حمد: "Lob, Dank und Anerkennung aus Liebe und Bewunderung für vollkommene Eigenschaften.",
  علم: "Wissen, Kennen, Zeichen — daraus „'Ilm“ (Wissen), „'Alim“ (Allwissend) und „'Alamin“ (Welten).",
  ملك: "Herrschaft, Eigentum, volle Verfügungsgewalt — daraus „Malik“ (König/Herrscher) und „Mulk“ (Herrschaft).",
  يوم: "Tag, Zeitabschnitt, bestimmter Augenblick (oft Tag des Gerichts: Yaum ad-Din).",
  دين: "Vergeltung, Rechenschaft, Lebensweg, Hingabe und Religion (Din).",
  عبد: "Dienen, Anbeten, demütige Hingabe — daraus „'Abd“ (Diener) und „'Ibadah“ (Gottesdienst).",
  عون: "Hilfe, Beistand, Unterstützung (z. B. „nasta'in“ = wir bitten um Hilfe).",
  هدي: "Rechtleitung, sanftes Führen zum richtigen Ziel, Geschenk (Huda).",
  صرط: "Breiter, klarer, gerader Weg (Sirat).",
  قوم: "Stehen, Aufrichten, Beständigkeit, Gemeinschaft — daraus „Mustaqim“ (gerade/aufrecht) und „Qaum“ (Volk).",
  نعم: "Gnade, Wohltat, Sanftheit, Segen (Ni'mah).",
  غضب: "Zorn, Missfallen, Entrüstung.",
  ضلل: "Irregehen, den Weg verlieren, abirren (Dalal).",
  برك: "Segen, Fülle, dauerhaftes Gutes und Beständigkeit — daraus „Tabaraka“ (Gesegnet/Erhaben ist Er).",
  يدي: "Hand, Macht, Besitz, Verfügung (Yad).",
  قدر: "Macht, Maß, Bestimmen, Festlegen — daraus „Qadir“ (Allmächtig) und „Qadr“ (Bestimmung).",
  خلق: "Erschaffen, nach genauem Maß formen, Charakter (Khalq / Khuluq).",
  موت: "Tod, Leblosigkeit, Stillstand (Maut).",
  حيي: "Leben, Lebendigkeit, Schamhaftigkeit — daraus „Hayah“ (Leben) und „Al-Hayy“ (der Lebendige).",
  بلو: "Prüfen, auf die Probe stellen, um das Innere sichtbar zu machen (Ibtila').",
  حسن: "Schönheit, Güte, Exzellenz und Aufrichtigkeit im Handeln (Ihsan / Ahsan).",
  عمل: "Handeln, Tun, bewusstes Werk ('Amal).",
  عزز: "Macht, Unüberwindbarkeit, Würde und Seltenheit ('Aziz / 'Izzah).",
  غفر: "Vergeben, schützend bedecken und vor den Folgen bewahren (Ghafur / Maghfirah).",
  سبع: "Sieben (Zahl der Vollständigkeit, z. B. sieben Himmel).",
  طبق: "Schicht auf Schicht, genau aufeinander passend (Tibaqan).",
  رأي: "Sehen, Erblicken, inneres Erkennen und Einsicht.",
  فوت: "Abweichung, Lücke, Unstimmigkeit, Vorbeigehen (Tafawut).",
  رجع: "Zurückkehren, wiederholen, zurückwenden.",
  بصر: "Sehen, Blick, Einsicht und klares Erkennen (Basar / Basirah).",
  فطر: "Spalten, Riss, ursprüngliche Schöpfungsnatur (Fitr / Fitrah).",
  قلب: "Herz, Innerstes; sich umwenden, verändern (Qalb / Yanqalib).",
  زين: "Schmücken, verschönern, anziehend machen (Zinah).",
  دنو: "Nähe, das Naheliegende — daraus „Dunya“ (das Diesseits / der nächste Himmel).",
  صبح: "Morgen, Licht, Leuchte (Misbah = Lampe/Stern).",
  جعل: "Machen, einsetzen, verwandeln, zu etwas bestimmen.",
  كفر: "Verdecken, verbergen, leugnen, undankbar sein (Kufr).",
  عذب: "Strafe, Qual; ursprünglich auch „süßes Wasser“ (im Stamm II: strafen).",
  جهنم: "Die Hölle (Jahannam).",
  بأس: "Stärke, Härte, Unglück; „bi'sa“ = wie schlimm ist!",
  صير: "Werden, gelangen, Endziel/Rückkehrort (Masir).",
  أمن: "Sicherheit, Vertrauen, innerer Friede und Glaube (Iman / Aman).",
  سلم: "Unversehrtheit, Friede, Hingabe (Salam / Islam).",
  صبر: "Standhaftigkeit, Geduld, sich selbst festhalten (Sabr).",
  شكر: "Dankbarkeit, Anerkennung einer Wohltat durch Herz, Zunge und Tat (Shukr).",
  ذكر: "Gedenken, Erinnern, Ermahnung, Erwähnen (Dhikr).",
  فكر: "Nachdenken, reflektieren, gedanklich durchdringen (Tafakkur).",
  عقل: "Verstand, begreifen, Zusammenhänge binden ('Aql).",
  نفس: "Seele, Selbst, Atem, Person (Nafs).",
  روح: "Geist, Lebenshauch, Offenbarung, Erleichterung (Ruh).",
  نور: "Licht, Erleuchtung, Klarheit (Nur).",
  ظلم: "Dunkelheit, Unrecht, etwas an den falschen Platz setzen (Zulm).",
  حقق: "Wahrheit, Recht, Feststehen, Wirklichkeit (Haqq).",
  صدق: "Wahrhaftigkeit, Aufrichtigkeit, Bestätigen (Sidq / Sadaqah).",
  كذب: "Lüge, für unwahr erklären, leugnen (Kadhib).",
  عدل: "Gerechtigkeit, Ausgleich, Gleichgewicht ('Adl).",
  كتب: "Schreiben, Vorschreiben, Buch, Bestimmung (Kitab).",
  قرأ: "Lesen, Vortragen, Sammeln — daraus „Qur'an“.",
  تلو: "Verlesen, folgen, rezitieren (Tilawah).",
  قول: "Sprechen, Sagen, Wort, Aussage (Qaul).",
  سمع: "Hören, Zuhören, Gehorchen (Sam').",
  نزل: "Herabkommen, Herabsenden (Offenbarung: Tanzil).",
  رسل: "Senden, Botschaft überbringen — daraus „Rasul“ (Gesandter).",
  نبأ: "Wichtige Nachricht, Kunde — daraus „Nabi“ (Prophet).",
  أيي: "Zeichen, Wunder, Vers (Ayah).",
  صلو: "Gebet, Verbindung, Segenswunsch (Salah).",
  زكو: "Reinheit, Wachstum, Läuterung (Zakah / Tazkiyah).",
  توب: "Umkehr, Reue, sich wieder zuwenden (Tawbah).",
  رزق: "Versorgung, Lebensunterhalt, jede Gabe Gottes (Rizq).",
  خير: "Gutes, Wahl, Vorzug (Khair).",
  شرر: "Übel, Schaden, Bosheit (Sharr).",
  جنن: "Verbergen, bedecken — daraus „Jannah“ (dicht bewachsener Garten/Paradies) und „Jinn“.",
  نور2: "Licht.",
  أرض: "Erde, Boden, Land (Ard).",
  شمس: "Sonne (Shams).",
  قمر: "Mond (Qamar).",
  ليل: "Nacht (Lail).",
  نهر: "Tag/Helligkeit (Nahar) sowie fließender Fluss (Nahr).",
  بحر: "Meer, Weite (Bahr).",
  ماء: "Wasser (Ma').",
  موه: "Wasser, Lebensquelle (Ma').",
  جبل: "Berg, festes Fundament (Jabal).",
  شهد: "Bezeugen, anwesend sein, mit eigenen Augen sehen (Shahadah / Shahid).",
  عرف: "Kennen, Erkennen, das allgemein als gut Bekannte (Ma'ruf).",
  حكم: "Weisheit, Urteilen, Festigen, Entscheiden (Hikmah / Hukm).",
  قضي: "Entscheiden, Vollenden, Beschließen (Qada').",
  أمر: "Befehl, Angelegenheit, Führung (Amr).",
  طوع: "Gehorsam, freiwillige Fügsamkeit (Ta'ah).",
  عصي: "Ungehorsam, Widersetzung ('Isyan).",
  ولي: "Nähe, Schutzfreundschaft, Verantwortung (Wali / Wilayah).",
  نصر: "Beistand, Hilfe zum Sieg (Nasr).",
  فتح: "Öffnen, Erschließen, klarer Sieg/Entscheidung (Fath / Fatihah).",
  خوف: "Furcht, Besorgnis (Khauf).",
  رجو: "Hoffnung, Erwartung (Raja').",
  حبب: "Liebe, Zuneigung; auch „Samenkorn“ (Hubb / Habb).",
  رضي: "Zufriedenheit, Wohlgefallen (Rida).",
  فرح: "Freude, Frohlocken (Farah).",
  حزن: "Trauer, Betrübnis (Huzn).",
  كسب: "Erwerben, sich durch eigenes Handeln verdienen (Kasb).",
  صلح: "Rechtschaffenheit, Heilsein, Versöhnen, Verbessern (Salih / Islah).",
  فسد: "Verderben, Unheil stiften, Zerrüttung (Fasad).",
  كبر: "Größe, Erhabenheit; im Stamm X: Hochmut (Kabir / Takabbur).",
  عظم: "Gewaltigkeit, Erhabenheit, Knochen ('Azim).",
  قرب: "Nähe, sich nähern (Qarib / Qurban).",
  بعد: "Ferne, danach (Ba'id / Ba'd).",
  جمع: "Versammeln, vereinen, Gesamtheit (Jam' / Jumu'ah).",
  فرق: "Trennen, unterscheiden zwischen Wahr und Falsch (Furqan).",
  يسر: "Leichtigkeit, Erleichterung (Yusr).",
  عسر: "Schwierigkeit, Enge ('Usr).",
  حفظ: "Bewahren, schützen, auswendig im Herzen tragen (Hifz / Hafiz).",
  نسي: "Vergessen, außer Acht lassen (Nisyan).",
  أخذ: "Nehmen, ergreifen, festhalten.",
  ترك: "Lassen, zurücklassen, aufgeben.",
  وهب: "Schenken ohne Gegenleistung (Wahhab).",
  عهد: "Bund, Versprechen, Verpflichtung ('Ahd).",
  وعد: "Versprechen, Verheißung (Wa'd).",
  غيب: "Das Verborgene, Unsichtbare, den Sinnen Entzogene (Ghaib).",
  ظهر: "Erscheinen, sichtbar werden, Rücken/Oberfläche (Zahir).",
  خفي: "Verborgen sein, geheim halten (Khafi).",
  وسع: "Weite, Fülle, Umfassen (Wasi').",
  طهر: "Reinheit, Läuterung (Taharah).",
  طيب: "Gut, rein, angenehm, lauter (Tayyib).",
  خبث: "Unrein, schlecht, verdorben (Khabith).",
  سبح: "Gleiten/Schwimmen; Gott von jedem Makel freisprechen und preisen (Tasbih / Subhan).",
  سجد: "Sich niederwerfen, tiefste Demut (Sujud).",
  ركع: "Sich verbeugen (Ruku').",
  دعو: "Rufen, Bitten, Einladen, Bittgebet (Du'a).",
  سأل: "Fragen, Bitten (Su'al).",
  جوب: "Antworten, Erhören (Istijabah).",
  قنت: "Andächtige, beständige Hingabe im Gebet (Qunut).",
  وقي: "Schützen, bewahren — daraus „Taqwa“ (Gottesbewusstsein / Selbstschutz vor Schaden).",
  وكل: "Anvertrauen, sich verlassen auf (Tawakkul / Wakil).",
  خشع: "Ehrfurcht, innere Ruhe und Demut (Khushu').",
  خشي: "Ehrfürchtige Scheu aus tiefem Wissen (Khashyah).",
  أوب: "Sich immer wieder reumütig zuwenden (Awwab).",
  أنس: "Menschheit, Vertrautheit, Geselligkeit (Insan).",
  أهل: "Familie, Leute, Würdigkeit (Ahl).",
  ولد: "Gebären, Kind, Nachkommenschaft (Walad).",
  أخو: "Bruderschaft, Geschwisterlichkeit (Akh).",
  زوج: "Paar, Gefährte, Ehepartner (Zauj).",
  كفو: "Ebenbürtig, gleichwertig (Kufuwan).",
  أحد: "Einzig, absolut Einer ohne Teilhaber (Ahad).",
  صمد: "Der Unabhängige, Zuflucht aller Geschöpfe (As-Samad).",
  فلق: "Spalten (z. B. das Aufbrechen der Morgendämmerung: Al-Falaq).",
  عوذ: "Zuflucht suchen, Schutz erbitten (A'udhu).",
  وسوس: "Leises Einflüstern ins Herz (Waswas).",
  صدر: "Brust, Innerstes, Ausgangspunkt (Sadr).",
  كهف: "Große schützende Höhle (Kahf).",
  فتي: "Jugend, Kraft, edle Haltung (Fityah).",
  عجب: "Staunen, Verwunderung ('Ajab).",
  رشد: "Besonnenheit, geistige Reife, richtiger Weg (Rashad).",
  قصص: "Spuren verfolgen, genau erzählen (Qasas).",
};

const VERB_FORMS_DE: Record<string, string> = {
  "1": "Stamm I (فَعَلَ) — Grundform der Wurzel",
  "2": "Stamm II (فَعَّلَ) — verstärkend oder veranlassend (kausativ)",
  "3": "Stamm III (فَاعَلَ) — wechselseitig / auf jemanden gerichtet",
  "4": "Stamm IV (أَفْعَلَ) — veranlassend (kausativ, etwas bewirken)",
  "5": "Stamm V (تَفَعَّلَ) — reflexiv zu Stamm II (an sich selbst / allmählich)",
  "6": "Stamm VI (تَفَاعَلَ) — gegenseitig miteinander",
  "7": "Stamm VII (اِنْفَعَلَ) — passiv / reflexiv (etwas geschieht an sich)",
  "8": "Stamm VIII (اِفْتَعَلَ) — reflexiv / mit eigenem Bemühen",
  "9": "Stamm IX (اِفْعَلَّ) — Farben oder markante Eigenschaften",
  "10": "Stamm X (اِسْتَفْعَلَ) — erbitten, suchen oder für etwas halten",
};

const POS_LABELS_DE: Record<string, string> = {
  N: "Substantiv",
  V: "Verb",
  P: "Partikel",
};

/**
 * Translates a single Quranic Arabic Corpus morpheme segment into readable German tags.
 */
export function explainSegmentGerman(
  form: string,
  pos: string,
  rawFeatures: string
): SegmentExplanation {
  const feats = rawFeatures.split("|").filter(Boolean);
  let role: "Präfix" | "Stamm" | "Suffix" = "Stamm";
  let posLabel = POS_LABELS_DE[pos] ?? pos;
  const tags: string[] = [];
  let verbFormNote: string | undefined;

  for (const f of feats) {
    if (f === "PREF") role = "Präfix";
    else if (f === "SUFF") role = "Suffix";
    else if (f === "DET") {
      posLabel = "Bestimmter Artikel (al-)";
    } else if (f === "CONJ") {
      posLabel = "Konjunktion (und/dann)";
    } else if (f === "PN") {
      posLabel = "Eigenname";
    } else if (f === "ADJ") {
      tags.push("Adjektiv");
    } else if (f === "PRON") {
      posLabel = role === "Suffix" ? "Pronomen-Suffix" : "Pronomen";
    } else if (f === "DEM") {
      posLabel = "Demonstrativpronomen";
    } else if (f === "REL") {
      posLabel = "Relativpronomen";
    } else if (f === "NEG") {
      posLabel = "Verneinungspartikel";
    } else if (f === "INTG") {
      posLabel = "Fragepartikel";
    } else if (f === "COND") {
      posLabel = "Bedingungspartikel";
    } else if (f === "EMPH") {
      tags.push("Bekräftigung");
    } else if (f === "REM") {
      tags.push("Fortsetzungspartikel");
    } else if (f === "RSLT") {
      tags.push("Folgepartikel");
    } else if (f === "PERF") {
      tags.push("Perfekt (Vergangenheit)");
    } else if (f === "IMPF") {
      tags.push("Imperfekt (Gegenwart)");
    } else if (f === "IMPV") {
      tags.push("Imperativ (Befehlsform)");
    } else if (f === "PASS") {
      tags.push("Passiv");
    } else if (f === "ACT_PCPL") {
      tags.push("Aktivpartizip (Handelnder)");
    } else if (f === "PASS_PCPL") {
      tags.push("Passivpartizip");
    } else if (f === "VN") {
      tags.push("Verbalnomen (Masdar)");
    } else if (f === "NOM") {
      tags.push("Nominativ (Raf')");
    } else if (f === "GEN") {
      tags.push("Genitiv (Jarr)");
    } else if (f === "ACC") {
      tags.push("Akkusativ (Nasb)");
    } else if (f === "MOOD:IND") {
      tags.push("Indikativ");
    } else if (f === "MOOD:SUBJ") {
      tags.push("Konjunktiv (Mansub)");
    } else if (f === "MOOD:JUS") {
      tags.push("Jussiv (Majzum)");
    } else if (f.startsWith("VF:")) {
      const num = f.slice(3);
      tags.push(`Verbform ${num}`);
      verbFormNote = VERB_FORMS_DE[num];
    } else if (/^[123]?[MF]?[SDP]$/.test(f)) {
      const parts: string[] = [];
      if (f.includes("1")) parts.push("1. Pers.");
      if (f.includes("2")) parts.push("2. Pers.");
      if (f.includes("3")) parts.push("3. Pers.");
      if (f.includes("M")) parts.push("Mask.");
      if (f.includes("F")) parts.push("Fem.");
      if (f.includes("S")) parts.push("Sing.");
      if (f.includes("D")) parts.push("Dual");
      if (f.includes("P")) parts.push("Plur.");
      if (parts.length > 0) tags.push(parts.join(" "));
    }
  }

  return { form, role, posLabel, tags, verbFormNote };
}

export function formatRootLetters(root: string): string {
  return [...root].join(" · ");
}

export function getRootMeaningDe(root: string | undefined): string | null {
  if (!root) return null;
  return ROOT_LEXICON_DE[root] ?? null;
}

// --- Data Loaders (100% offline morphology + roots, optional online word glosses) ---

const morphCache = new Map<number, Record<string, MorphWordRecord>>();
const morphInFlight = new Map<number, Promise<Record<string, MorphWordRecord>>>();
let rootsIndexCache: Record<string, RootIndexEntry> | null = null;
let rootsInFlight: Promise<Record<string, RootIndexEntry>> | null = null;
const verseGlossCache = new Map<string, WordGloss[]>();
const verseGlossInFlight = new Map<string, Promise<WordGloss[]>>();

export function getCachedSurahMorphologySync(
  surahId: number
): Record<string, MorphWordRecord> | null {
  return morphCache.get(surahId) ?? null;
}

export function getCachedRootsIndexSync(): Record<string, RootIndexEntry> | null {
  return rootsIndexCache;
}

export function getCachedVerseWordGlossesSync(verseKey: string): WordGloss[] | null {
  return verseGlossCache.get(verseKey) ?? null;
}

export async function loadSurahMorphology(
  surahId: number
): Promise<Record<string, MorphWordRecord>> {
  const cached = morphCache.get(surahId);
  if (cached) return cached;

  const existing = morphInFlight.get(surahId);
  if (existing) return existing;

  const req = fetch(`/data/morph/${surahId}.json`)
    .then(async (res) => {
      if (!res.ok) return {};
      const data = (await res.json()) as Record<string, MorphWordRecord>;
      morphCache.set(surahId, data);
      return data;
    })
    .catch(() => ({}))
    .finally(() => {
      morphInFlight.delete(surahId);
    });

  morphInFlight.set(surahId, req);
  return req;
}

export async function loadRootsIndex(): Promise<Record<string, RootIndexEntry>> {
  if (rootsIndexCache) return rootsIndexCache;
  if (rootsInFlight) return rootsInFlight;

  rootsInFlight = fetch("/data/roots-index.json")
    .then(async (res) => {
      if (!res.ok) return {};
      const data = (await res.json()) as Record<string, RootIndexEntry>;
      rootsIndexCache = data;
      return data;
    })
    .catch(() => ({}))
    .finally(() => {
      rootsInFlight = null;
    });

  return rootsInFlight;
}

export async function loadVerseWordGlosses(verseKey: string): Promise<WordGloss[]> {
  const cached = verseGlossCache.get(verseKey);
  if (cached) return cached;

  const existing = verseGlossInFlight.get(verseKey);
  if (existing) return existing;

  const req = fetch(
    `https://api.quran.com/api/v4/verses/by_key/${verseKey}?language=en&words=true&word_fields=text_uthmani,location`
  )
    .then(async (res) => {
      if (!res.ok) return [];
      const json = (await res.json()) as {
        verse?: {
          words?: Array<{
            position: number;
            char_type_name: string;
            audio_url?: string | null;
            translation?: { text?: string };
            transliteration?: { text?: string };
          }>;
        };
      };

      const glosses: WordGloss[] = (json.verse?.words ?? [])
        .filter((w) => w.char_type_name === "word")
        .map((w) => ({
          position: w.position,
          translation: w.translation?.text ?? "",
          transliteration: w.transliteration?.text ?? "",
          audioUrl: w.audio_url
            ? `https://audio.qurancdn.com/${w.audio_url.replace(/^\/+/, "")}`
            : null,
        }));

      verseGlossCache.set(verseKey, glosses);
      return glosses;
    })
    .catch(() => [])
    .finally(() => {
      verseGlossInFlight.delete(verseKey);
    });

  verseGlossInFlight.set(verseKey, req);
  return req;
}

export function buildWordAudioUrl(
  surahId: number,
  ayahNumber: number,
  wordPosition: number
): string {
  const s = String(surahId).padStart(3, "0");
  const a = String(ayahNumber).padStart(3, "0");
  const w = String(wordPosition).padStart(3, "0");
  return `https://audio.qurancdn.com/wbw/${s}_${a}_${w}.mp3`;
}
