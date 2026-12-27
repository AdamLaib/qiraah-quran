import { CHAPTERS, getChapterMeta } from "@/data/quranMetadata";
import type { MemorizationStatus } from "@/types/quran";

export const TOTAL_QURAN_AYAHS = 6236;

/**
 * Returns the exact set of 1-based memorized ayah numbers for a Surah,
 * combining whole-Surah "memorized" status with partial per-Ayah selections.
 */
export function getMemorizedAyahSet(
  surahId: number,
  memorizedSurahs: Record<number, MemorizationStatus>,
  memorizedAyahs: Record<number, number[]>
): Set<number> {
  const ch = getChapterMeta(surahId);
  if (memorizedSurahs[surahId] === "memorized") {
    const full = new Set<number>();
    for (let i = 1; i <= ch.versesCount; i++) full.add(i);
    return full;
  }
  const raw = memorizedAyahs[surahId] ?? [];
  const out = new Set<number>();
  for (const a of raw) {
    if (Number.isInteger(a) && a >= 1 && a <= ch.versesCount) {
      out.add(a);
    }
  }
  return out;
}

/**
 * Returns the exact count of memorized ayahs for a single Surah.
 */
export function getMemorizedAyahCount(
  surahId: number,
  memorizedSurahs: Record<number, MemorizationStatus>,
  memorizedAyahs: Record<number, number[]>
): number {
  const ch = getChapterMeta(surahId);
  if (memorizedSurahs[surahId] === "memorized") return ch.versesCount;
  return (memorizedAyahs[surahId] ?? []).length;
}

/**
 * Compresses sorted ayah numbers into compact human-readable ranges:
 * e.g. [1,2,3,4,5, 255, 285,286] -> "1–5, 255, 285–286"
 */
export function formatAyahRanges(ayahs: Iterable<number>, maxSegments = 4): string {
  const sorted = Array.from(new Set(ayahs))
    .filter((n) => Number.isInteger(n) && n >= 1)
    .sort((a, b) => a - b);
  if (sorted.length === 0) return "";

  const ranges: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    if (cur === prev + 1) {
      prev = cur;
    } else {
      ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
      start = cur;
      prev = cur;
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}–${prev}`);

  if (ranges.length <= maxSegments) {
    return ranges.join(", ");
  }
  return `${ranges.slice(0, maxSegments).join(", ")} +${ranges.length - maxSegments}`;
}

/**
 * Finds the first contiguous unmemorized chunk of up to `dailyGoal` ayahs inside a Surah.
 * Returns null if all ayahs of the Surah are already memorized.
 */
export function findNextUnmemorizedChunk(
  surahId: number,
  memorizedSet: Set<number>,
  dailyGoal: number
): { fromAyah: number; toAyah: number; estimatedPage: number } | null {
  const ch = getChapterMeta(surahId);
  const goal = Math.max(1, Math.min(30, Math.round(dailyGoal)));

  let firstMissing = -1;
  for (let a = 1; a <= ch.versesCount; a++) {
    if (!memorizedSet.has(a)) {
      firstMissing = a;
      break;
    }
  }
  if (firstMissing === -1) return null;

  let end = firstMissing;
  while (
    end < ch.versesCount &&
    end - firstMissing + 1 < goal &&
    !memorizedSet.has(end + 1)
  ) {
    end++;
  }

  const [startPage, endPage] = ch.pages;
  const estimatedPage = Math.min(
    endPage,
    Math.max(
      startPage,
      startPage +
        Math.floor(
          ((firstMissing - 1) / Math.max(1, ch.versesCount)) *
            (endPage - startPage + 1)
        )
    )
  );

  return { fromAyah: firstMissing, toAyah: end, estimatedPage };
}

/**
 * Counts total memorized ayahs across all 114 Surahs (whole Surahs + partial Ayahs).
 */
export function countTotalMemorizedAyahs(
  memorizedSurahs: Record<number, MemorizationStatus>,
  memorizedAyahs: Record<number, number[]>
): number {
  let total = 0;
  for (const ch of CHAPTERS) {
    if (memorizedSurahs[ch.id] === "memorized") {
      total += ch.versesCount;
    } else {
      const partial = memorizedAyahs[ch.id];
      if (partial && partial.length > 0) {
        total += Math.min(ch.versesCount, partial.length);
      }
    }
  }
  return total;
}

/**
 * Finds the contiguous prefix count (e.g. if 1..12 are all memorized, returns 12).
 */
export function getLeadingContiguousAyahCount(
  surahId: number,
  memorizedSet: Set<number>
): number {
  const ch = getChapterMeta(surahId);
  let count = 0;
  while (count < ch.versesCount && memorizedSet.has(count + 1)) {
    count++;
  }
  return count;
}
