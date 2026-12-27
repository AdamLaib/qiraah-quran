"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, ChevronLeft, ChevronRight, Eye, EyeOff, RotateCcw } from "lucide-react";
import { getChapterMeta, TRANSLATIONS } from "@/data/quranMetadata";
import { tokenizeUthmaniVerse } from "@/lib/arabicAnalyzer";
import { triggerHapticTick } from "@/lib/haptics";
import { computeAdaptiveHifzPlan } from "@/lib/hifzPlanner";
import { useQuranStore } from "@/store/useQuranStore";
import type { SurahData, VerseData } from "@/types/quran";
import type { WordHoverTarget } from "@/components/WordHoverPopover";

const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

export function toArabicIndic(num: number): string {
  return String(num)
    .split("")
    .map((d) => ARABIC_DIGITS[Number(d)] ?? d)
    .join("");
}

export interface ClickedWordContext {
  tokenIndex: number;
  wordRect: DOMRect;
}

interface QuranReaderProps {
  surahData: SurahData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectAyah: (
    verse: VerseData,
    rect: DOMRect,
    wordContext?: ClickedWordContext
  ) => void;
  onHoverWordStart: (target: Omit<WordHoverTarget, "pinned">) => void;
  onHoverWordEnd: () => void;
  onPinWord: (target: Omit<WordHoverTarget, "pinned">) => void;
}

const LONG_PRESS_MS = 380;

export function QuranReader({
  surahData,
  loading,
  error,
  onRetry,
  onSelectAyah,
  onHoverWordStart,
  onHoverWordEnd,
  onPinWord,
}: QuranReaderProps) {
  const currentSurah = useQuranStore((s) => s.currentSurah);
  const mode = useQuranStore((s) => s.mode);
  const showTranslation = useQuranStore((s) => s.showTranslation);
  const fontSize = useQuranStore((s) => s.fontSize);
  const translationId = useQuranStore((s) => s.translationId);
  const popoverAyah = useQuranStore((s) => s.popoverAyah);
  const playingSurah = useQuranStore((s) => s.playingSurah);
  const playingAyah = useQuranStore((s) => s.playingAyah);
  const isPlaying = useQuranStore((s) => s.isPlaying);
  const revealedAyahs = useQuranStore((s) => s.revealedAyahs);
  const bookmarks = useQuranStore((s) => s.bookmarks);
  const pendingJumpAyah = useQuranStore((s) => s.pendingJumpAyah);

  const clearPendingJump = useQuranStore((s) => s.clearPendingJump);
  const setActiveAyah = useQuranStore((s) => s.setActiveAyah);
  const toggleRevealAyah = useQuranStore((s) => s.toggleRevealAyah);
  const clearRevealedAyahs = useQuranStore((s) => s.clearRevealedAyahs);
  const toggleBookmark = useQuranStore((s) => s.toggleBookmark);
  const navigateTo = useQuranStore((s) => s.navigateTo);

  const chapter = getChapterMeta(currentSurah);
  const translationMeta = useMemo(
    () => TRANSLATIONS.find((t) => t.id === translationId) ?? TRANSLATIONS[0],
    [translationId]
  );

  const bookmarkedSet = useMemo(
    () => new Set(bookmarks.map((b) => b.verseKey)),
    [bookmarks]
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const touchCooldownRef = useRef(false);
  const touchCooldownTimerRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);
  const [ayahSwipe, setAyahSwipe] = useState<{ verseKey: string; dx: number } | null>(null);
  const ayahSwipeRef = useRef<{
    verseKey: string;
    x: number;
    y: number;
    locked: "h" | "v" | null;
    crossed: boolean;
  } | null>(null);

  const markTouchInteraction = () => {
    touchCooldownRef.current = true;
    if (touchCooldownTimerRef.current !== null) {
      window.clearTimeout(touchCooldownTimerRef.current);
    }
    touchCooldownTimerRef.current = window.setTimeout(() => {
      touchCooldownRef.current = false;
      touchCooldownTimerRef.current = null;
    }, 700);
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressStartRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
      if (touchCooldownTimerRef.current !== null) {
        window.clearTimeout(touchCooldownTimerRef.current);
      }
    };
  }, []);

  // Scroll to target ayah when jumping via Quick-Jump, Wave Fast-Scroller, or Bookmark
  useEffect(() => {
    if (!surahData || pendingJumpAyah === null) return;
    if (surahData.chapterId !== currentSurah) return;

    const target = pendingJumpAyah;
    const raf = window.requestAnimationFrame(() => {
      window.dispatchEvent(new Event("qiraah:keep-topbar"));
      if (target <= 1) {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      } else {
        const el = document.querySelector<HTMLElement>(`[data-ayah="${target}"]`);
        if (el) {
          const top = el.getBoundingClientRect().top + window.scrollY - 96;
          window.scrollTo({ top: Math.max(0, top), behavior: "instant" as ScrollBehavior });
        }
      }
      clearPendingJump();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [surahData, currentSurah, pendingJumpAyah, clearPendingJump]);

  // Gently keep currently recited ayah centered in view
  useEffect(() => {
    if (!isPlaying || playingSurah !== currentSurah || !playingAyah) return;
    const el = document.querySelector<HTMLElement>(`[data-ayah="${playingAyah}"]`);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight;
    if (rect.top < 88 || rect.bottom > vh - 120) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [isPlaying, playingSurah, playingAyah, currentSurah]);

  // Continuously track the active ayah at the upper reading focal line
  useEffect(() => {
    if (!surahData || surahData.verses.length === 0) return;

    let rafId = 0;
    const updateActiveFromScroll = () => {
      rafId = 0;
      const nodes = containerRef.current?.querySelectorAll<HTMLElement>("[data-ayah]");
      if (!nodes || nodes.length === 0) return;

      const focalY = 148;
      let bestAyah = 1;
      let bestPage: number | undefined;
      let bestDist = Infinity;

      for (const node of nodes) {
        const rect = node.getBoundingClientRect();
        if (rect.top <= focalY && rect.bottom >= focalY) {
          bestAyah = Number(node.dataset.ayah);
          bestPage = node.dataset.page ? Number(node.dataset.page) : undefined;
          break;
        }
        const dist = Math.abs(rect.top - focalY);
        if (dist < bestDist) {
          bestDist = dist;
          bestAyah = Number(node.dataset.ayah);
          bestPage = node.dataset.page ? Number(node.dataset.page) : undefined;
        }
      }
      setActiveAyah(bestAyah, bestPage);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateActiveFromScroll);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [surahData, mode, setActiveAyah]);

  const computeClickAnchor = (
    e: React.MouseEvent<HTMLElement>,
    wordContext?: ClickedWordContext
  ): DOMRect => {
    if (wordContext) return wordContext.wordRect;
    const elRect = e.currentTarget.getBoundingClientRect();
    const vh = window.innerHeight;
    // If clicking a tall ayah whose top is above viewport, anchor cleanly at click point
    if (elRect.height > vh * 0.55 || elRect.top < 64) {
      return new DOMRect(e.clientX - 24, e.clientY - 12, 48, 24);
    }
    return elRect;
  };

  const handleAyahClick = (
    e: React.MouseEvent<HTMLElement>,
    verse: VerseData,
    wordContext?: ClickedWordContext
  ) => {
    e.stopPropagation();
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }

    setActiveAyah(verse.verseNumber, verse.pageNumber);

    if (mode === "hifz") {
      const isRevealed = !!revealedAyahs[verse.verseKey];
      if (!isRevealed) {
        // Hidden Hifz ayah: first tap ONLY reveals silently (no audio, no popover)
        toggleRevealAyah(verse.verseKey);
        return;
      }
    }

    const rect = computeClickAnchor(e, wordContext);
    onSelectAyah(verse, rect, wordContext);
  };

  const handleWordMouseEnter = (
    e: React.MouseEvent<HTMLElement>,
    verse: VerseData,
    tokenIdx: number
  ) => {
    // Ignore synthetic mouseenter dispatched after a mobile touch tap
    if (touchCooldownRef.current) return;
    onHoverWordStart({
      surahId: currentSurah,
      ayahNumber: verse.verseNumber,
      verseKey: verse.verseKey,
      verse,
      tokenIndex: tokenIdx,
      anchorRect: e.currentTarget.getBoundingClientRect(),
      mode,
    });
  };

  const handleWordTouchStart = (
    e: React.TouchEvent<HTMLElement>,
    verse: VerseData,
    tokenIdx: number
  ) => {
    markTouchInteraction();
    longPressFiredRef.current = false;
    clearLongPress();

    const t = e.touches[0];
    if (!t) return;
    const targetEl = e.currentTarget;
    longPressStartRef.current = { x: t.clientX, y: t.clientY };

    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      longPressFiredRef.current = true;
      setActiveAyah(verse.verseNumber, verse.pageNumber);
      onPinWord({
        surahId: currentSurah,
        ayahNumber: verse.verseNumber,
        verseKey: verse.verseKey,
        verse,
        tokenIndex: tokenIdx,
        anchorRect: targetEl.getBoundingClientRect(),
        mode,
      });
    }, LONG_PRESS_MS);
  };

  const handleWordTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    const start = longPressStartRef.current;
    const t = e.touches[0];
    if (!start || !t) return;
    if (Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) {
      clearLongPress();
    }
  };

  const handleWordTouchEnd = () => {
    markTouchInteraction();
    clearLongPress();
  };

  const verses = useMemo(() => surahData?.verses ?? [], [surahData]);
  const revealedCount = useMemo(
    () => verses.filter((v) => revealedAyahs[v.verseKey]).length,
    [verses, revealedAyahs]
  );

  const memorizedSurahs = useQuranStore((s) => s.memorizedSurahs);
  const memorizedAyahs = useQuranStore((s) => s.memorizedAyahs);
  const recentMemorizedOrder = useQuranStore((s) => s.recentMemorizedOrder);
  const hifzDirection = useQuranStore((s) => s.hifzDirection);
  const manualSabaq = useQuranStore((s) => s.manualSabaq);
  const manualSabqi = useQuranStore((s) => s.manualSabqi);
  const manualManzil = useQuranStore((s) => s.manualManzil);
  const dailyAyahTarget = useQuranStore((s) => s.dailyAyahTarget);
  const memorizedStatus = memorizedSurahs[currentSurah] ?? "none";
  const setSurahStatus = useQuranStore((s) => s.setSurahStatus);
  const setHifzDrawerOpen = useQuranStore((s) => s.setHifzDrawerOpen);

  const todaySabaqTarget = useMemo(() => {
    if (mode !== "hifz") return null;
    const plan = computeAdaptiveHifzPlan({
      memorizedSurahs,
      memorizedAyahs,
      recentMemorizedOrder,
      direction: hifzDirection,
      manualSabaq,
      manualSabqi,
      manualManzil,
      dailyAyahTarget,
    });
    return plan.sabaq.target;
  }, [
    mode,
    memorizedSurahs,
    memorizedAyahs,
    recentMemorizedOrder,
    hifzDirection,
    manualSabaq,
    manualSabqi,
    manualManzil,
    dailyAyahTarget,
  ]);

  const isCurrentSurahTodaySabaq =
    todaySabaqTarget !== null && todaySabaqTarget.surahId === currentSurah;

  return (
    <main
      id="quran-reader"
      ref={containerRef}
      className="mx-auto w-full max-w-[740px] px-5 pt-22 pb-36 sm:px-10 sm:pt-26"
    >
      {/* Minimal Editorial Surah Header */}
      <header className="mb-10 text-center sm:mb-12">
        <div className="mb-2 flex items-center justify-center gap-2.5 text-[11px] font-medium tracking-[0.14em] uppercase text-[var(--text-subtle)]">
          <span>Surah {chapter.id}</span>
          <span>·</span>
          <span>{chapter.revelationPlace === "makkah" ? "Meccan" : "Medinan"}</span>
          <span>·</span>
          <span>{chapter.versesCount} Ayahs</span>
          <span>·</span>
          <span>p. {chapter.pages[0]}</span>
        </div>

        <h1
          className="quran-arabic-compact mb-1.5 text-4xl font-normal text-[var(--text)] sm:text-5xl"
          lang="ar"
        >
          {chapter.nameArabic}
        </h1>

        <p className="text-sm font-medium tracking-[-0.01em] text-[var(--text-muted)]">
          {chapter.nameSimple}
          <span className="mx-2 text-[var(--text-subtle)]">·</span>
          <span className="font-normal text-[var(--text-subtle)]">
            {chapter.translatedName}
          </span>
        </p>

        {/* Subtle Hifz helper bar only when in Hifz mode */}
        {mode === "hifz" && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <div className="inline-flex items-center gap-3 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1 text-xs text-[var(--text-muted)]">
              <span>Tippe zum Aufdecken · nochmal tippen für Menü</span>
              {revealedCount > 0 && (
                <>
                  <span className="h-3 w-px bg-[var(--border-strong)]" />
                  <button
                    type="button"
                    onClick={clearRevealedAyahs}
                    className="inline-flex items-center gap-1 font-medium text-[var(--text)] hover:opacity-75"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Alle verdecken ({revealedCount})
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                setSurahStatus(
                  currentSurah,
                  memorizedStatus === "memorized" ? "none" : "memorized"
                )
              }
              className="rounded-full border border-[var(--border)] px-3 py-1 text-xs font-medium transition-colors hover:border-[var(--border-strong)]"
              style={{
                backgroundColor:
                  memorizedStatus === "memorized" ? "var(--accent)" : "transparent",
                color:
                  memorizedStatus === "memorized"
                    ? "var(--accent-fg)"
                    : "var(--text-muted)",
              }}
            >
              {memorizedStatus === "memorized" ? "Auswendig ✓" : "Als gelernt markieren"}
            </button>

            <button
              id="hifz-today-goal-pill"
              type="button"
              onClick={() => setHifzDrawerOpen(true)}
              className="rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              {isCurrentSurahTodaySabaq && todaySabaqTarget
                ? `Heute: Ayah ${
                    todaySabaqTarget.fromAyah === todaySabaqTarget.toAyah
                      ? todaySabaqTarget.fromAyah
                      : `${todaySabaqTarget.fromAyah}–${todaySabaqTarget.toAyah}`
                  } · ${dailyAyahTarget}/Tag`
                : `Tagesziel: ${dailyAyahTarget} ${dailyAyahTarget === 1 ? "Ayah" : "Ayat"} · Sabaq`}
            </button>
          </div>
        )}

        {/* Bismillah header for all Surahs except Al-Fatihah (already Ayah 1) and At-Tawbah (9) */}
        {chapter.bismillahPre && (
          <div
            className="quran-arabic mt-8 pt-6 text-center text-[var(--text)]"
            style={{
              fontSize: `${Math.max(24, Math.min(36, fontSize * 0.88))}px`,
              borderTop: "1px solid var(--border)",
            }}
            lang="ar"
          >
            بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
          </div>
        )}
      </header>

      {/* Error State */}
      {error && !surahData && (
        <div className="my-16 text-center">
          <p className="mb-3 text-sm text-[var(--text-muted)]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-85"
          >
            Retry
          </button>
        </div>
      )}

      {/* Subtle Loading Shimmer (only on first-ever uncached fetch) */}
      {loading && !surahData && (
        <div className="space-y-8 py-4" aria-busy="true" aria-label="Loading Surah">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <div
                className="ml-auto h-8 rounded bg-[var(--surface)] animate-subtle-pulse"
                style={{ width: `${72 + (i % 3) * 9}%` }}
              />
              {mode === "study" && (
                <div
                  className="h-4 rounded bg-[var(--surface)] animate-subtle-pulse"
                  style={{ width: `${60 + (i % 2) * 20}%` }}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* STUDY & HIFZ MODES: Pure vertical rhythm with subtle Mushaf page-start markers */}
      {surahData && (mode === "study" || mode === "hifz") && (
        <div>
          {verses.map((verse, idx) => {
            const prevVerse = idx > 0 ? verses[idx - 1] : null;
            const hasPage = typeof verse.pageNumber === "number" && verse.pageNumber > 0;
            const isFirstPageMarker = idx === 0 && hasPage;
            const isNewPageBreak =
              idx > 0 &&
              hasPage &&
              prevVerse !== null &&
              prevVerse.pageNumber > 0 &&
              verse.pageNumber !== prevVerse.pageNumber;
            const startsNewJuz =
              idx > 0 &&
              prevVerse !== null &&
              verse.juzNumber > 0 &&
              verse.juzNumber !== prevVerse.juzNumber;

            const isSelected = popoverAyah === verse.verseNumber;
            const isReciting =
              playingSurah === currentSurah && playingAyah === verse.verseNumber;
            const isBookmarked = bookmarkedSet.has(verse.verseKey);
            const isRevealed = mode !== "hifz" || !!revealedAyahs[verse.verseKey];
            const isTodaySabaqAyah =
              mode === "hifz" &&
              isCurrentSurahTodaySabaq &&
              todaySabaqTarget !== null &&
              verse.verseNumber >= todaySabaqTarget.fromAyah &&
              verse.verseNumber <= todaySabaqTarget.toAyah;

            return (
              <div key={verse.verseKey}>
                {(isFirstPageMarker || isNewPageBreak) && (
                  <div
                    data-page-break={verse.pageNumber}
                    data-new-page={isNewPageBreak ? "true" : "false"}
                    className={`flex items-center gap-3 select-none ${
                      isNewPageBreak ? "my-3 pt-2" : "mb-2"
                    }`}
                  >
                    <span
                      className="h-px flex-1"
                      style={{
                        backgroundColor: isNewPageBreak
                          ? "var(--border-strong)"
                          : "var(--border)",
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        window.dispatchEvent(new Event("qiraah:keep-topbar"));
                        useQuranStore.getState().setMode("read");
                        useQuranStore.getState().navigateToPage(verse.pageNumber);
                        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
                      }}
                      title={`Mushaf-Seite ${verse.pageNumber} im Read-Modus öffnen`}
                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-medium tracking-[0.12em] uppercase tabular-nums text-[var(--text-subtle)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
                    >
                      {isNewPageBreak && (
                        <span
                          className="h-1 w-1 rounded-full bg-[var(--text-subtle)]"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {isNewPageBreak
                          ? `Neue Seite · ${verse.pageNumber}`
                          : `Seite ${verse.pageNumber}`}
                      </span>
                      <span className="opacity-70">·</span>
                      <span lang="ar" className="text-[11px] tracking-normal normal-case">
                        {toArabicIndic(verse.pageNumber)}
                      </span>
                      {startsNewJuz && (
                        <>
                          <span className="opacity-70">·</span>
                          <span>Juz {verse.juzNumber}</span>
                        </>
                      )}
                    </button>
                    <span
                      className="h-px flex-1"
                      style={{
                        backgroundColor: isNewPageBreak
                          ? "var(--border-strong)"
                          : "var(--border)",
                      }}
                    />
                  </div>
                )}

                {(() => {
                  const swipeDx =
                    ayahSwipe?.verseKey === verse.verseKey ? ayahSwipe.dx : 0;
                  return (
                    <div className="relative -mx-3 overflow-hidden rounded-xl sm:-mx-5">
                      {/* Silent swipe-right cue (Hifz reveal/hide) */}
                      {mode === "hifz" && swipeDx > 6 && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-xs font-medium text-[var(--text-muted)]"
                          style={{ opacity: Math.min(1, swipeDx / 44) }}
                        >
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-2.5 py-1">
                            {isRevealed ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" />
                                <span>Verdecken</span>
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" />
                                <span>Aufdecken</span>
                              </>
                            )}
                          </span>
                        </div>
                      )}

                      {/* Silent swipe-left cue (Bookmark toggle) */}
                      {swipeDx < -6 && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-4 text-xs font-medium text-[var(--text-muted)]"
                          style={{ opacity: Math.min(1, Math.abs(swipeDx) / 44) }}
                        >
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-2.5 py-1">
                            <Bookmark
                              className={`h-3.5 w-3.5 ${isBookmarked ? "" : "fill-current"}`}
                            />
                            <span>{isBookmarked ? "Entfernen" : "Merken"}</span>
                          </span>
                        </div>
                      )}

                      <article
                        data-ayah={verse.verseNumber}
                        data-page={verse.pageNumber}
                        data-sabaq-today={isTodaySabaqAyah ? "true" : undefined}
                        onClick={(e) => handleAyahClick(e, verse)}
                        onTouchStart={(e) => {
                          const t = e.touches[0];
                          if (!t) return;
                          ayahSwipeRef.current = {
                            verseKey: verse.verseKey,
                            x: t.clientX,
                            y: t.clientY,
                            locked: null,
                            crossed: false,
                          };
                        }}
                        onTouchMove={(e) => {
                          const start = ayahSwipeRef.current;
                          if (!start || start.verseKey !== verse.verseKey) return;
                          const t = e.touches[0];
                          if (!t) return;
                          const dx = t.clientX - start.x;
                          const dy = t.clientY - start.y;
                          if (!start.locked) {
                            if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
                              start.locked = "v";
                              return;
                            }
                            if (Math.abs(dx) > 18 && Math.abs(dx) > Math.abs(dy) * 1.6) {
                              start.locked = "h";
                              clearLongPress();
                            } else {
                              return;
                            }
                          }
                          if (start.locked === "h") {
                            // Right swipe only enabled in Hifz mode; left swipe enabled in Study & Hifz
                            if (dx > 0 && mode !== "hifz") return;
                            const damped = Math.max(-72, Math.min(72, dx * 0.52));
                            if (Math.abs(damped) >= 48 && !start.crossed) {
                              start.crossed = true;
                              triggerHapticTick(6);
                            }
                            setAyahSwipe({ verseKey: verse.verseKey, dx: damped });
                          }
                        }}
                        onTouchEnd={() => {
                          const start = ayahSwipeRef.current;
                          ayahSwipeRef.current = null;
                          if (start && start.verseKey === verse.verseKey && start.locked === "h") {
                            if (swipeDx >= 48 && mode === "hifz") {
                              longPressFiredRef.current = true;
                              toggleRevealAyah(verse.verseKey);
                            } else if (swipeDx <= -48) {
                              longPressFiredRef.current = true;
                              toggleBookmark({
                                verseKey: verse.verseKey,
                                surahId: currentSurah,
                                ayahNumber: verse.verseNumber,
                                surahName: chapter.nameSimple,
                                snippet:
                                  verse.translation.slice(0, 72) ||
                                  verse.textUthmani.slice(0, 48),
                              });
                            }
                          }
                          setAyahSwipe(null);
                        }}
                        onTouchCancel={() => {
                          ayahSwipeRef.current = null;
                          setAyahSwipe(null);
                        }}
                        className={`group relative cursor-pointer rounded-xl px-3 py-6 transition-colors duration-150 hover:bg-[var(--highlight-bg)] sm:px-5 sm:py-7 ${
                          idx > 0 && !isNewPageBreak ? "border-t border-[var(--border)]" : ""
                        }`}
                        style={{
                          backgroundColor: isReciting
                            ? "var(--playing-bg)"
                            : isSelected
                              ? "var(--highlight-bg)"
                              : "var(--bg)",
                          transform:
                            swipeDx !== 0 ? `translate3d(${swipeDx}px, 0, 0)` : undefined,
                          transition:
                            swipeDx !== 0
                              ? "none"
                              : "transform 180ms cubic-bezier(0.22, 1, 0.36, 1), background-color 150ms ease",
                        }}
                      >
                        {/* Whisper-quiet verse key indicator only (no persistent Hifz button clutter) */}
                        <div className="mb-3 flex items-center text-[11px] tabular-nums text-[var(--text-subtle)]">
                          <span className="inline-flex items-center gap-1.5 px-1 py-0.5">
                            <span>{verse.verseKey}</span>
                            {isTodaySabaqAyah && (
                              <span className="rounded-full bg-[var(--surface)] px-1.5 py-0.25 text-[10px] font-medium text-[var(--text-muted)]">
                                Heute
                              </span>
                            )}
                      {isBookmarked && (
                        <Bookmark className="h-3 w-3 fill-current text-[var(--text)]" />
                      )}
                      {isReciting && (
                        <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent)] animate-subtle-pulse" />
                      )}
                    </span>
                  </div>

                  {/* Arabic Uthmani Text */}
                  <p
                    dir="rtl"
                    lang="ar"
                    className={`quran-arabic text-right text-[var(--text)] ${
                      mode === "hifz"
                        ? isRevealed
                          ? "hifz-revealed"
                          : "hifz-masked"
                        : ""
                    }`}
                    style={{ fontSize: `${fontSize}px` }}
                  >
                    {mode === "study" || (mode === "hifz" && isRevealed)
                      ? tokenizeUthmaniVerse(verse.textUthmani).map((tok, tokenIdx) => (
                          <span key={`${verse.verseKey}-${tokenIdx}`}>
                            <span
                              data-word-token={
                                tok.wordPosition
                                  ? `${verse.verseKey}:${tok.wordPosition}`
                                  : `${verse.verseKey}:sign-${tokenIdx}`
                              }
                              role="button"
                              tabIndex={0}
                              onMouseEnter={(e) => handleWordMouseEnter(e, verse, tokenIdx)}
                              onMouseLeave={onHoverWordEnd}
                              onTouchStart={(e) => handleWordTouchStart(e, verse, tokenIdx)}
                              onTouchMove={handleWordTouchMove}
                              onTouchEnd={handleWordTouchEnd}
                              onTouchCancel={handleWordTouchEnd}
                              onContextMenu={(e) => {
                                if (touchCooldownRef.current) {
                                  e.preventDefault();
                                }
                              }}
                              onClick={(e) => {
                                handleAyahClick(e, verse, {
                                  tokenIndex: tokenIdx,
                                  wordRect: e.currentTarget.getBoundingClientRect(),
                                });
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setActiveAyah(verse.verseNumber, verse.pageNumber);
                                  const wordRect = e.currentTarget.getBoundingClientRect();
                                  onSelectAyah(verse, wordRect, {
                                    tokenIndex: tokenIdx,
                                    wordRect,
                                  });
                                }
                              }}
                              className="cursor-pointer rounded-md px-0.5 transition-colors duration-100 hover:bg-[var(--surface)] focus-visible:outline-1 focus-visible:outline-[var(--accent)]"
                            >
                              {tok.text}
                            </span>{" "}
                          </span>
                        ))
                      : verse.textUthmani}
                    <span className="ayah-marker">{toArabicIndic(verse.verseNumber)}</span>
                  </p>

                  {/* Translation underneath (Study mode only when visible) */}
                  {mode === "study" && showTranslation && verse.translation && (
                    <p className="mt-4 max-w-[62ch] text-[15px] leading-[1.78] text-[var(--text-muted)] sm:text-[15.5px]">
                      {verse.translation}
                    </p>
                  )}
                      </article>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}

      {/* Minimal Surah Footer */}
      {surahData && (
        <footer className="mt-14 border-t border-[var(--border)] pt-8">
          <div className="flex items-center justify-between gap-4">
            {currentSurah > 1 ? (
              <button
                type="button"
                onClick={() => navigateTo(currentSurah - 1, 1)}
                className="group flex items-center gap-2 rounded-full border border-[var(--border)] px-4 py-2 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
              >
                <ChevronLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                <span>{getChapterMeta(currentSurah - 1).nameSimple}</span>
              </button>
            ) : (
              <div />
            )}

            {currentSurah < 114 && (
              <button
                type="button"
                onClick={() => navigateTo(currentSurah + 1, 1)}
                className="group flex items-center gap-2 rounded-full border border-[var(--border)] px-4 py-2 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
              >
                <span>{getChapterMeta(currentSurah + 1).nameSimple}</span>
                <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>
            )}
          </div>

          <p className="mt-6 text-center text-[11px] text-[var(--text-subtle)]">
            {mode === "study" && showTranslation ? `${translationMeta.name} · ` : ""}
            Hover/Tippen für Wort-Wurzel &amp; Menü · Qira&apos;ah v1.2.0
          </p>
        </footer>
      )}
    </main>
  );
}
