"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AudioDock } from "@/components/AudioDock";
import { AyahPopover } from "@/components/AyahPopover";
import { HifzTrackerDrawer } from "@/components/HifzTrackerDrawer";
import { MushafPageReader } from "@/components/MushafPageReader";
import { QuickJumpModal } from "@/components/QuickJumpModal";
import { QuranReader } from "@/components/QuranReader";
import { TafsirDrawer } from "@/components/TafsirDrawer";
import { TopBar } from "@/components/TopBar";
import { WaveFastScroller } from "@/components/WaveFastScroller";
import {
  WordInspectorDrawer,
  type SelectedWordTarget,
} from "@/components/WordInspectorDrawer";
import { getCachedSurahSync, loadSurah, prefetchSurah } from "@/lib/quranService";
import { useQuranStore } from "@/store/useQuranStore";
import type { SurahData, VerseData } from "@/types/quran";

export function QuranAppShell() {
  const currentSurah = useQuranStore((s) => s.currentSurah);
  const activeAyah = useQuranStore((s) => s.activeAyah);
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

  // Selected ayah popover state scoped to current surah & mode
  const [popoverTarget, setPopoverTarget] = useState<{
    verse: VerseData;
    rect: DOMRect;
    surahId: number;
    mode: string;
  } | null>(null);

  // Selected word / Arabic sign inspector drawer state
  const [selectedWord, setSelectedWord] = useState<SelectedWordTarget | null>(null);
  const selectedWordRef = useRef<SelectedWordTarget | null>(null);
  useEffect(() => {
    selectedWordRef.current = selectedWord;
  }, [selectedWord]);

  const visiblePopoverTarget =
    popoverTarget &&
    popoverTarget.surahId === currentSurah &&
    popoverTarget.mode === mode
      ? popoverTarget
      : null;

  // Scroll position anchor for zero-jump mode / font / translation switches
  const anchorRef = useRef<{ ayah: number; top: number } | null>(null);

  const captureScrollAnchor = useCallback(() => {
    const ayah = useQuranStore.getState().activeAyah;
    const el = document.querySelector<HTMLElement>(`[data-ayah="${ayah}"]`);
    if (el) {
      anchorRef.current = { ayah, top: el.getBoundingClientRect().top };
    } else {
      anchorRef.current = null;
    }
  }, []);

  // Synchronously restore exact active ayah viewport offset after layout changes
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    anchorRef.current = null;

    const el = document.querySelector<HTMLElement>(`[data-ayah="${anchor.ayah}"]`);
    if (!el) return;
    const nextTop = el.getBoundingClientRect().top;
    const delta = nextTop - anchor.top;
    if (Math.abs(delta) > 1) {
      window.scrollBy({ top: delta, behavior: "instant" as ScrollBehavior });
    }
  }, [mode, showTranslation, fontSize]);

  // Apply theme attribute immediately on <html> and notify native Android status bar if present
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    const bridge = (
      window as unknown as {
        QiraahAndroid?: { setTheme?: (t: string) => void };
      }
    ).QiraahAndroid;
    bridge?.setTheme?.(theme);
  }, [theme]);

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

  // Expose Android hardware/gesture Back-button hook so Back dismisses overlays before closing the app
  useEffect(() => {
    const win = window as unknown as {
      __qiraahHandleBack?: () => boolean;
    };
    win.__qiraahHandleBack = () => {
      const st = useQuranStore.getState();
      if (
        selectedWordRef.current !== null ||
        st.quickJumpOpen ||
        st.tafsirVerseKey ||
        st.hifzDrawerOpen ||
        st.popoverAyah !== null
      ) {
        setSelectedWord(null);
        setPopoverTarget(null);
        st.closeAllOverlays();
        return true;
      }
      return false;
    };
    return () => {
      delete win.__qiraahHandleBack;
    };
  }, []);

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
        setSelectedWord(null);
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
    (verse: VerseData, rect: DOMRect) => {
      const targetSurah = verse.chapterId ?? currentSurah;
      setSelectedWord(null);
      setPopoverAyah(verse.verseNumber);
      setPopoverTarget({ verse, rect, surahId: targetSurah, mode });
    },
    [setPopoverAyah, currentSurah, mode]
  );

  const handleSelectWord = useCallback(
    (target: SelectedWordTarget) => {
      setPopoverTarget(null);
      setPopoverAyah(null);
      setSelectedWord(target);
    },
    [setPopoverAyah]
  );

  const handleClosePopover = useCallback(() => {
    setPopoverTarget(null);
    setPopoverAyah(null);
  }, [setPopoverAyah]);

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
          onSelectWord={handleSelectWord}
        />
      ) : (
        <QuranReader
          surahData={surahData}
          loading={loading}
          error={error}
          onRetry={() => setReloadNonce((n) => n + 1)}
          onSelectAyah={handleSelectAyah}
          onSelectWord={handleSelectWord}
        />
      )}

      <WaveFastScroller />

      <AyahPopover
        verse={visiblePopoverTarget?.verse ?? null}
        anchorRect={visiblePopoverTarget?.rect ?? null}
        onClose={handleClosePopover}
        onInspectWords={(verse, surahId) =>
          handleSelectWord({
            surahId,
            ayahNumber: verse.verseNumber,
            verseKey: verse.verseKey,
            verse,
            tokenIndex: 0,
          })
        }
      />

      <TafsirDrawer surahData={surahData} />

      <WordInspectorDrawer
        selection={selectedWord}
        onChangeSelection={setSelectedWord}
      />

      <HifzTrackerDrawer />

      <QuickJumpModal />

      <AudioDock surahData={surahData} />
    </div>
  );
}
