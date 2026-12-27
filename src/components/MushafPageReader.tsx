"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getChapterMeta } from "@/data/quranMetadata";
import {
  loadRootsIndex,
  loadSurahMorphology,
  tokenizeUthmaniVerse,
} from "@/lib/arabicAnalyzer";
import { triggerHapticTick } from "@/lib/haptics";
import {
  getCachedPageSync,
  loadMushafPage,
  prefetchMushafPage,
} from "@/lib/quranService";
import { useQuranStore } from "@/store/useQuranStore";
import type { MushafPageData, VerseData } from "@/types/quran";
import {
  toArabicIndic,
  type ClickedWordContext,
} from "@/components/QuranReader";
import type { WordHoverTarget } from "@/components/WordHoverPopover";

interface MushafPageReaderProps {
  onSelectAyah: (
    verse: VerseData,
    rect: DOMRect,
    wordContext?: ClickedWordContext
  ) => void;
  onHoverWordStart: (target: Omit<WordHoverTarget, "pinned">) => void;
  onHoverWordEnd: () => void;
  onPinWord: (target: Omit<WordHoverTarget, "pinned">) => void;
}

interface SurahGroup {
  chapterId: number;
  startsHere: boolean;
  verses: Array<VerseData & { chapterId: number }>;
}

const LONG_PRESS_MS = 380;

export function MushafPageReader({
  onSelectAyah,
  onHoverWordStart,
  onHoverWordEnd,
  onPinWord,
}: MushafPageReaderProps) {
  const currentPage = useQuranStore((s) => s.currentPage);
  const currentSurah = useQuranStore((s) => s.currentSurah);
  const reciterId = useQuranStore((s) => s.reciterId);
  const fontSize = useQuranStore((s) => s.fontSize);
  const popoverAyah = useQuranStore((s) => s.popoverAyah);
  const playingSurah = useQuranStore((s) => s.playingSurah);
  const playingAyah = useQuranStore((s) => s.playingAyah);
  const bookmarks = useQuranStore((s) => s.bookmarks);

  const navigateToPage = useQuranStore((s) => s.navigateToPage);
  const syncPageFromReader = useQuranStore((s) => s.syncPageFromReader);
  const setQuickJumpOpen = useQuranStore((s) => s.setQuickJumpOpen);

  const [reloadNonce, setReloadNonce] = useState(0);
  const reqKey = `${currentPage}:${reloadNonce}`;
  const [fetchState, setFetchState] = useState<{
    key: string;
    data: MushafPageData | null;
    error: string | null;
  }>({ key: "", data: null, error: null });
  const [swipeDragX, setSwipeDragX] = useState(0);

  const syncHit = getCachedPageSync(currentPage);
  const pageData =
    syncHit ?? (fetchState.key === reqKey ? fetchState.data : null);
  const error =
    syncHit ? null : fetchState.key === reqKey ? fetchState.error : null;
  const loading = !pageData && !error;

  const touchStartRef = useRef<{
    x: number;
    y: number;
    locked: "h" | "v" | null;
    crossed: boolean;
  } | null>(null);
  const touchCooldownRef = useRef(false);
  const touchCooldownTimerRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);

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

  // Load current Mushaf page + quietly prefetch adjacent pages for instant page turns
  useEffect(() => {
    let cancelled = false;

    loadMushafPage(currentPage, reciterId)
      .then((data) => {
        if (cancelled) return;
        setFetchState({ key: reqKey, data, error: null });
        const st = useQuranStore.getState();
        const hasActiveVerseOnPage = data.verses.some(
          (v) => v.chapterId === st.currentSurah && v.verseNumber === st.activeAyah
        );
        const firstVerse = data.verses[0];
        if (!hasActiveVerseOnPage && firstVerse) {
          syncPageFromReader(currentPage, firstVerse.chapterId, firstVerse.verseNumber);
        }
        prefetchMushafPage(currentPage + 1, reciterId);
        prefetchMushafPage(currentPage - 1, reciterId);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setFetchState({
            key: reqKey,
            data: null,
            error: err instanceof Error ? err.message : "Could not load Mushaf page",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentPage, reciterId, reqKey, syncPageFromReader]);

  const prevPageRef = useRef<number>(currentPage);
  // Reset scroll to top only when turning to a different Mushaf page (not on mode switch)
  useEffect(() => {
    if (prevPageRef.current !== currentPage) {
      prevPageRef.current = currentPage;
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [currentPage]);

  // Desktop ArrowLeft (Next page, RTL Mushaf) / ArrowRight (Prev page)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (inEditable) return;
      if (useQuranStore.getState().quickJumpOpen || useQuranStore.getState().hifzDrawerOpen) return;

      if (e.key === "ArrowLeft" && currentPage < 604) {
        e.preventDefault();
        navigateToPage(currentPage + 1);
      } else if (e.key === "ArrowRight" && currentPage > 1) {
        e.preventDefault();
        navigateToPage(currentPage - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentPage, navigateToPage]);

  const groups = useMemo<SurahGroup[]>(() => {
    if (!pageData) return [];
    const out: SurahGroup[] = [];
    for (const v of pageData.verses) {
      const prev = out[out.length - 1];
      if (!prev || prev.chapterId !== v.chapterId) {
        out.push({
          chapterId: v.chapterId,
          startsHere: v.verseNumber === 1,
          verses: [v],
        });
      } else {
        prev.verses.push(v);
      }
    }
    return out;
  }, [pageData]);

  // Background prefetch roots index + morphology for every Surah on the visible Mushaf page (0ms hover)
  useEffect(() => {
    if (groups.length === 0) return;
    void loadRootsIndex();
    const seen = new Set<number>();
    for (const g of groups) {
      if (!seen.has(g.chapterId)) {
        seen.add(g.chapterId);
        void loadSurahMorphology(g.chapterId);
      }
    }
  }, [groups]);

  const bookmarkedSet = useMemo(
    () => new Set(bookmarks.map((b) => b.verseKey)),
    [bookmarks]
  );

  const surahHeaderNames = useMemo(() => {
    if (groups.length === 0) return "";
    return groups
      .map((g) => getChapterMeta(g.chapterId).nameSimple)
      .join(" · ");
  }, [groups]);

  // Natural horizontal swipe with live damped elastic feedback for RTL Mushaf page turning
  const handleTouchStart = (e: React.TouchEvent) => {
    markTouchInteraction();
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY, locked: null, crossed: false };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    const t = e.touches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (!start.locked) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        start.locked = "v";
        return;
      }
      if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        start.locked = "h";
      } else {
        return;
      }
    }
    if (start.locked === "h") {
      const canTurn = (dx > 0 && currentPage < 604) || (dx < 0 && currentPage > 1);
      const damp = canTurn ? 0.36 : 0.12;
      const clamped = Math.max(-54, Math.min(54, dx * damp));
      if (canTurn && Math.abs(dx) >= 56 && !start.crossed) {
        start.crossed = true;
        triggerHapticTick(6);
      }
      setSwipeDragX(clamped);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    markTouchInteraction();
    const start = touchStartRef.current;
    touchStartRef.current = null;
    setSwipeDragX(0);
    if (!start) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    // Only trigger on clear horizontal swipe
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    // RTL Mushaf turning: swipe right -> next page, swipe left -> previous page
    if (dx > 0 && currentPage < 604) {
      navigateToPage(currentPage + 1);
    } else if (dx < 0 && currentPage > 1) {
      navigateToPage(currentPage - 1);
    }
  };

  const handleTouchCancel = () => {
    touchStartRef.current = null;
    setSwipeDragX(0);
  };

  const handleWordMouseEnter = (
    e: React.MouseEvent<HTMLElement>,
    verse: VerseData & { chapterId: number },
    tokenIdx: number
  ) => {
    if (touchCooldownRef.current) return;
    onHoverWordStart({
      surahId: verse.chapterId,
      ayahNumber: verse.verseNumber,
      verseKey: verse.verseKey,
      verse,
      tokenIndex: tokenIdx,
      anchorRect: e.currentTarget.getBoundingClientRect(),
      mode: "read",
    });
  };

  const handleWordTouchStart = (
    e: React.TouchEvent<HTMLElement>,
    verse: VerseData & { chapterId: number },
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
      touchStartRef.current = null; // Suppress page swipe after long-press
      setSwipeDragX(0);
      syncPageFromReader(currentPage, verse.chapterId, verse.verseNumber);
      onPinWord({
        surahId: verse.chapterId,
        ayahNumber: verse.verseNumber,
        verseKey: verse.verseKey,
        verse,
        tokenIndex: tokenIdx,
        anchorRect: targetEl.getBoundingClientRect(),
        mode: "read",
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

  const peekTargetPage =
    swipeDragX > 14 && currentPage < 604
      ? currentPage + 1
      : swipeDragX < -14 && currentPage > 1
        ? currentPage - 1
        : null;

  return (
    <main
      id="mushaf-page-reader"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      className="relative mx-auto flex min-h-dvh w-full max-w-[760px] flex-col justify-between px-4 pt-18 pb-24 sm:px-10 sm:pt-22"
    >
      {/* Subtle Elastic Page-Turn Edge Peek Pill */}
      {peekTargetPage !== null && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed top-1/2 z-30 -translate-y-1/2 rounded-full border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 py-1.5 text-[11px] font-medium tabular-nums text-[var(--text)] ${
            swipeDragX > 0 ? "left-3" : "right-3"
          }`}
          style={{
            boxShadow: "var(--shadow-md)",
            opacity: Math.min(1, Math.abs(swipeDragX) / 28),
          }}
        >
          {swipeDragX > 0 ? `← Seite ${peekTargetPage}` : `Seite ${peekTargetPage} →`}
        </div>
      )}

      {/* Mushaf Sheet */}
      <section
        key={currentPage}
        aria-label={`Mushaf Page ${currentPage}`}
        className="animate-page-turn flex flex-1 flex-col justify-between rounded-2xl px-4 py-5 sm:border sm:border-[var(--border)] sm:px-10 sm:py-8"
        style={{
          backgroundColor: "var(--bg)",
          transform:
            swipeDragX !== 0 ? `translate3d(${swipeDragX}px, 0, 0)` : undefined,
          transition:
            swipeDragX !== 0
              ? "none"
              : "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {/* Whisper-quiet Mushaf Running Header */}
        <header className="mb-5 flex items-center justify-between border-b border-[var(--border)] pb-3 text-[11px] font-medium tracking-[0.06em] text-[var(--text-subtle)]">
          <span>
            Juz {pageData?.juzNumber ?? "—"}
          </span>
          <span className="truncate px-3 text-[var(--text-muted)]">
            {surahHeaderNames || "Madani Mushaf"}
          </span>
          <button
            type="button"
            onClick={() => setQuickJumpOpen(true)}
            className="inline-flex items-center gap-1.5 tabular-nums transition-colors hover:text-[var(--text)]"
            title="Jump to any page (Cmd+K → 'p 562')"
          >
            <span className="h-1 w-1 rounded-full bg-[var(--text-subtle)]" aria-hidden="true" />
            <span>
              Seite {currentPage} · {toArabicIndic(currentPage)}
            </span>
          </button>
        </header>

        {/* Subtle start-of-page indicator when page begins mid-Surah */}
        {pageData && groups[0] && !groups[0].startsHere && groups[0].verses[0] && (
          <div
            data-mushaf-page-start={currentPage}
            className="mb-3 flex items-center justify-center gap-2 text-[10px] font-medium tracking-[0.12em] uppercase tabular-nums text-[var(--text-subtle)] select-none"
          >
            <span className="h-px w-8 bg-[var(--border)]" />
            <span>
              Neue Seite · {currentPage} · ab {groups[0].verses[0].verseKey}
            </span>
            <span className="h-px w-8 bg-[var(--border)]" />
          </div>
        )}

        {/* Error state */}
        {error && !pageData && (
          <div className="my-20 text-center">
            <p className="mb-3 text-sm text-[var(--text-muted)]">{error}</p>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs font-medium text-[var(--accent-fg)]"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading shimmer */}
        {loading && !pageData && (
          <div className="my-auto space-y-5 py-8" aria-busy="true">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="mx-auto h-7 rounded bg-[var(--surface)] animate-subtle-pulse"
                style={{ width: `${84 + (i % 3) * 5}%` }}
              />
            ))}
          </div>
        )}

        {/* Single-Page Authentic Mushaf Content */}
        {pageData && (
          <div className="my-auto space-y-7 py-2">
            {groups.map((group) => {
              const ch = getChapterMeta(group.chapterId);
              return (
                <div key={`${currentPage}-${group.chapterId}`}>
                  {group.startsHere && (
                    <div className="mb-5 text-center">
                      <div className="mx-auto mb-2 inline-flex items-center gap-3 border-y border-[var(--border-strong)] px-6 py-2">
                        <span className="text-[11px] font-medium tracking-[0.12em] uppercase text-[var(--text-subtle)]">
                          {ch.id} · {ch.nameSimple}
                        </span>
                        <span
                          className="quran-arabic-compact text-2xl text-[var(--text)]"
                          lang="ar"
                        >
                          {ch.nameArabic}
                        </span>
                      </div>
                      {ch.bismillahPre && (
                        <div
                          className="quran-arabic mt-2 text-center text-[var(--text)]"
                          style={{
                            fontSize: `${Math.max(22, Math.min(32, fontSize * 0.84))}px`,
                          }}
                          lang="ar"
                        >
                          بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
                        </div>
                      )}
                    </div>
                  )}

                  <article
                    dir="rtl"
                    lang="ar"
                    className="quran-arabic text-justify [text-align-last:center] text-[var(--text)]"
                    style={{ fontSize: `${fontSize}px` }}
                  >
                    {group.verses.map((verse) => {
                      const isReciting =
                        playingSurah === verse.chapterId &&
                        playingAyah === verse.verseNumber;
                      const isSelected =
                        popoverAyah === verse.verseNumber &&
                        currentSurah === verse.chapterId;
                      const isBookmarked = bookmarkedSet.has(verse.verseKey);
                      const tokens = tokenizeUthmaniVerse(verse.textUthmani);

                      return (
                        <span
                          key={verse.verseKey}
                          data-ayah={verse.verseNumber}
                          data-verse-key={verse.verseKey}
                          className="rounded-md transition-colors duration-150"
                          style={{
                            backgroundColor: isReciting
                              ? "var(--playing-bg)"
                              : isSelected
                                ? "var(--highlight-bg)"
                                : undefined,
                          }}
                        >
                          {tokens.map((tok, tokenIdx) => (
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
                                  e.stopPropagation();
                                  if (longPressFiredRef.current) {
                                    longPressFiredRef.current = false;
                                    return;
                                  }
                                  syncPageFromReader(
                                    currentPage,
                                    verse.chapterId,
                                    verse.verseNumber
                                  );
                                  const wordRect = e.currentTarget.getBoundingClientRect();
                                  onSelectAyah(verse, wordRect, {
                                    tokenIndex: tokenIdx,
                                    wordRect,
                                  });
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    syncPageFromReader(
                                      currentPage,
                                      verse.chapterId,
                                      verse.verseNumber
                                    );
                                    const wordRect = e.currentTarget.getBoundingClientRect();
                                    onSelectAyah(verse, wordRect, {
                                      tokenIndex: tokenIdx,
                                      wordRect,
                                    });
                                  }
                                }}
                                className="cursor-pointer rounded-md px-0.5 transition-colors duration-100 hover:bg-[var(--highlight-bg)] focus-visible:outline-1 focus-visible:outline-[var(--accent)]"
                              >
                                {tok.text}
                              </span>{" "}
                            </span>
                          ))}
                          <span
                            role="button"
                            tabIndex={0}
                            onClick={(e) => {
                              e.stopPropagation();
                              syncPageFromReader(
                                currentPage,
                                verse.chapterId,
                                verse.verseNumber
                              );
                              onSelectAyah(verse, e.currentTarget.getBoundingClientRect());
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onSelectAyah(verse, e.currentTarget.getBoundingClientRect());
                              }
                            }}
                            className="ayah-marker cursor-pointer hover:border-[var(--accent)] hover:text-[var(--text)]"
                            style={
                              isBookmarked || isReciting
                                ? {
                                    borderColor: "var(--accent)",
                                    color: "var(--text)",
                                  }
                                : undefined
                            }
                            title={`Ayah ${verse.verseKey} Aktionen`}
                          >
                            {toArabicIndic(verse.verseNumber)}
                          </span>{" "}
                        </span>
                      );
                    })}
                  </article>
                </div>
              );
            })}
          </div>
        )}

        {/* RTL Mushaf Page-Turn Footer (Next Page on Left, Prev Page on Right) */}
        <footer className="mt-8 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
          <button
            id="mushaf-next-page-btn"
            type="button"
            disabled={currentPage >= 604}
            onClick={() => navigateToPage(currentPage + 1)}
            className="group flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] disabled:opacity-25"
            title="Next Mushaf Page (ArrowLeft or swipe right)"
          >
            <ChevronLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            <span>Page {Math.min(604, currentPage + 1)}</span>
          </button>

          <button
            id="mushaf-page-indicator-btn"
            type="button"
            onClick={() => setQuickJumpOpen(true)}
            className="rounded-full px-3 py-1 text-xs font-medium tabular-nums text-[var(--text-subtle)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
          >
            {currentPage} / 604
          </button>

          <button
            id="mushaf-prev-page-btn"
            type="button"
            disabled={currentPage <= 1}
            onClick={() => navigateToPage(currentPage - 1)}
            className="group flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] disabled:opacity-25"
            title="Previous Mushaf Page (ArrowRight or swipe left)"
          >
            <span>Page {Math.max(1, currentPage - 1)}</span>
            <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </button>
        </footer>

        <p className="mt-3 text-center text-[10px] text-[var(--text-subtle)]">
          Hover/Tippen für Wort-Wurzel &amp; Menü · Wischen zum Blättern · Qira&apos;ah v1.1.0
        </p>
      </section>
    </main>
  );
}
