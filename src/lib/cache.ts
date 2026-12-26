import { openDB, type IDBPDatabase } from "idb";
import type { MushafPageData, SurahData, TafsirData } from "@/types/quran";

const DB_NAME = "quran-minimal-pwa-v1";
const DB_VERSION = 2;
const SURAH_STORE = "surahs";
const TAFSIR_STORE = "tafsirs";
const PAGE_STORE = "pages";

// L1 fast in-memory caches for zero-latency synchronous hits
const memorySurahCache = new Map<string, SurahData>();
const memoryTafsirCache = new Map<string, TafsirData>();
const memoryPageCache = new Map<string, MushafPageData>();

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> | null {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return null;
  }
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(SURAH_STORE)) {
          db.createObjectStore(SURAH_STORE);
        }
        if (!db.objectStoreNames.contains(TAFSIR_STORE)) {
          db.createObjectStore(TAFSIR_STORE);
        }
        if (!db.objectStoreNames.contains(PAGE_STORE)) {
          db.createObjectStore(PAGE_STORE);
        }
      },
    }).catch(() => {
      dbPromise = null;
      throw new Error("IndexedDB unavailable");
    });
  }
  return dbPromise;
}

export function surahCacheKey(chapterId: number, translationId: number, reciterId: number): string {
  return `s:${chapterId}:t:${translationId}:r:${reciterId}`;
}

export function tafsirCacheKey(verseKey: string, tafsirId: number): string {
  return `tf:${tafsirId}:${verseKey}`;
}

export function pageCacheKey(pageNumber: number): string {
  return `p:${pageNumber}`;
}

export function getSurahFromMemory(
  chapterId: number,
  translationId: number,
  reciterId: number
): SurahData | null {
  return memorySurahCache.get(surahCacheKey(chapterId, translationId, reciterId)) ?? null;
}

export function getPageFromMemory(pageNumber: number): MushafPageData | null {
  return memoryPageCache.get(pageCacheKey(pageNumber)) ?? null;
}

export async function getSurahFromCache(
  chapterId: number,
  translationId: number,
  reciterId: number
): Promise<SurahData | null> {
  const key = surahCacheKey(chapterId, translationId, reciterId);
  const mem = memorySurahCache.get(key);
  if (mem) return mem;

  try {
    const db = await getDb();
    if (!db) return null;
    const stored = (await db.get(SURAH_STORE, key)) as SurahData | undefined;
    if (stored) {
      const hit: SurahData = { ...stored, source: "cache" };
      memorySurahCache.set(key, hit);
      return hit;
    }
  } catch {
    // Gracefully degrade when IndexedDB is restricted
  }
  return null;
}

export async function setSurahInCache(data: SurahData): Promise<void> {
  const key = surahCacheKey(data.chapterId, data.translationId, data.reciterId);
  const toStore: SurahData = { ...data, cachedAt: Date.now() };
  memorySurahCache.set(key, toStore);

  try {
    const db = await getDb();
    if (!db) return;
    await db.put(SURAH_STORE, toStore, key);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export async function getPageFromCache(pageNumber: number): Promise<MushafPageData | null> {
  const key = pageCacheKey(pageNumber);
  const mem = memoryPageCache.get(key);
  if (mem) return mem;

  try {
    const db = await getDb();
    if (!db) return null;
    const stored = (await db.get(PAGE_STORE, key)) as MushafPageData | undefined;
    if (stored) {
      const hit: MushafPageData = { ...stored, source: "cache" };
      memoryPageCache.set(key, hit);
      return hit;
    }
  } catch {
    // Ignore
  }
  return null;
}

export async function setPageInCache(data: MushafPageData): Promise<void> {
  const key = pageCacheKey(data.pageNumber);
  const toStore: MushafPageData = { ...data, cachedAt: Date.now() };
  memoryPageCache.set(key, toStore);

  try {
    const db = await getDb();
    if (!db) return;
    await db.put(PAGE_STORE, toStore, key);
  } catch {
    // Ignore
  }
}

export async function getTafsirFromCache(
  verseKey: string,
  tafsirId: number
): Promise<TafsirData | null> {
  const key = tafsirCacheKey(verseKey, tafsirId);
  const mem = memoryTafsirCache.get(key);
  if (mem) return mem;

  try {
    const db = await getDb();
    if (!db) return null;
    const stored = (await db.get(TAFSIR_STORE, key)) as TafsirData | undefined;
    if (stored) {
      const hit: TafsirData = { ...stored, source: "cache" };
      memoryTafsirCache.set(key, hit);
      return hit;
    }
  } catch {
    // Ignore
  }
  return null;
}

export async function setTafsirInCache(data: TafsirData): Promise<void> {
  const key = tafsirCacheKey(data.verseKey, data.tafsirId);
  memoryTafsirCache.set(key, data);

  try {
    const db = await getDb();
    if (!db) return;
    await db.put(TAFSIR_STORE, data, key);
  } catch {
    // Ignore
  }
}
