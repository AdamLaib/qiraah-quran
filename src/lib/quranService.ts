import { CHAPTERS, RECITERS, TAFSIRS, TRANSLATIONS } from "@/data/quranMetadata";
import {
  getPageFromCache,
  getPageFromMemory,
  getSurahFromCache,
  getSurahFromMemory,
  getTafsirFromCache,
  setPageInCache,
  setSurahInCache,
  setTafsirInCache,
} from "@/lib/cache";
import type { MushafPageData, SurahData, TafsirData, VerseData } from "@/types/quran";

const QURAN_API_BASE = "https://api.quran.com/api/v4";
const ALQURAN_CLOUD_BASE = "https://api.alquran.cloud/v1";
const STATIC_BUNDLED_SURAHS = new Set([1, 18, 67]);

const inflightSurahs = new Map<string, Promise<SurahData>>();
const inflightPages = new Map<number, Promise<MushafPageData>>();

export function normalizeAudioUrl(rawUrl: string | null | undefined, surahId: number, ayahNumber: number, reciterId: number): string {
  if (rawUrl) {
    if (rawUrl.startsWith("https://")) {
      return rawUrl;
    }
    if (rawUrl.startsWith("http://")) {
      return `https://${rawUrl.slice("http://".length)}`;
    }
    if (rawUrl.startsWith("//")) {
      return `https:${rawUrl}`;
    }
    return `https://verses.quran.com/${rawUrl.replace(/^\/+/, "")}`;
  }
  const reciter = RECITERS.find((r) => r.id === reciterId) ?? RECITERS[0];
  const s = String(surahId).padStart(3, "0");
  const a = String(ayahNumber).padStart(3, "0");
  return `${reciter.audioPathPrefix}/${s}${a}.mp3`;
}

export function cleanTranslationHtml(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<sup[^>]*>.*?<\/sup>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function getCachedSurahSync(
  chapterId: number,
  translationId: number,
  reciterId: number
): SurahData | null {
  return getSurahFromMemory(chapterId, translationId, reciterId);
}

interface StaticBundleShape {
  chapterId: number;
  translationId: number;
  reciterId: number;
  tafsirId: number;
  tafsirName: string;
  verses: VerseData[];
  tafsirs: Record<string, string>;
}

async function fetchStaticBundle(chapterId: number, reciterId: number): Promise<SurahData | null> {
  if (!STATIC_BUNDLED_SURAHS.has(chapterId)) return null;
  try {
    const res = await fetch(`/data/surah-${chapterId}.json`);
    if (!res.ok) return null;
    const bundle = (await res.json()) as StaticBundleShape;

    // Pre-warm tafsir cache from static bundle
    if (bundle.tafsirs) {
      for (const [verseKey, text] of Object.entries(bundle.tafsirs)) {
        void setTafsirInCache({
          verseKey,
          tafsirId: bundle.tafsirId || 169,
          resourceName: bundle.tafsirName || "Ibn Kathir (Abridged)",
          text,
          source: "static-bundle",
        });
      }
    }

    const verses: VerseData[] = bundle.verses.map((v) => ({
      ...v,
      audioUrl:
        reciterId === bundle.reciterId
          ? normalizeAudioUrl(v.audioUrl, chapterId, v.verseNumber, reciterId)
          : normalizeAudioUrl(null, chapterId, v.verseNumber, reciterId),
    }));

    return {
      chapterId,
      translationId: bundle.translationId,
      reciterId,
      source: "static-bundle",
      verses,
      bundledTafsirs: bundle.tafsirs,
    };
  } catch {
    return null;
  }
}

interface QuranApiVerse {
  id: number;
  verse_number: number;
  verse_key: string;
  juz_number: number;
  hizb_number: number;
  page_number: number;
  sajdah_number?: number | null;
  text_uthmani: string;
  translations?: Array<{ text: string }>;
  audio?: { url?: string; segments?: number[][] };
}

interface QuranApiVersesResponse {
  verses: QuranApiVerse[];
  pagination?: { next_page: number | null; total_pages: number };
}

async function fetchFromQuranApi(
  chapterId: number,
  translationId: number,
  reciterId: number
): Promise<SurahData> {
  const reciterMeta = RECITERS.find((r) => r.id === reciterId);
  const apiAudioId = reciterMeta?.playbackMode === "chapter" ? 6 : reciterId;
  let page = 1;
  const allVerses: VerseData[] = [];

  while (true) {
    const url =
      `${QURAN_API_BASE}/verses/by_chapter/${chapterId}` +
      `?language=en&words=false&translations=${translationId}&audio=${apiAudioId}` +
      `&fields=text_uthmani,verse_key&per_page=50&page=${page}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Quran API HTTP ${res.status}`);
    }
    const json = (await res.json()) as QuranApiVersesResponse;
    for (const v of json.verses || []) {
      allVerses.push({
        id: v.id,
        verseNumber: v.verse_number,
        verseKey: v.verse_key,
        juzNumber: v.juz_number,
        hizbNumber: v.hizb_number,
        pageNumber: v.page_number,
        sajdahNumber: v.sajdah_number ?? null,
        textUthmani: v.text_uthmani,
        translation: cleanTranslationHtml(v.translations?.[0]?.text),
        audioUrl: normalizeAudioUrl(v.audio?.url, chapterId, v.verse_number, reciterId),
        segments: v.audio?.segments,
      });
    }
    if (!json.pagination?.next_page) break;
    page = json.pagination.next_page;
  }

  return {
    chapterId,
    translationId,
    reciterId,
    source: "quran-api",
    verses: allVerses,
  };
}

interface AlQuranCloudAyah {
  number: number;
  numberInSurah: number;
  text: string;
  juz: number;
  hizbQuarter: number;
  page: number;
  sajda: boolean | { id: number };
}

async function fetchFromAlQuranCloud(
  chapterId: number,
  translationId: number,
  reciterId: number
): Promise<SurahData> {
  const tr = TRANSLATIONS.find((t) => t.id === translationId) ?? TRANSLATIONS[0];
  const url = `${ALQURAN_CLOUD_BASE}/surah/${chapterId}/editions/quran-uthmani,${tr.alquranCloudEdition}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`AlQuran Cloud HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    data: Array<{ ayahs: AlQuranCloudAyah[] }>;
  };
  const arabicAyahs = json.data?.[0]?.ayahs ?? [];
  const transAyahs = json.data?.[1]?.ayahs ?? [];

  const verses: VerseData[] = arabicAyahs.map((a, idx) => ({
    id: a.number,
    verseNumber: a.numberInSurah,
    verseKey: `${chapterId}:${a.numberInSurah}`,
    juzNumber: a.juz,
    hizbNumber: Math.ceil(a.hizbQuarter / 4),
    pageNumber: a.page,
    sajdahNumber: typeof a.sajda === "object" && a.sajda ? a.sajda.id : null,
    textUthmani: a.text,
    translation: cleanTranslationHtml(transAyahs[idx]?.text),
    audioUrl: normalizeAudioUrl(null, chapterId, a.numberInSurah, reciterId),
  }));

  return {
    chapterId,
    translationId,
    reciterId,
    source: "alquran-cloud",
    verses,
  };
}

export async function loadSurah(
  chapterId: number,
  translationId = 20,
  reciterId = 7
): Promise<SurahData> {
  const key = `${chapterId}:${translationId}:${reciterId}`;

  // 1. Local cache (L1 memory + L2 IndexedDB)
  const cached = await getSurahFromCache(chapterId, translationId, reciterId);
  if (cached) return cached;

  // Deduplicate concurrent fetches
  const existing = inflightSurahs.get(key);
  if (existing) return existing;

  const task = (async (): Promise<SurahData> => {
    try {
      // 2. Instant offline-first static verified bundle for Surahs 1, 18, 67 with default Saheeh International
      if (STATIC_BUNDLED_SURAHS.has(chapterId) && translationId === 20) {
        const bundled = await fetchStaticBundle(chapterId, reciterId);
        if (bundled) {
          await setSurahInCache(bundled);
          return bundled;
        }
      }

      // 3. Primary: Quran Foundation API v4
      try {
        const apiData = await fetchFromQuranApi(chapterId, translationId, reciterId);
        await setSurahInCache(apiData);
        return apiData;
      } catch {
        // 4. Fallback: Static bundle (if available, even with different translation requested)
        if (STATIC_BUNDLED_SURAHS.has(chapterId)) {
          const bundled = await fetchStaticBundle(chapterId, reciterId);
          if (bundled) {
            await setSurahInCache(bundled);
            return bundled;
          }
        }
        // 5. Fallback: AlQuran.cloud open API
        const fallbackData = await fetchFromAlQuranCloud(chapterId, translationId, reciterId);
        await setSurahInCache(fallbackData);
        return fallbackData;
      }
    } finally {
      inflightSurahs.delete(key);
    }
  })();

  inflightSurahs.set(key, task);
  return task;
}

export function prefetchSurah(chapterId: number, translationId = 20, reciterId = 7): void {
  if (chapterId < 1 || chapterId > 114) return;
  void loadSurah(chapterId, translationId, reciterId).catch(() => {});
}

export async function loadTafsir(verseKey: string, tafsirId = 169): Promise<TafsirData> {
  // 1. Check cache first
  const cached = await getTafsirFromCache(verseKey, tafsirId);
  if (cached) return cached;

  const tafsirMeta = TAFSIRS.find((t) => t.id === tafsirId) ?? TAFSIRS[0];

  // 2. Check static bundle if default Ibn Kathir on bundled surahs
  const surahId = parseInt(verseKey.split(":")[0], 10);
  if (tafsirId === 169 && STATIC_BUNDLED_SURAHS.has(surahId)) {
    const bundle = await fetchStaticBundle(surahId, 7);
    const bundledText = bundle?.bundledTafsirs?.[verseKey];
    if (bundledText) {
      const entry: TafsirData = {
        verseKey,
        tafsirId,
        resourceName: tafsirMeta.name,
        text: bundledText,
        source: "static-bundle",
      };
      await setTafsirInCache(entry);
      return entry;
    }
  }

  // 3. Fetch live from Quran Foundation API v4
  const res = await fetch(`${QURAN_API_BASE}/tafsirs/${tafsirId}/by_ayah/${verseKey}`);
  if (!res.ok) {
    throw new Error(`Tafsir unavailable (HTTP ${res.status})`);
  }
  const json = (await res.json()) as {
    tafsir?: { text?: string; resource_name?: string };
  };

  const entry: TafsirData = {
    verseKey,
    tafsirId,
    resourceName: json.tafsir?.resource_name || tafsirMeta.name,
    text: json.tafsir?.text || "<p>No tafsir entry is available for this ayah in the selected commentary.</p>",
    source: "quran-api",
  };
  await setTafsirInCache(entry);
  return entry;
}

export function getCachedPageSync(pageNumber: number): MushafPageData | null {
  return getPageFromMemory(pageNumber);
}

async function extractPageFromStaticBundles(
  pageNumber: number,
  reciterId: number
): Promise<MushafPageData | null> {
  // Check if all chapters touching this page are covered by our offline bundles (1, 18, 67)
  const covering = CHAPTERS.filter(
    (c) => pageNumber >= c.pages[0] && pageNumber <= c.pages[1]
  );
  if (covering.length === 0 || !covering.every((c) => STATIC_BUNDLED_SURAHS.has(c.id))) {
    return null;
  }

  const pageVerses: Array<VerseData & { chapterId: number }> = [];
  for (const ch of covering) {
    const bundle = await fetchStaticBundle(ch.id, reciterId);
    if (!bundle) return null;
    for (const v of bundle.verses) {
      if (v.pageNumber === pageNumber) {
        pageVerses.push({ ...v, chapterId: ch.id });
      }
    }
  }
  if (pageVerses.length === 0) return null;

  return {
    pageNumber,
    juzNumber: pageVerses[0].juzNumber,
    hizbNumber: pageVerses[0].hizbNumber,
    source: "static-bundle",
    verses: pageVerses,
  };
}

interface QuranApiPageVerse extends QuranApiVerse {
  chapter_id?: number;
}

async function fetchPageFromQuranApi(
  pageNumber: number,
  reciterId: number
): Promise<MushafPageData> {
  const reciterMeta = RECITERS.find((r) => r.id === reciterId);
  const apiAudioId = reciterMeta?.playbackMode === "chapter" ? 6 : reciterId;
  const url =
    `${QURAN_API_BASE}/verses/by_page/${pageNumber}` +
    `?language=en&words=false&audio=${apiAudioId}&fields=text_uthmani,verse_key,chapter_id,page_number,juz_number,hizb_number&per_page=50`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Mushaf Page API HTTP ${res.status}`);
  const json = (await res.json()) as { verses?: QuranApiPageVerse[] };
  const raw = json.verses ?? [];
  const verses: Array<VerseData & { chapterId: number }> = raw.map((v) => {
    const chId = v.chapter_id ?? Number(v.verse_key.split(":")[0]);
    return {
      id: v.id,
      chapterId: chId,
      verseNumber: v.verse_number,
      verseKey: v.verse_key,
      juzNumber: v.juz_number,
      hizbNumber: v.hizb_number,
      pageNumber: v.page_number,
      sajdahNumber: v.sajdah_number ?? null,
      textUthmani: v.text_uthmani,
      translation: "",
      audioUrl: normalizeAudioUrl(v.audio?.url, chId, v.verse_number, reciterId),
    };
  });

  return {
    pageNumber,
    juzNumber: verses[0]?.juzNumber ?? 1,
    hizbNumber: verses[0]?.hizbNumber ?? 1,
    source: "quran-api",
    verses,
  };
}

async function fetchPageFromAlQuranCloud(
  pageNumber: number,
  reciterId: number
): Promise<MushafPageData> {
  const res = await fetch(`${ALQURAN_CLOUD_BASE}/page/${pageNumber}/quran-uthmani`);
  if (!res.ok) throw new Error(`AlQuran Cloud Page HTTP ${res.status}`);
  const json = (await res.json()) as {
    data?: {
      ayahs?: Array<AlQuranCloudAyah & { surah?: { number: number } }>;
    };
  };
  const ayahs = json.data?.ayahs ?? [];
  const verses: Array<VerseData & { chapterId: number }> = ayahs.map((a) => {
    const chId = a.surah?.number ?? 1;
    return {
      id: a.number,
      chapterId: chId,
      verseNumber: a.numberInSurah,
      verseKey: `${chId}:${a.numberInSurah}`,
      juzNumber: a.juz,
      hizbNumber: Math.ceil(a.hizbQuarter / 4),
      pageNumber: a.page,
      sajdahNumber: typeof a.sajda === "object" && a.sajda ? a.sajda.id : null,
      textUthmani: a.text,
      translation: "",
      audioUrl: normalizeAudioUrl(null, chId, a.numberInSurah, reciterId),
    };
  });

  return {
    pageNumber,
    juzNumber: verses[0]?.juzNumber ?? 1,
    hizbNumber: verses[0]?.hizbNumber ?? 1,
    source: "alquran-cloud",
    verses,
  };
}

export async function loadMushafPage(
  pageNumber: number,
  reciterId = 7
): Promise<MushafPageData> {
  const clamped = Math.max(1, Math.min(604, pageNumber));

  const cached = await getPageFromCache(clamped);
  if (cached) return cached;

  const existing = inflightPages.get(clamped);
  if (existing) return existing;

  const task = (async (): Promise<MushafPageData> => {
    try {
      const bundled = await extractPageFromStaticBundles(clamped, reciterId);
      if (bundled) {
        await setPageInCache(bundled);
        return bundled;
      }
      try {
        const apiPage = await fetchPageFromQuranApi(clamped, reciterId);
        await setPageInCache(apiPage);
        return apiPage;
      } catch {
        const fallbackPage = await fetchPageFromAlQuranCloud(clamped, reciterId);
        await setPageInCache(fallbackPage);
        return fallbackPage;
      }
    } finally {
      inflightPages.delete(clamped);
    }
  })();

  inflightPages.set(clamped, task);
  return task;
}

export function prefetchMushafPage(pageNumber: number, reciterId = 7): void {
  if (pageNumber < 1 || pageNumber > 604) return;
  void loadMushafPage(pageNumber, reciterId).catch(() => {});
}

export interface ChapterAudioTiming {
  verseKey: string;
  ayahNumber: number;
  timestampFrom: number; // ms
  timestampTo: number; // ms
}

export interface ChapterAudioData {
  reciterId: number;
  chapterId: number;
  audioUrl: string;
  timings: ChapterAudioTiming[];
}

const chapterAudioCache = new Map<string, ChapterAudioData>();

function cleanDoubleSlashes(url: string): string {
  return url.replace(/([^:])\/{2,}/g, "$1/");
}

export async function loadChapterAudio(
  reciterId: number,
  chapterId: number
): Promise<ChapterAudioData> {
  const key = `${reciterId}:${chapterId}`;
  const cached = chapterAudioCache.get(key);
  if (cached) return cached;

  const reciter = RECITERS.find((r) => r.id === reciterId);
  const padded = String(chapterId).padStart(3, "0");
  const fallbackUrl = reciter?.chapterAudioPrefix
    ? `${reciter.chapterAudioPrefix}/${padded}.mp3`
    : "";

  try {
    const res = await fetch(
      `${QURAN_API_BASE}/chapter_recitations/${reciterId}/${chapterId}?segments=true`
    );
    if (!res.ok) throw new Error(`Chapter audio HTTP ${res.status}`);
    const json = (await res.json()) as {
      audio_file?: {
        audio_url?: string;
        timestamps?: Array<{
          verse_key: string;
          timestamp_from: number;
          timestamp_to: number;
        }>;
      };
    };

    const rawUrl = json.audio_file?.audio_url || fallbackUrl;
    const timings: ChapterAudioTiming[] = (json.audio_file?.timestamps ?? []).map((t) => ({
      verseKey: t.verse_key,
      ayahNumber: Number(t.verse_key.split(":")[1]) || 1,
      timestampFrom: t.timestamp_from,
      timestampTo: t.timestamp_to,
    }));

    const data: ChapterAudioData = {
      reciterId,
      chapterId,
      audioUrl: cleanDoubleSlashes(rawUrl.replace(/^http:\/\//, "https://")),
      timings,
    };
    chapterAudioCache.set(key, data);
    return data;
  } catch {
    if (fallbackUrl) {
      const data: ChapterAudioData = {
        reciterId,
        chapterId,
        audioUrl: cleanDoubleSlashes(fallbackUrl),
        timings: [],
      };
      chapterAudioCache.set(key, data);
      return data;
    }
    throw new Error("Chapter audio unavailable");
  }
}

