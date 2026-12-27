"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AudioDock } from "@/components/AudioDock";
import { AyahPopover } from "@/components/AyahPopover";
import { HifzTrackerDrawer } from "@/components/HifzTrackerDrawer";
import { MushafPageReader } from "@/components/MushafPageReader";
import { QuickJumpModal } from "@/components/QuickJumpModal";
import { QuranReader, type ClickedWordContext } from "@/components/QuranReader";
import { TafsirDrawer } from "@/components/TafsirDrawer";
import { TopBar } from "@/components/TopBar";
import { WaveFastScroller } from "@/components/WaveFastScroller";
import {
  WordHoverPopover,
  type WordHoverTarget,
} from "@/components/WordHoverPopover";
import { loadRootsIndex, loadSurahMorphology } from "@/lib/arabicAnalyzer";
import { getCachedSurahSync, loadSurah, prefetchSurah } from "@/lib/quranService";
import { useQuranStore } from "@/store/useQuranStore";
import type { SurahData, VerseData } from "@/types/quran";

const HOVER_OPEN_DELAY_MS = 110;
const HOVER_CLOSE_DELAY_MS = 180;

export function QuranAppShell() {
  const currentSurah = useQuranStore((s) => s.currentSurah);
  const activeAyah = useQuranStore((s) => s.activeAyah);
  const currentPage = useQuranStore((s) => s.currentPage);
  const mode = useQuranStore((s) => s.mode);
  const showTranslation = useQuranStore((s) => s.showTranslation);
  const theme = useQuranStore((s) => s.theme);
  const fontSize = useQuranStore((s) => s.fontSize);
  const translationId = useQuranStore((s) => s.translationId);
  const reciterId = useQuranStore((s) => s.reciterId);

  const setMode = useQuranStore((s) => s.setMode);
  const toggleTranslation = useQuranStore((s) => s.toggleTranslation);
  const togglePlayPause = useQuranStore((s) => s.togglePlayPause);
  const cycleLoopMode = useQuranStore((s) => s.cycleLoopMode);
  const playAyah = useQuranStore((s) => s.playAyah);
  const setQuickJumpOpen = useQuranStore((s) => s.setQuickJumpOpen);
  const setHifzDrawerOpen = useQuranStore((s) => s.setHifzDrawerOpen);
  const setPopoverAyah = useQuranStore((s) => s.setPopoverAyah);
  const closeAllOverlays = useQuranStore((s) => s.closeAllOverlays);

  const [reloadNonce, setReloadNonce] = useState(0);
  const reqKey = `${currentSurah}:${translationId}:${reciterId}:${reloadNonce}`;
  const [fetchState, setFetchState] = useState<{
    key: string;
    data: SurahData | null;
    error: string | null;
  }>({ key: "", data: null, error: null });

  const syncHit = getCachedSurahSync(currentSurah, translationId, reciterId);
  const surahData =
    syncHit ?? (fetchState.key === reqKey ? fetchState.data : null);
  const error =
    syncHit ? null : fetchState.key === reqKey ? fetchState.error : null;
  const loading = !surahData && !error;

  // Selected ayah popover state scoped to current surah, page & mode (remembers clicked word token)
  const [popoverTarget, setPopoverTarget] = useState<{
    verse: VerseData;
    rect: DOMRect;
    surahId: number;
    pageNumber: number;
    mode: string;
    wordContext?: ClickedWordContext;
  } | null>(null);
  const popoverTargetRef = useRef(popoverTarget);
  useEffect(() => {
    popoverTargetRef.current = popoverTarget;
  }, [popoverTarget]);

  // Compact floating word hover / pinned popover state
  const [wordHover, setWordHover] = useState<{
    target: WordHoverTarget;
    pageNumber: number;
  } | null>(null);
  const wordHoverRef = useRef<WordHoverTarget | null>(null);
  useEffect(() => {
    wordHoverRef.current = wordHover?.target ?? null;
  }, [wordHover]);

  const hoverOpenTimerRef = useRef<number | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);

  const clearHoverTimers = useCallback(() => {
    if (hoverOpenTimerRef.current !== null) {
      window.clearTimeout(hoverOpenTimerRef.current);
      hoverOpenTimerRef.current = null;
    }
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearHoverTimers();
    };
  }, [clearHoverTimers]);

  const visiblePopoverTarget =
    popoverTarget &&
    popoverTarget.mode === mode &&
    (mode === "read"
      ? popoverTarget.pageNumber === currentPage
      : popoverTarget.surahId === currentSurah)
      ? popoverTarget
      : null;

  const visibleWordHover =
    wordHover &&
    wordHover.target.mode === mode &&
    (mode === "read"
      ? wordHover.pageNumber === currentPage
      : wordHover.target.surahId === currentSurah)
      ? wordHover.target
      : null;

  // Scroll position anchor for clean mode / font / translation switches
  const anchorRef = useRef<{
    ayah: number;
    top: number;
    wasAtTop: boolean;
    prevMode: string;
  } | null>(null);

  const captureScrollAnchor = useCallback(() => {
    const st = useQuranStore.getState();
    const ayah = st.activeAyah;
    const wasAtTop = (st.mode !== "read" && window.scrollY < 72) || ayah <= 1;
    const el = document.querySelector<HTMLElement>(`[data-ayah="${ayah}"]`);
    anchorRef.current = {
      ayah,
      top: el ? el.getBoundingClientRect().top : 96,
      wasAtTop,
      prevMode: st.mode,
    };
  }, []);

  // Synchronously align viewport after tab/layout changes while keeping TopBar visible
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    anchorRef.current = null;

    window.dispatchEvent(new Event("qiraah:keep-topbar"));

    // When switching tabs at the top of a Surah (or into single-page Mushaf Read mode),
    // always start cleanly at top=0 so headers and tabs are fully visible (never scrolled down).
    if (mode === "read" || anchor.wasAtTop) {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      return;
    }

    const el = document.querySelector<HTMLElement>(`[data-ayah="${anchor.ayah}"]`);
    if (!el) return;
    const nextTop = el.getBoundingClientRect().top;
    // Keep anchored ayah comfortably below the visible TopBar (never clipped under it)
    const desiredTop =
      anchor.prevMode === "read"
        ? 96
        : Math.max(96, Math.min(window.innerHeight - 160, anchor.top));
    const targetScrollY = Math.max(0, window.scrollY + (nextTop - desiredTop));
    window.scrollTo({ top: targetScrollY, behavior: "instant" as ScrollBehavior });
  }, [mode, showTranslation, fontSize]);

  // Apply theme attribute immediately on <html> and notify native Android status bar if present
  const arabicFont = useQuranStore((s) => s.arabicFont);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    const bridge = (
      window as unknown as {
        QiraahAndroid?: { setTheme?: (t: string) => void };
      }
    ).QiraahAndroid;
    bridge?.setTheme?.(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("data-arabic-font", arabicFont);
  }, [arabicFont]);

  // Register PWA Service Worker only on the web (skip inside Capacitor APK so updates never hit stale SW cache)
  useEffect(() => {
    const cap = (
      window as unknown as {
        Capacitor?: { isNativePlatform?: () => boolean };
      }
    ).Capacitor;
    if (cap?.isNativePlatform?.()) return;

    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  // Background prefetch morphology + roots index for the current Surah (0ms instant hover)
  useEffect(() => {
    void loadRootsIndex();
    void loadSurahMorphology(currentSurah);
  }, [currentSurah]);

  // Expose Android hardware/gesture Back-button hook so Back dismisses overlays before closing the app
  useEffect(() => {
    const win = window as unknown as {
      __qiraahHandleBack?: () => boolean;
    };
    win.__qiraahHandleBack = () => {
      const st = useQuranStore.getState();
      if (
        wordHoverRef.current !== null ||
        popoverTargetRef.current !== null ||
        st.quickJumpOpen ||
        st.tafsirVerseKey ||
        st.hifzDrawerOpen ||
        st.popoverAyah !== null
      ) {
        clearHoverTimers();
        setWordHover(null);
        setPopoverTarget(null);
        st.closeAllOverlays();
        return true;
      }
      return false;
    };
    return () => {
      delete win.__qiraahHandleBack;
    };
  }, [clearHoverTimers]);

  // Load current Surah (L1 memory -> L2 IndexedDB -> static bundle -> API -> fallback)
  useEffect(() => {
    let cancelled = false;

    loadSurah(currentSurah, translationId, reciterId)
      .then((data) => {
        if (!cancelled) {
          setFetchState({ key: reqKey, data, error: null });
          // Quietly warm adjacent surahs for instant next/prev
          if (currentSurah < 114) prefetchSurah(currentSurah + 1, translationId, reciterId);
          if (currentSurah > 1) prefetchSurah(currentSurah - 1, translationId, reciterId);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setFetchState({
            key: reqKey,
            data: null,
            error: err instanceof Error ? err.message : "Failed to load Surah",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentSurah, translationId, reciterId, reloadNonce, reqKey]);

  // Global Desktop Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      // Cmd+K / Ctrl+K opens Quick-Jump anywhere
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickJumpOpen(!useQuranStore.getState().quickJumpOpen);
        return;
      }

      if (e.key === "Escape") {
        clearHoverTimers();
        setWordHover(null);
        setPopoverTarget(null);
        closeAllOverlays();
        return;
      }

      if (inEditable) return;

      if (e.key === "/") {
        e.preventDefault();
        setQuickJumpOpen(true);
        return;
      }

      if (e.key === " ") {
        e.preventDefault();
        togglePlayPause();
        return;
      }

      if (e.key === "1") {
        e.preventDefault();
        captureScrollAnchor();
        setMode("read");
        return;
      }

      if (e.key === "2") {
        e.preventDefault();
        captureScrollAnchor();
        setMode("study");
        return;
      }

      if (e.key === "3") {
        e.preventDefault();
        captureScrollAnchor();
        setMode("hifz");
        return;
      }

      if (e.key.toLowerCase() === "h") {
        e.preventDefault();
        setHifzDrawerOpen(!useQuranStore.getState().hifzDrawerOpen);
        return;
      }

      if (e.key.toLowerCase() === "t") {
        e.preventDefault();
        captureScrollAnchor();
        toggleTranslation();
        return;
      }

      if (e.key.toLowerCase() === "l") {
        e.preventDefault();
        const st = useQuranStore.getState();
        if (!st.audioActive) {
          playAyah(st.currentSurah, st.activeAyah, { loop: "inf" });
        } else {
          cycleLoopMode();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    captureScrollAnchor,
    clearHoverTimers,
    closeAllOverlays,
    cycleLoopMode,
    playAyah,
    setHifzDrawerOpen,
    setMode,
    setQuickJumpOpen,
    togglePlayPause,
    toggleTranslation,
  ]);

  const handleSelectAyah = useCallback(
    (verse: VerseData, rect: DOMRect, wordContext?: ClickedWordContext) => {
      const targetSurah = verse.chapterId ?? currentSurah;
      clearHoverTimers();
      setWordHover(null);
      setPopoverAyah(verse.verseNumber);
      setPopoverTarget({
        verse,
        rect,
        surahId: targetSurah,
        pageNumber: currentPage,
        mode,
        wordContext,
      });
    },
    [clearHoverTimers, setPopoverAyah, currentSurah, currentPage, mode]
  );

  const handleHoverWordStart = useCallback(
    (target: Omit<WordHoverTarget, "pinned">) => {
      clearHoverTimers();
      // Never hijack an open AyahPopover or an explicitly pinned WordHoverPopover
      if (popoverTargetRef.current || wordHoverRef.current?.pinned) return;

      hoverOpenTimerRef.current = window.setTimeout(() => {
        hoverOpenTimerRef.current = null;
        if (popoverTargetRef.current || wordHoverRef.current?.pinned) return;
        setWordHover({
          target: { ...target, pinned: false },
          pageNumber: useQuranStore.getState().currentPage,
        });
      }, HOVER_OPEN_DELAY_MS);
    },
    [clearHoverTimers]
  );

  const handleHoverWordEnd = useCallback(() => {
    if (hoverOpenTimerRef.current !== null) {
      window.clearTimeout(hoverOpenTimerRef.current);
      hoverOpenTimerRef.current = null;
    }
    if (wordHoverRef.current?.pinned) return;

    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
    }
    hoverCloseTimerRef.current = window.setTimeout(() => {
      hoverCloseTimerRef.current = null;
      if (!wordHoverRef.current?.pinned) {
        setWordHover(null);
      }
    }, HOVER_CLOSE_DELAY_MS);
  }, []);

  const handlePopoverMouseEnter = useCallback(() => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);

  const handlePopoverMouseLeave = useCallback(() => {
    if (wordHoverRef.current?.pinned) return;
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
    }
    hoverCloseTimerRef.current = window.setTimeout(() => {
      hoverCloseTimerRef.current = null;
      if (!wordHoverRef.current?.pinned) {
        setWordHover(null);
      }
    }, HOVER_CLOSE_DELAY_MS);
  }, []);

  const handlePinWord = useCallback(
    (target: Omit<WordHoverTarget, "pinned">) => {
      clearHoverTimers();
      setPopoverTarget(null);
      setPopoverAyah(null);
      setWordHover({
        target: { ...target, pinned: true },
        pageNumber: useQuranStore.getState().currentPage,
      });
    },
    [clearHoverTimers, setPopoverAyah]
  );

  const handleCloseWordHover = useCallback(() => {
    clearHoverTimers();
    setWordHover(null);
  }, [clearHoverTimers]);

  const handleClosePopover = useCallback(() => {
    setPopoverTarget(null);
    setPopoverAyah(null);
  }, [setPopoverAyah]);

  const handleInspectWordsFromPopover = useCallback(
    (verse: VerseData, surahId: number) => {
      const savedContext = popoverTargetRef.current?.wordContext;
      const fallbackRect = popoverTargetRef.current?.rect;
      let tokenIndex = savedContext?.tokenIndex ?? 0;
      let anchorRect = savedContext?.wordRect ?? fallbackRect;

      if (!savedContext) {
        const firstWordEl = document.querySelector<HTMLElement>(
          `[data-word-token="${verse.verseKey}:1"]`
        );
        if (firstWordEl) {
          const r = firstWordEl.getBoundingClientRect();
          if (r.top >= 48 && r.bottom <= window.innerHeight - 24) {
            anchorRect = r;
          }
        }
        tokenIndex = 0;
      }

      if (!anchorRect) {
        anchorRect = new DOMRect(window.innerWidth / 2 - 20, 140, 40, 28);
      }

      handlePinWord({
        surahId,
        ayahNumber: verse.verseNumber,
        verseKey: verse.verseKey,
        verse,
        tokenIndex,
        anchorRect,
        mode,
      });
    },
    [handlePinWord, mode]
  );

  return (
    <div
      className="min-h-dvh w-full"
      data-current-surah={currentSurah}
      data-active-ayah={activeAyah}
    >
      <TopBar onBeforeLayoutChange={captureScrollAnchor} />

      {mode === "read" ? (
        <MushafPageReader
          onSelectAyah={handleSelectAyah}
          onHoverWordStart={handleHoverWordStart}
          onHoverWordEnd={handleHoverWordEnd}
          onPinWord={handlePinWord}
        />
      ) : (
        <QuranReader
          surahData={surahData}
          loading={loading}
          error={error}
          onRetry={() => setReloadNonce((n) => n + 1)}
          onSelectAyah={handleSelectAyah}
          onHoverWordStart={handleHoverWordStart}
          onHoverWordEnd={handleHoverWordEnd}
          onPinWord={handlePinWord}
        />
      )}

      <WaveFastScroller />

      <AyahPopover
        verse={visiblePopoverTarget?.verse ?? null}
        anchorRect={visiblePopoverTarget?.rect ?? null}
        onClose={handleClosePopover}
        onInspectWords={handleInspectWordsFromPopover}
      />

      <WordHoverPopover
        target={visibleWordHover}
        onChangeTarget={(next) =>
          setWordHover(next ? { target: next, pageNumber: currentPage } : null)
        }
        onClose={handleCloseWordHover}
        onPopoverMouseEnter={handlePopoverMouseEnter}
        onPopoverMouseLeave={handlePopoverMouseLeave}
      />

      <TafsirDrawer surahData={surahData} />

      <HifzTrackerDrawer />

      <QuickJumpModal />

      <AudioDock surahData={surahData} />
    </div>
  );
}
