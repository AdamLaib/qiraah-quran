export type ReadingMode = "read" | "study" | "hifz";
export type ThemeMode = "light" | "dark" | "sepia";
export type ArabicFontId = "me-quran" | "amiri" | "hafs";
export type LoopMode = "1x" | "3x" | "inf";
export type PlaybackSpeed = 1 | 1.25 | 1.5;

export interface VerseData {
  id: number;
  chapterId?: number;
  verseNumber: number;
  verseKey: string; // e.g., "67:1"
  juzNumber: number;
  hizbNumber: number;
  pageNumber: number;
  sajdahNumber: number | null;
  textUthmani: string;
  translation: string;
  audioUrl: string | null;
  segments?: number[][];
}

export interface SurahData {
  chapterId: number;
  translationId: number;
  reciterId: number;
  source: "cache" | "static-bundle" | "quran-api" | "alquran-cloud";
  verses: VerseData[];
  bundledTafsirs?: Record<string, string>;
  cachedAt?: number;
}

export interface MushafPageData {
  pageNumber: number; // 1..604 (Madani Mushaf)
  juzNumber: number;
  hizbNumber: number;
  source: "cache" | "static-bundle" | "quran-api" | "alquran-cloud";
  verses: Array<VerseData & { chapterId: number }>;
  cachedAt?: number;
}

export interface TafsirData {
  verseKey: string;
  tafsirId: number;
  resourceName: string;
  text: string;
  source: "cache" | "static-bundle" | "quran-api";
}

export interface BookmarkItem {
  verseKey: string;
  surahId: number;
  ayahNumber: number;
  surahName: string;
  snippet: string;
  createdAt: number;
}

export type MemorizationStatus = "none" | "learning" | "memorized";
export type HifzSlotType = "sabaq" | "sabqi" | "manzil";

export interface HifzTarget {
  surahId: number;
  fromAyah: number;
  toAyah: number;
  page?: number;
}

export interface HifzDailyLog {
  date: string; // YYYY-MM-DD
  sabaqDone: boolean;
  sabqiDone: boolean;
  manzilDone: boolean;
  checkedSurahs?: Record<string, boolean>; // keyed by `${slot}:${surahId}`
}
