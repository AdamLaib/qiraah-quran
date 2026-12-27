"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { CHAPTERS, getChapterMeta, getSurahsForJuz } from "@/data/quranMetadata";
import { getMemorizedAyahSet } from "@/lib/ayahProgress";
import { computeAdaptiveHifzPlan, type HifzDirection } from "@/lib/hifzPlanner";
import type {
  ArabicFontId,
  BookmarkItem,
  HifzDailyLog,
  HifzSlotType,
  HifzTarget,
  LoopMode,
  MemorizationStatus,
  PlaybackSpeed,
  ReadingMode,
  ThemeMode,
} from "@/types/quran";

export function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

interface QuranState {
  // Navigation & reading position
  currentSurah: number;
  activeAyah: number;
  currentPage: number; // Madani Mushaf page 1..604
  pendingJumpAyah: number | null;

  // Reading modes & display preferences
  mode: ReadingMode;
  showTranslation: boolean;
  theme: ThemeMode;
  arabicFont: ArabicFontId;
  fontSize: number; // px for Arabic text, range 22..54

  // Resource selections
  reciterId: number;
  translationId: number;
  tafsirId: number;

  // Hifz mode revealed ayahs (keyed by verseKey e.g. "67:1")
  revealedAyahs: Record<string, boolean>;

  // Adaptive Sabaq / Sabqi / Manzil + Memorized Overview
  hifzDrawerOpen: boolean;
  hifzDirection: HifzDirection;
  dailyAyahTarget: number; // configurable daily Sabaq target (default 3, range 1..30)
  memorizedSurahs: Record<number, MemorizationStatus>;
  memorizedAyahs: Record<number, number[]>; // partial per-Surah sorted 1-based memorized ayahs
  recentMemorizedOrder: number[];
  manualSabaq: HifzTarget | null;
  manualSabqi: HifzTarget | null;
  manualManzil: HifzTarget | null;
  dailyHifz: HifzDailyLog;

  // Contextual UI state
  popoverAyah: number | null;
  tafsirVerseKey: string | null;
  quickJumpOpen: boolean;

  // Audio playback state
  audioActive: boolean;
  isPlaying: boolean;
  playingSurah: number | null;
  playingAyah: number | null;
  loopMode: LoopMode;
  loopIteration: number;
  playbackSpeed: PlaybackSpeed;
  audioError: string | null;

  // Bookmarks
  bookmarks: BookmarkItem[];

  // Navigation Actions
  navigateTo: (surahId: number, ayahNumber?: number, pageOverride?: number) => void;
  navigateToPage: (pageNumber: number) => void;
  syncPageFromReader: (pageNumber: number, surahId?: number, ayahNumber?: number) => void;
  clearPendingJump: () => void;
  setActiveAyah: (ayahNumber: number, pageNumber?: number) => void;

  // Mode & Display Actions
  setMode: (mode: ReadingMode) => void;
  toggleTranslation: () => void;
  setTheme: (theme: ThemeMode) => void;
  cycleTheme: () => void;
  setArabicFont: (font: ArabicFontId) => void;
  increaseFontSize: () => void;
  decreaseFontSize: () => void;
  setReciterId: (id: number) => void;
  setTranslationId: (id: number) => void;
  setTafsirId: (id: number) => void;

  // Hifz peek/reveal
  toggleRevealAyah: (verseKey: string) => void;
  clearRevealedAyahs: () => void;

  // Adaptive Sabaq / Sabqi / Manzil + Memorized Actions
  setHifzDrawerOpen: (open: boolean) => void;
  setHifzDirection: (direction: HifzDirection) => void;
  setDailyAyahTarget: (count: number) => void;
  setSurahStatus: (surahId: number, status: MemorizationStatus) => void;
  cycleSurahStatus: (surahId: number) => void;
  toggleMemorizedAyah: (surahId: number, ayahNumber: number) => void;
  setMemorizedAyahUpTo: (surahId: number, upToAyah: number) => void;
  setMemorizedAyahRange: (
    surahId: number,
    fromAyah: number,
    toAyah: number,
    memorized: boolean
  ) => void;
  markJuzMemorized: (juzNumber: number, memorized: boolean) => void;
  setHifzSlotOverride: (slot: HifzSlotType, target: HifzTarget | null) => void;
  toggleDailySlot: (slot: HifzSlotType) => void;
  toggleDailySlotSurah: (
    slot: HifzSlotType,
    surahId: number,
    slotSurahIds: number[]
  ) => void;
  completeAndAdvanceSabaq: () => void;

  // Overlays
  setPopoverAyah: (ayahNumber: number | null) => void;
  openTafsir: (verseKey: string) => void;
  closeTafsir: () => void;
  setQuickJumpOpen: (open: boolean) => void;
  closeAllOverlays: () => void;

  // Audio controls
  playAyah: (surahId: number, ayahNumber: number, options?: { loop?: LoopMode }) => void;
  togglePlayPause: () => void;
  stopAudio: () => void;
  setIsPlaying: (playing: boolean) => void;
  setPlayingPosition: (surahId: number, ayahNumber: number) => void;
  cycleLoopMode: () => void;
  setLoopMode: (mode: LoopMode) => void;
  incrementLoopIteration: () => void;
  resetLoopIteration: () => void;
  cyclePlaybackSpeed: () => void;
  setPlaybackSpeed: (speed: PlaybackSpeed) => void;
  setAudioError: (err: string | null) => void;

  // Bookmarks
  toggleBookmark: (item: Omit<BookmarkItem, "createdAt">) => void;
}

const THEME_ORDER: ThemeMode[] = ["light", "sepia", "dark"];
const LOOP_ORDER: LoopMode[] = ["1x", "3x", "inf"];
const SPEED_ORDER: PlaybackSpeed[] = [1, 1.25, 1.5];
const STATUS_ORDER: MemorizationStatus[] = ["none", "learning", "memorized"];

export const useQuranStore = create<QuranState>()(
  persist(
    (set, get) => ({
      currentSurah: 1,
      activeAyah: 1,
      currentPage: 1,
      pendingJumpAyah: null,

      mode: "study",
      showTranslation: true,
      theme: "light",
      arabicFont: "me-quran",
      fontSize: 34,

      reciterId: 122, // Mahmoud Khalil Al-Husary (Broadcast)
      translationId: 20, // Saheeh International
      tafsirId: 169, // Ibn Kathir (Abridged)

      revealedAyahs: {},

      hifzDrawerOpen: false,
      hifzDirection: "backward",
      dailyAyahTarget: 3,
      memorizedSurahs: {
        1: "memorized",
      },
      memorizedAyahs: {},
      recentMemorizedOrder: [1],
      manualSabaq: null,
      manualSabqi: null,
      manualManzil: null,
      dailyHifz: {
        date: getTodayIso(),
        sabaqDone: false,
        sabqiDone: false,
        manzilDone: false,
      },

      popoverAyah: null,
      tafsirVerseKey: null,
      quickJumpOpen: false,

      audioActive: false,
      isPlaying: false,
      playingSurah: null,
      playingAyah: null,
      loopMode: "1x",
      loopIteration: 0,
      playbackSpeed: 1,
      audioError: null,

      bookmarks: [],

      navigateTo: (surahId, ayahNumber = 1, pageOverride) => {
        const clampedSurah = Math.max(1, Math.min(114, surahId));
        const chapter = getChapterMeta(clampedSurah);
        const targetAyah = Math.max(1, Math.min(chapter.versesCount, ayahNumber));
        const [startPage, endPage] = chapter.pages;
        const estimatedPage =
          pageOverride ??
          Math.min(
            endPage,
            Math.max(
              startPage,
              startPage +
                Math.floor(
                  ((targetAyah - 1) / Math.max(1, chapter.versesCount)) *
                    (endPage - startPage + 1)
                )
            )
          );

        set({
          currentSurah: clampedSurah,
          activeAyah: targetAyah,
          currentPage: estimatedPage,
          pendingJumpAyah: targetAyah,
          popoverAyah: null,
          revealedAyahs: {},
        });
      },

      navigateToPage: (pageNumber) => {
        const clampedPage = Math.max(1, Math.min(604, pageNumber));
        const matched =
          CHAPTERS.find((c) => clampedPage >= c.pages[0] && clampedPage <= c.pages[1]) ??
          CHAPTERS[0];
        set({
          currentPage: clampedPage,
          currentSurah: matched.id,
          activeAyah: clampedPage === matched.pages[0] ? 1 : get().activeAyah,
          popoverAyah: null,
          revealedAyahs: {},
        });
      },

      syncPageFromReader: (pageNumber, surahId, ayahNumber) => {
        const clampedPage = Math.max(1, Math.min(604, pageNumber));
        const patch: Partial<QuranState> = {};
        if (get().currentPage !== clampedPage) patch.currentPage = clampedPage;
        if (surahId !== undefined && get().currentSurah !== surahId) {
          patch.currentSurah = surahId;
        }
        if (ayahNumber !== undefined && get().activeAyah !== ayahNumber) {
          patch.activeAyah = ayahNumber;
        }
        if (Object.keys(patch).length > 0) {
          set(patch);
        }
      },

      clearPendingJump: () => set({ pendingJumpAyah: null }),

      setActiveAyah: (ayahNumber, pageNumber) => {
        const patch: Partial<QuranState> = {};
        if (get().activeAyah !== ayahNumber) patch.activeAyah = ayahNumber;
        if (pageNumber !== undefined && get().currentPage !== pageNumber) {
          patch.currentPage = Math.max(1, Math.min(604, pageNumber));
        }
        if (Object.keys(patch).length > 0) {
          set(patch);
        }
      },

      setMode: (mode) =>
        set((state) => ({
          mode,
          showTranslation: mode === "study" ? true : state.showTranslation,
          revealedAyahs: mode === "hifz" ? state.revealedAyahs : {},
          popoverAyah: null,
        })),

      toggleTranslation: () =>
        set((state) => {
          if (state.mode === "read") {
            return { mode: "study", showTranslation: true };
          }
          return { showTranslation: !state.showTranslation };
        }),

      setTheme: (theme) => set({ theme }),

      cycleTheme: () => {
        const idx = THEME_ORDER.indexOf(get().theme);
        set({ theme: THEME_ORDER[(idx + 1) % THEME_ORDER.length] });
      },

      setArabicFont: (arabicFont) => set({ arabicFont }),

      increaseFontSize: () =>
        set((state) => ({ fontSize: Math.min(54, state.fontSize + 2) })),

      decreaseFontSize: () =>
        set((state) => ({ fontSize: Math.max(22, state.fontSize - 2) })),

      setReciterId: (reciterId) => set({ reciterId, audioError: null }),
      setTranslationId: (translationId) => set({ translationId }),
      setTafsirId: (tafsirId) => set({ tafsirId }),

      toggleRevealAyah: (verseKey) =>
        set((state) => ({
          revealedAyahs: {
            ...state.revealedAyahs,
            [verseKey]: !state.revealedAyahs[verseKey],
          },
        })),

      clearRevealedAyahs: () => set({ revealedAyahs: {} }),

      setHifzDrawerOpen: (hifzDrawerOpen) =>
        set({ hifzDrawerOpen, popoverAyah: null }),

      setHifzDirection: (hifzDirection) =>
        set({ hifzDirection, manualSabaq: null }),

      setDailyAyahTarget: (count) =>
        set((state) => {
          const clamped = Math.max(1, Math.min(30, Math.round(count)));
          let nextManualSabaq = state.manualSabaq;
          if (nextManualSabaq) {
            const ch = getChapterMeta(nextManualSabaq.surahId);
            const fromAyah = Math.max(1, Math.min(ch.versesCount, nextManualSabaq.fromAyah));
            const toAyah = Math.min(ch.versesCount, fromAyah + clamped - 1);
            nextManualSabaq = {
              ...nextManualSabaq,
              fromAyah,
              toAyah,
            };
          }
          return {
            dailyAyahTarget: clamped,
            manualSabaq: nextManualSabaq,
          };
        }),

      setSurahStatus: (surahId, status) =>
        set((state) => {
          const next = { ...state.memorizedSurahs };
          const nextAyahs = { ...state.memorizedAyahs };
          let nextRecent = state.recentMemorizedOrder.filter((id) => id !== surahId);
          let nextManualSabaq = state.manualSabaq;

          if (status === "none") {
            delete next[surahId];
            delete nextAyahs[surahId];
          } else if (status === "memorized") {
            next[surahId] = "memorized";
            delete nextAyahs[surahId];
            nextRecent = [surahId, ...nextRecent].slice(0, 114);
            // If user just finished their manually set Sabaq, clear override so Sabaq advances cleanly
            if (nextManualSabaq?.surahId === surahId) {
              nextManualSabaq = null;
            }
          } else {
            next[surahId] = "learning";
          }

          return {
            memorizedSurahs: next,
            memorizedAyahs: nextAyahs,
            recentMemorizedOrder: nextRecent,
            manualSabaq: nextManualSabaq,
          };
        }),

      cycleSurahStatus: (surahId) => {
        const current = get().memorizedSurahs[surahId] ?? "none";
        const nextStatus =
          STATUS_ORDER[(STATUS_ORDER.indexOf(current) + 1) % STATUS_ORDER.length];
        get().setSurahStatus(surahId, nextStatus);
      },

      toggleMemorizedAyah: (surahId, ayahNumber) =>
        set((state) => {
          const ch = getChapterMeta(surahId);
          if (ayahNumber < 1 || ayahNumber > ch.versesCount) return {};
          const setAyahs = getMemorizedAyahSet(
            surahId,
            state.memorizedSurahs,
            state.memorizedAyahs
          );
          if (setAyahs.has(ayahNumber)) {
            setAyahs.delete(ayahNumber);
          } else {
            setAyahs.add(ayahNumber);
          }

          const nextSurahs = { ...state.memorizedSurahs };
          const nextAyahs = { ...state.memorizedAyahs };
          let nextRecent = state.recentMemorizedOrder.filter((id) => id !== surahId);
          let nextManualSabaq = state.manualSabaq;

          if (setAyahs.size === 0) {
            delete nextSurahs[surahId];
            delete nextAyahs[surahId];
          } else if (setAyahs.size >= ch.versesCount) {
            nextSurahs[surahId] = "memorized";
            delete nextAyahs[surahId];
            nextRecent = [surahId, ...nextRecent].slice(0, 114);
            if (nextManualSabaq?.surahId === surahId) nextManualSabaq = null;
          } else {
            nextSurahs[surahId] = "learning";
            nextAyahs[surahId] = Array.from(setAyahs).sort((a, b) => a - b);
            // Let adaptive Sabaq pick up cleanly from the next unmemorized ayah
            if (nextManualSabaq?.surahId === surahId) nextManualSabaq = null;
          }

          return {
            memorizedSurahs: nextSurahs,
            memorizedAyahs: nextAyahs,
            recentMemorizedOrder: nextRecent,
            manualSabaq: nextManualSabaq,
          };
        }),

      setMemorizedAyahUpTo: (surahId, upToAyah) =>
        set((state) => {
          const ch = getChapterMeta(surahId);
          const clamped = Math.max(0, Math.min(ch.versesCount, Math.round(upToAyah)));
          const nextSurahs = { ...state.memorizedSurahs };
          const nextAyahs = { ...state.memorizedAyahs };
          let nextRecent = state.recentMemorizedOrder.filter((id) => id !== surahId);
          let nextManualSabaq = state.manualSabaq;

          if (clamped === 0) {
            delete nextSurahs[surahId];
            delete nextAyahs[surahId];
          } else if (clamped >= ch.versesCount) {
            nextSurahs[surahId] = "memorized";
            delete nextAyahs[surahId];
            nextRecent = [surahId, ...nextRecent].slice(0, 114);
            if (nextManualSabaq?.surahId === surahId) nextManualSabaq = null;
          } else {
            const list: number[] = [];
            for (let i = 1; i <= clamped; i++) list.push(i);
            nextSurahs[surahId] = "learning";
            nextAyahs[surahId] = list;
            if (nextManualSabaq?.surahId === surahId) nextManualSabaq = null;
          }

          return {
            memorizedSurahs: nextSurahs,
            memorizedAyahs: nextAyahs,
            recentMemorizedOrder: nextRecent,
            manualSabaq: nextManualSabaq,
          };
        }),

      setMemorizedAyahRange: (surahId, fromAyah, toAyah, memorized) =>
        set((state) => {
          const ch = getChapterMeta(surahId);
          const start = Math.max(1, Math.min(ch.versesCount, Math.min(fromAyah, toAyah)));
          const end = Math.max(1, Math.min(ch.versesCount, Math.max(fromAyah, toAyah)));
          const setAyahs = getMemorizedAyahSet(
            surahId,
            state.memorizedSurahs,
            state.memorizedAyahs
          );
          for (let i = start; i <= end; i++) {
            if (memorized) setAyahs.add(i);
            else setAyahs.delete(i);
          }

          const nextSurahs = { ...state.memorizedSurahs };
          const nextAyahs = { ...state.memorizedAyahs };
          let nextRecent = state.recentMemorizedOrder.filter((id) => id !== surahId);
          let nextManualSabaq = state.manualSabaq;

          if (setAyahs.size === 0) {
            delete nextSurahs[surahId];
            delete nextAyahs[surahId];
          } else if (setAyahs.size >= ch.versesCount) {
            nextSurahs[surahId] = "memorized";
            delete nextAyahs[surahId];
            nextRecent = [surahId, ...nextRecent].slice(0, 114);
            if (nextManualSabaq?.surahId === surahId) nextManualSabaq = null;
          } else {
            nextSurahs[surahId] = "learning";
            nextAyahs[surahId] = Array.from(setAyahs).sort((a, b) => a - b);
            if (nextManualSabaq?.surahId === surahId) nextManualSabaq = null;
          }

          return {
            memorizedSurahs: nextSurahs,
            memorizedAyahs: nextAyahs,
            recentMemorizedOrder: nextRecent,
            manualSabaq: nextManualSabaq,
          };
        }),

      markJuzMemorized: (juzNumber, memorized) =>
        set((state) => {
          const next = { ...state.memorizedSurahs };
          const nextAyahs = { ...state.memorizedAyahs };
          const ids = getSurahsForJuz(juzNumber);
          const idSet = new Set(ids);
          let nextRecent = state.recentMemorizedOrder.filter((id) => !idSet.has(id));
          let nextManualSabaq = state.manualSabaq;

          if (memorized) {
            for (const id of ids) {
              next[id] = "memorized";
              delete nextAyahs[id];
            }
            // Prepend newly marked Juz surahs so Sabqi reflects the newly marked Juz
            const orderedBatch =
              state.hifzDirection === "backward" ? [...ids] : [...ids].reverse();
            nextRecent = [...orderedBatch, ...nextRecent].slice(0, 114);
            if (nextManualSabaq && idSet.has(nextManualSabaq.surahId)) {
              nextManualSabaq = null;
            }
          } else {
            for (const id of ids) {
              delete next[id];
              delete nextAyahs[id];
            }
          }

          return {
            memorizedSurahs: next,
            memorizedAyahs: nextAyahs,
            recentMemorizedOrder: nextRecent,
            manualSabaq: nextManualSabaq,
          };
        }),

      setHifzSlotOverride: (slot, target) =>
        set((state) => {
          const nextMemorized = { ...state.memorizedSurahs };
          if (slot === "sabaq" && target && !nextMemorized[target.surahId]) {
            nextMemorized[target.surahId] = "learning";
          }
          if (slot === "sabaq") {
            return { manualSabaq: target, memorizedSurahs: nextMemorized };
          }
          if (slot === "sabqi") {
            return { manualSabqi: target };
          }
          return { manualManzil: target };
        }),

      toggleDailySlot: (slot) =>
        set((state) => {
          const today = getTodayIso();
          const base: HifzDailyLog =
            state.dailyHifz.date === today
              ? state.dailyHifz
              : {
                  date: today,
                  sabaqDone: false,
                  sabqiDone: false,
                  manzilDone: false,
                  checkedSurahs: {},
                };
          const field =
            slot === "sabaq"
              ? "sabaqDone"
              : slot === "sabqi"
                ? "sabqiDone"
                : "manzilDone";
          const nextVal = !base[field];

          const nextMemorized = { ...state.memorizedSurahs };
          if (slot === "sabaq" && nextVal) {
            const plan = computeAdaptiveHifzPlan({
              memorizedSurahs: state.memorizedSurahs,
              memorizedAyahs: state.memorizedAyahs,
              recentMemorizedOrder: state.recentMemorizedOrder,
              direction: state.hifzDirection,
              manualSabaq: state.manualSabaq,
              manualSabqi: state.manualSabqi,
              manualManzil: state.manualManzil,
              dailyAyahTarget: state.dailyAyahTarget,
            });
            const activeSabaqSurah = plan.sabaq.target?.surahId;
            if (activeSabaqSurah && !nextMemorized[activeSabaqSurah]) {
              nextMemorized[activeSabaqSurah] = "learning";
            }
          }

          return {
            dailyHifz: { ...base, [field]: nextVal },
            memorizedSurahs: nextMemorized,
          };
        }),

      toggleDailySlotSurah: (slot, surahId, slotSurahIds) =>
        set((state) => {
          const today = getTodayIso();
          const base: HifzDailyLog =
            state.dailyHifz.date === today
              ? state.dailyHifz
              : {
                  date: today,
                  sabaqDone: false,
                  sabqiDone: false,
                  manzilDone: false,
                  checkedSurahs: {},
                };
          const key = `${slot}:${surahId}`;
          const nextChecked = { ...(base.checkedSurahs ?? {}) };
          nextChecked[key] = !nextChecked[key];

          const field =
            slot === "sabaq"
              ? "sabaqDone"
              : slot === "sabqi"
                ? "sabqiDone"
                : "manzilDone";

          const allDone =
            slotSurahIds.length > 0 &&
            slotSurahIds.every((id) => !!nextChecked[`${slot}:${id}`]);

          return {
            dailyHifz: {
              ...base,
              checkedSurahs: nextChecked,
              [field]: allDone,
            },
          };
        }),

      completeAndAdvanceSabaq: () =>
        set((state) => {
          const plan = computeAdaptiveHifzPlan({
            memorizedSurahs: state.memorizedSurahs,
            memorizedAyahs: state.memorizedAyahs,
            recentMemorizedOrder: state.recentMemorizedOrder,
            direction: state.hifzDirection,
            manualSabaq: state.manualSabaq,
            manualSabqi: state.manualSabqi,
            manualManzil: state.manualManzil,
            dailyAyahTarget: state.dailyAyahTarget,
          });
          const curTarget = plan.sabaq.target;
          if (!curTarget) return {};

          const ch = getChapterMeta(curTarget.surahId);
          const nextMemorized = { ...state.memorizedSurahs };
          const nextAyahs = { ...state.memorizedAyahs };
          let nextRecent = [...state.recentMemorizedOrder];
          let nextManualSabaq: HifzTarget | null = null;

          // Record completed Sabaq ayahs into memorizedAyahs
          const updatedSet = getMemorizedAyahSet(
            ch.id,
            state.memorizedSurahs,
            state.memorizedAyahs
          );
          for (let a = curTarget.fromAyah; a <= curTarget.toAyah; a++) {
            if (a >= 1 && a <= ch.versesCount) updatedSet.add(a);
          }

          if (updatedSet.size >= ch.versesCount) {
            // Completed the whole Surah -> mark memorized & push to Sabqi recent stack!
            nextMemorized[ch.id] = "memorized";
            delete nextAyahs[ch.id];
            nextRecent = [ch.id, ...nextRecent.filter((id) => id !== ch.id)].slice(0, 114);
            nextManualSabaq = null;
          } else {
            // Save partial memorized ayahs and let adaptive Sabaq pick the next unmemorized chunk!
            nextMemorized[ch.id] = "learning";
            nextAyahs[ch.id] = Array.from(updatedSet).sort((a, b) => a - b);
            nextManualSabaq = null;
          }

          return {
            memorizedSurahs: nextMemorized,
            memorizedAyahs: nextAyahs,
            recentMemorizedOrder: nextRecent,
            manualSabaq: nextManualSabaq,
            // Also keep Sabqi adaptive so the finished Surah appears in Sabqi right away
            manualSabqi: null,
            dailyHifz: {
              date: getTodayIso(),
              sabaqDone: false,
              sabqiDone:
                state.dailyHifz.date === getTodayIso() ? state.dailyHifz.sabqiDone : false,
              manzilDone:
                state.dailyHifz.date === getTodayIso() ? state.dailyHifz.manzilDone : false,
              checkedSurahs:
                state.dailyHifz.date === getTodayIso()
                  ? state.dailyHifz.checkedSurahs ?? {}
                  : {},
            },
          };
        }),

      setPopoverAyah: (popoverAyah) => set({ popoverAyah }),

      openTafsir: (verseKey) => set({ tafsirVerseKey: verseKey, popoverAyah: null }),

      closeTafsir: () => set({ tafsirVerseKey: null }),

      setQuickJumpOpen: (quickJumpOpen) =>
        set({ quickJumpOpen, popoverAyah: null }),

      closeAllOverlays: () =>
        set({
          popoverAyah: null,
          tafsirVerseKey: null,
          quickJumpOpen: false,
          hifzDrawerOpen: false,
        }),

      playAyah: (surahId, ayahNumber, options) =>
        set((state) => ({
          audioActive: true,
          isPlaying: true,
          playingSurah: surahId,
          playingAyah: ayahNumber,
          activeAyah: ayahNumber,
          loopMode: options?.loop ?? state.loopMode,
          loopIteration: 0,
          popoverAyah: null,
          audioError: null,
        })),

      togglePlayPause: () => {
        const state = get();
        if (!state.audioActive || state.playingSurah === null || state.playingAyah === null) {
          set({
            audioActive: true,
            isPlaying: true,
            playingSurah: state.currentSurah,
            playingAyah: state.activeAyah,
            loopIteration: 0,
            audioError: null,
          });
          return;
        }
        set({ isPlaying: !state.isPlaying, audioError: null });
      },

      stopAudio: () =>
        set({
          audioActive: false,
          isPlaying: false,
          playingSurah: null,
          playingAyah: null,
          loopIteration: 0,
          audioError: null,
        }),

      setIsPlaying: (isPlaying) => set({ isPlaying }),

      setPlayingPosition: (surahId, ayahNumber) =>
        set({
          playingSurah: surahId,
          playingAyah: ayahNumber,
          activeAyah: ayahNumber,
          loopIteration: 0,
          audioError: null,
        }),

      cycleLoopMode: () => {
        const idx = LOOP_ORDER.indexOf(get().loopMode);
        set({ loopMode: LOOP_ORDER[(idx + 1) % LOOP_ORDER.length], loopIteration: 0 });
      },

      setLoopMode: (loopMode) => set({ loopMode, loopIteration: 0 }),

      incrementLoopIteration: () =>
        set((state) => ({ loopIteration: state.loopIteration + 1 })),

      resetLoopIteration: () => set({ loopIteration: 0 }),

      cyclePlaybackSpeed: () => {
        const idx = SPEED_ORDER.indexOf(get().playbackSpeed);
        set({ playbackSpeed: SPEED_ORDER[(idx + 1) % SPEED_ORDER.length] });
      },

      setPlaybackSpeed: (playbackSpeed) => set({ playbackSpeed }),

      setAudioError: (audioError) => set({ audioError }),

      toggleBookmark: (item) =>
        set((state) => {
          const exists = state.bookmarks.some((b) => b.verseKey === item.verseKey);
          if (exists) {
            return {
              bookmarks: state.bookmarks.filter((b) => b.verseKey !== item.verseKey),
            };
          }
          return {
            bookmarks: [{ ...item, createdAt: Date.now() }, ...state.bookmarks],
          };
        }),
    }),
    {
      name: "quran-minimal-state-v1",
      partialize: (state) => ({
        currentSurah: state.currentSurah,
        activeAyah: state.activeAyah,
        currentPage: state.currentPage,
        mode: state.mode,
        showTranslation: state.showTranslation,
        theme: state.theme,
        arabicFont: state.arabicFont,
        fontSize: state.fontSize,
        reciterId: state.reciterId,
        translationId: state.translationId,
        tafsirId: state.tafsirId,
        loopMode: state.loopMode,
        playbackSpeed: state.playbackSpeed,
        bookmarks: state.bookmarks,
        hifzDirection: state.hifzDirection,
        dailyAyahTarget: state.dailyAyahTarget,
        memorizedSurahs: state.memorizedSurahs,
        memorizedAyahs: state.memorizedAyahs,
        recentMemorizedOrder: state.recentMemorizedOrder,
        manualSabaq: state.manualSabaq,
        manualSabqi: state.manualSabqi,
        manualManzil: state.manualManzil,
        dailyHifz: state.dailyHifz,
      }),
    }
  )
);
