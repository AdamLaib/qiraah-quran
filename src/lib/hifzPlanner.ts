import { CHAPTERS, getChapterMeta, getSurahsForJuz, JUZS } from "@/data/quranMetadata";
import {
  countTotalMemorizedAyahs,
  findNextUnmemorizedChunk,
  getMemorizedAyahSet,
  TOTAL_QURAN_AYAHS,
} from "@/lib/ayahProgress";
import type { HifzTarget, MemorizationStatus } from "@/types/quran";

export type HifzDirection = "backward" | "forward";

export interface AdaptiveSlotPlan {
  target: HifzTarget | null;
  summary: string;
  detail: string;
  surahIds: number[];
  isAuto: boolean;
}

export interface AdaptiveHifzPlan {
  sabaq: AdaptiveSlotPlan;
  sabqi: AdaptiveSlotPlan;
  manzil: AdaptiveSlotPlan;
  stats: {
    memorizedCount: number;
    learningCount: number;
    memorizedAyahsCount: number;
    totalAyahsCount: number;
    pagesCount: number;
    percent: number;
  };
}

function getOrderedSurahIds(direction: HifzDirection): number[] {
  if (direction === "forward") {
    return CHAPTERS.map((c) => c.id);
  }
  // Backward: Juz 30 down to Juz 1, shortest/last surah first (114 -> 1)
  return [...CHAPTERS].reverse().map((c) => c.id);
}

function formatSurahRange(ids: number[]): { summary: string; detail: string; target: HifzTarget } {
  const sorted = [...ids].sort((a, b) => a - b);
  const first = getChapterMeta(sorted[0]);
  const last = getChapterMeta(sorted[sorted.length - 1]);

  let minPage = first.pages[0];
  let maxPage = first.pages[1];
  for (const id of sorted) {
    const ch = getChapterMeta(id);
    if (ch.pages[0] < minPage) minPage = ch.pages[0];
    if (ch.pages[1] > maxPage) maxPage = ch.pages[1];
  }

  const pageLabel = minPage === maxPage ? `S. ${minPage}` : `S. ${minPage}–${maxPage}`;

  if (sorted.length === 1) {
    return {
      summary: `${first.id}. ${first.nameSimple}`,
      detail: `Ayah 1–${first.versesCount} · ${pageLabel}`,
      target: {
        surahId: first.id,
        fromAyah: 1,
        toAyah: first.versesCount,
        page: first.pages[0],
      },
    };
  }

  // Check if it covers a complete Juz cleanly
  const matchingJuz = JUZS.find((j) => {
    const juzIds = getSurahsForJuz(j.juzNumber);
    return (
      juzIds.length === sorted.length &&
      juzIds.every((id, idx) => id === sorted[idx])
    );
  });

  if (matchingJuz) {
    return {
      summary: `Juz ${matchingJuz.juzNumber} (${first.nameSimple}–${last.nameSimple})`,
      detail: `${sorted.length} Suren · ${pageLabel}`,
      target: {
        surahId: first.id,
        fromAyah: 1,
        toAyah: first.versesCount,
        page: minPage,
      },
    };
  }

  return {
    summary: `${first.id}. ${first.nameSimple} – ${last.id}. ${last.nameSimple}`,
    detail: `${sorted.length} Suren · ${pageLabel}`,
    target: {
      surahId: first.id,
      fromAyah: 1,
      toAyah: first.versesCount,
      page: minPage,
    },
  };
}

function formatAyahSpan(fromAyah: number, toAyah: number): string {
  return fromAyah === toAyah ? `Ayah ${fromAyah}` : `Ayah ${fromAyah}–${toAyah}`;
}

function formatCustomTarget(target: HifzTarget): { summary: string; detail: string } {
  const ch = getChapterMeta(target.surahId);
  const page = target.page ?? ch.pages[0];
  const count = Math.max(1, target.toAyah - target.fromAyah + 1);
  const countLabel = count === 1 ? "1 Ayah" : `${count} Ayat`;
  return {
    summary: `${ch.id}. ${ch.nameSimple}`,
    detail: `${formatAyahSpan(target.fromAyah, target.toAyah)} (${countLabel}) · S. ${page}`,
  };
}

/**
 * Pure adaptive Sabaq / Sabqi / Manzil planner.
 * Dynamically recomputes all 3 daily slots whenever the user marks Surahs, Juzs,
 * or individual Ayahs as memorized, using dailyAyahTarget (default 3).
 */
export function computeAdaptiveHifzPlan(params: {
  memorizedSurahs: Record<number, MemorizationStatus>;
  memorizedAyahs?: Record<number, number[]>;
  recentMemorizedOrder: number[];
  direction: HifzDirection;
  manualSabaq: HifzTarget | null;
  manualSabqi: HifzTarget | null;
  manualManzil: HifzTarget | null;
  dailyAyahTarget?: number; // default 3 ayahs/day
  dayOfWeek?: number; // 0..6 for classic 7-day Manzil cycle
}): AdaptiveHifzPlan {
  const {
    memorizedSurahs,
    memorizedAyahs = {},
    recentMemorizedOrder,
    direction,
    manualSabaq,
    manualSabqi,
    manualManzil,
  } = params;

  const dailyGoal = Math.max(1, Math.min(30, Math.round(params.dailyAyahTarget ?? 3)));
  const dayIdx = params.dayOfWeek ?? new Date().getDay(); // 0..6

  // 1. Overall progress stats
  const memorizedIds: number[] = [];
  const learningIds: number[] = [];
  const memorizedPages = new Set<number>();

  for (const ch of CHAPTERS) {
    const st = memorizedSurahs[ch.id];
    if (st === "memorized") {
      memorizedIds.push(ch.id);
      for (let p = ch.pages[0]; p <= ch.pages[1]; p++) {
        memorizedPages.add(p);
      }
    } else if (st === "learning") {
      learningIds.push(ch.id);
    }
  }

  const ordered = getOrderedSurahIds(direction);

  // 2. SABAQ (New Lesson):
  // Manual override if valid (not already fully memorized), else first "learning" surah,
  // else next unmemorized surah in chosen direction — skipping already memorized ayahs!
  let sabaqPlan: AdaptiveSlotPlan;
  if (manualSabaq && memorizedSurahs[manualSabaq.surahId] !== "memorized") {
    const fmt = formatCustomTarget(manualSabaq);
    sabaqPlan = {
      target: manualSabaq,
      summary: fmt.summary,
      detail: fmt.detail,
      surahIds: [manualSabaq.surahId],
      isAuto: false,
    };
  } else {
    const nextLearning = ordered.find((id) => memorizedSurahs[id] === "learning");
    const nextUnmemorized = ordered.find(
      (id) => (memorizedSurahs[id] ?? "none") === "none"
    );
    const chosenId = nextLearning ?? nextUnmemorized;

    if (chosenId) {
      const ch = getChapterMeta(chosenId);
      const memSet = getMemorizedAyahSet(ch.id, memorizedSurahs, memorizedAyahs);
      const chunk = findNextUnmemorizedChunk(ch.id, memSet, dailyGoal) ?? {
        fromAyah: 1,
        toAyah: Math.min(ch.versesCount, dailyGoal),
        estimatedPage: ch.pages[0],
      };
      const count = Math.max(1, chunk.toAyah - chunk.fromAyah + 1);
      const countLabel = count === 1 ? "1 Ayah" : `${count} Ayat`;
      const target: HifzTarget = {
        surahId: ch.id,
        fromAyah: chunk.fromAyah,
        toAyah: chunk.toAyah,
        page: chunk.estimatedPage,
      };
      sabaqPlan = {
        target,
        summary: `${ch.id}. ${ch.nameSimple}`,
        detail: `${formatAyahSpan(chunk.fromAyah, chunk.toAyah)} (${countLabel}) · S. ${chunk.estimatedPage}`,
        surahIds: [ch.id],
        isAuto: true,
      };
    } else {
      // Mashallah — all 114 Surahs memorized!
      sabaqPlan = {
        target: { surahId: 1, fromAyah: 1, toAyah: 7, page: 1 },
        summary: "Alle 114 Suren abgeschlossen",
        detail: "Fokus auf Sabqi & Manzil Festigung",
        surahIds: [],
        isAuto: true,
      };
    }
  }

  // 3. SABQI (Recent Revision):
  // Uses the most recently marked memorized Surahs (up to ~5 pages or 5 short Surahs),
  // excluding Al-Fatihah when other Surahs are memorized.
  let sabqiPlan: AdaptiveSlotPlan;
  if (manualSabqi) {
    const fmt = formatCustomTarget(manualSabqi);
    sabqiPlan = {
      target: manualSabqi,
      summary: fmt.summary,
      detail: fmt.detail,
      surahIds: [manualSabqi.surahId],
      isAuto: false,
    };
  } else {
    const memorizedSet = new Set(memorizedIds);
    // Prioritize actual chronological recentMemorizedOrder, then fall back to order closest to Sabaq
    const recentCandidates: number[] = [];
    for (const id of recentMemorizedOrder) {
      if (memorizedSet.has(id) && !recentCandidates.includes(id)) {
        recentCandidates.push(id);
      }
    }
    for (const id of ordered) {
      if (memorizedSet.has(id) && !recentCandidates.includes(id)) {
        // Put Al-Fatihah last as fallback unless it's the only Surah
        if (id === 1 && memorizedIds.length > 1) continue;
        recentCandidates.push(id);
      }
    }
    if (recentCandidates.length === 0 && memorizedSet.has(1)) {
      recentCandidates.push(1);
    }

    if (recentCandidates.length === 0) {
      sabqiPlan = {
        target: null,
        summary: "Noch keine gelernten Suren",
        detail: "Markiere unter „Auswendig“, was du bereits kannst",
        surahIds: [],
        isAuto: true,
      };
    } else {
      // Pick up to ~5 recent pages (or max 7 short surahs) for daily Sabqi reinforcement
      const picked: number[] = [];
      let pageBudget = 0;
      for (const id of recentCandidates) {
        const ch = getChapterMeta(id);
        const span = Math.max(1, ch.pages[1] - ch.pages[0] + 1);
        if (picked.length > 0 && (pageBudget + span > 5 || picked.length >= 7)) {
          break;
        }
        picked.push(id);
        pageBudget += span;
      }
      const fmt = formatSurahRange(picked);
      sabqiPlan = {
        target: fmt.target,
        summary: fmt.summary,
        detail: `Zuletzt gelernt · ${fmt.detail}`,
        surahIds: picked,
        isAuto: true,
      };
    }
  }

  // 4. MANZIL (Long-Term 7-Day Rotation):
  // Splits all memorized Surahs cleanly into a 7-day cycle (or older memorized Surahs if > Sabqi).
  let manzilPlan: AdaptiveSlotPlan;
  if (manualManzil) {
    const fmt = formatCustomTarget(manualManzil);
    manzilPlan = {
      target: manualManzil,
      summary: fmt.summary,
      detail: fmt.detail,
      surahIds: [manualManzil.surahId],
      isAuto: false,
    };
  } else if (memorizedIds.length === 0) {
    manzilPlan = {
      target: null,
      summary: "Wartet auf deinen Bestand",
      detail: "Sobald du Suren markierst, entsteht dein 7-Tage-Manzil",
      surahIds: [],
      isAuto: true,
    };
  } else {
    // Exclude Sabqi surahs only if user has memorized enough older surahs beyond Sabqi
    const sabqiSet = new Set(sabqiPlan.surahIds);
    const olderMemorized = memorizedIds.filter((id) => !sabqiSet.has(id));
    const pool = olderMemorized.length >= 3 ? olderMemorized : memorizedIds;

    // Distribute pool cleanly across 7 days (proportional by count)
    const bucketsCount = Math.min(7, pool.length);
    const bucketIndex = dayIdx % bucketsCount;
    const perBucket = Math.ceil(pool.length / bucketsCount);
    const start = bucketIndex * perBucket;
    const todaySlice = pool.slice(start, start + perBucket);
    const slice = todaySlice.length > 0 ? todaySlice : pool.slice(0, perBucket);

    const fmt = formatSurahRange(slice);
    manzilPlan = {
      target: fmt.target,
      summary: fmt.summary,
      detail:
        bucketsCount > 1
          ? `Tag ${bucketIndex + 1}/${bucketsCount} · ${fmt.detail}`
          : fmt.detail,
      surahIds: slice,
      isAuto: true,
    };
  }

  const pagesCount = memorizedPages.size;
  const memorizedAyahsCount = countTotalMemorizedAyahs(memorizedSurahs, memorizedAyahs);
  const percent = Math.round((memorizedAyahsCount / TOTAL_QURAN_AYAHS) * 100);

  return {
    sabaq: sabaqPlan,
    sabqi: sabqiPlan,
    manzil: manzilPlan,
    stats: {
      memorizedCount: memorizedIds.length,
      learningCount: learningIds.length,
      memorizedAyahsCount,
      totalAyahsCount: TOTAL_QURAN_AYAHS,
      pagesCount,
      percent,
    },
  };
}
