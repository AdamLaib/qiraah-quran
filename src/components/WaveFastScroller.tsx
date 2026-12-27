"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CHAPTERS, getChapterMeta, JUZS } from "@/data/quranMetadata";
import { triggerHapticTick } from "@/lib/haptics";
import { prefetchMushafPage, prefetchSurah } from "@/lib/quranService";
import { useQuranStore } from "@/store/useQuranStore";
import { toArabicIndic } from "@/components/QuranReader";

type RailMode = "surah" | "juz" | "page" | "ayah";

const WINDOW_RADIUS = 5;

function getChapterForPage(pageNum: number) {
  return (
    CHAPTERS.find((c) => pageNum >= c.pages[0] && pageNum <= c.pages[1]) ??
    CHAPTERS[0]
  );
}

function getWaveStyle(distance: number): {
  scale: number;
  translateX: number;
  opacity: number;
} {
  if (distance === 0) return { scale: 1.12, translateX: -16, opacity: 1 };
  if (distance === 1) return { scale: 1.05, translateX: -9, opacity: 0.78 };
  if (distance === 2) return { scale: 1.01, translateX: -5, opacity: 0.56 };
  if (distance === 3) return { scale: 0.96, translateX: -2, opacity: 0.36 };
  if (distance === 4) return { scale: 0.92, translateX: 0, opacity: 0.22 };
  return { scale: 0.88, translateX: 0, opacity: 0.13 };
}

export function WaveFastScroller() {
  const currentSurah = useQuranStore((s) => s.currentSurah);
  const activeAyah = useQuranStore((s) => s.activeAyah);
  const currentPage = useQuranStore((s) => s.currentPage);
  const mode = useQuranStore((s) => s.mode);
  const translationId = useQuranStore((s) => s.translationId);
  const reciterId = useQuranStore((s) => s.reciterId);
  const navigateTo = useQuranStore((s) => s.navigateTo);
  const navigateToPage = useQuranStore((s) => s.navigateToPage);

  const chapter = getChapterMeta(currentSurah);
  const [railMode, setRailMode] = useState<RailMode>("surah");
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [scrubIdx, setScrubIdx] = useState<number>(currentSurah - 1);
  const [pointerYRatio, setPointerYRatio] = useState<number>(0.5);

  const trackRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);
  const lastIndexRef = useRef<number>(currentSurah - 1);
  const draggingRef = useRef<boolean>(false);
  const pendingPointerYRef = useRef<number>(0);

  const effectiveRailMode: RailMode =
    railMode === "ayah" && mode === "read" ? "page" : railMode;

  const totalItems =
    effectiveRailMode === "surah"
      ? CHAPTERS.length
      : effectiveRailMode === "juz"
        ? JUZS.length
        : effectiveRailMode === "page"
          ? 604
          : chapter.versesCount;

  const restingIdx =
    effectiveRailMode === "surah"
      ? currentSurah - 1
      : effectiveRailMode === "juz"
        ? Math.max(0, Math.min(29, chapter.juzStart - 1))
        : effectiveRailMode === "page"
          ? Math.max(0, Math.min(603, currentPage - 1))
          : Math.max(0, Math.min(chapter.versesCount - 1, activeAyah - 1));

  const overlayVisible = isScrubbing || isHovering;
  const activeIdx = overlayVisible
    ? Math.max(0, Math.min(totalItems - 1, scrubIdx))
    : restingIdx;

  // Keep ref in sync with resting index when idle
  useEffect(() => {
    if (!overlayVisible) {
      lastIndexRef.current = restingIdx;
    }
  }, [overlayVisible, restingIdx]);

  const computeFromClientY = useCallback(
    (clientY: number, triggerHaptic: boolean) => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      if (rect.height <= 0) return;

      const ratio = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      const idx = Math.round(ratio * (totalItems - 1));

      setPointerYRatio(ratio);
      if (idx !== lastIndexRef.current) {
        lastIndexRef.current = idx;
        setScrubIdx(idx);
        if (triggerHaptic) {
          triggerHapticTick(5);
        }
        if (effectiveRailMode === "surah") {
          prefetchSurah(idx + 1, translationId, reciterId);
        } else if (effectiveRailMode === "juz") {
          const juz = JUZS[idx];
          if (juz) {
            prefetchSurah(juz.startSurah, translationId, reciterId);
            const startCh = getChapterMeta(juz.startSurah);
            prefetchMushafPage(startCh.pages[0], reciterId);
          }
        } else if (effectiveRailMode === "page") {
          prefetchMushafPage(idx + 1, reciterId);
        }
      }
    },
    [totalItems, effectiveRailMode, translationId, reciterId]
  );

  const scheduleCompute = useCallback(
    (clientY: number, triggerHaptic: boolean) => {
      pendingPointerYRef.current = clientY;
      if (rafRef.current) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = 0;
        computeFromClientY(pendingPointerYRef.current, triggerHaptic);
      });
    },
    [computeFromClientY]
  );

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const commitNavigation = useCallback(
    (idx: number) => {
      if (effectiveRailMode === "surah") {
        const targetSurah = Math.max(1, Math.min(114, idx + 1));
        navigateTo(targetSurah, 1);
      } else if (effectiveRailMode === "juz") {
        const juz = JUZS[Math.max(0, Math.min(29, idx))];
        if (juz) {
          const startCh = getChapterMeta(juz.startSurah);
          if (mode === "read") {
            const [sp, ep] = startCh.pages;
            const estPage = Math.min(
              ep,
              Math.max(
                sp,
                sp +
                  Math.floor(
                    ((juz.startAyah - 1) / Math.max(1, startCh.versesCount)) *
                      (ep - sp + 1)
                  )
              )
            );
            navigateToPage(estPage);
          } else {
            navigateTo(juz.startSurah, juz.startAyah);
          }
        }
      } else if (effectiveRailMode === "page") {
        const targetPage = Math.max(1, Math.min(604, idx + 1));
        navigateToPage(targetPage);
      } else {
        const targetAyah = Math.max(1, Math.min(chapter.versesCount, idx + 1));
        navigateTo(currentSurah, targetAyah);
      }
    },
    [effectiveRailMode, navigateTo, navigateToPage, chapter.versesCount, currentSurah, mode]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    setIsScrubbing(true);
    computeFromClientY(e.clientY, true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingRef.current) {
      scheduleCompute(e.clientY, true);
    } else if (e.pointerType === "mouse") {
      setIsHovering(true);
      scheduleCompute(e.clientY, false);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const finalIdx = lastIndexRef.current;
    setIsScrubbing(false);
    setIsHovering(false);
    commitNavigation(finalIdx);
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsScrubbing(false);
    setIsHovering(false);
  };

  const handlePointerLeave = () => {
    if (!draggingRef.current) {
      setIsHovering(false);
    }
  };

  const visibleIndices = useMemo(() => {
    const start = Math.max(0, activeIdx - WINDOW_RADIUS);
    const end = Math.min(totalItems - 1, activeIdx + WINDOW_RADIUS);
    const list: number[] = [];
    for (let i = start; i <= end; i++) {
      list.push(i);
    }
    return list;
  }, [activeIdx, totalItems]);

  const restingRatio =
    totalItems > 1 ? (restingIdx / (totalItems - 1)) * 100 : 0;

  const activeMarkerPercent =
    totalItems > 1 ? (activeIdx / (totalItems - 1)) * 100 : 0;

  const waveTopPercent = Math.max(18, Math.min(82, 14 + pointerYRatio * 72));

  const cycleRailMode = () => {
    triggerHapticTick(5);
    if (mode === "read") {
      setRailMode((prev) =>
        prev === "surah" ? "juz" : prev === "juz" ? "page" : "surah"
      );
    } else {
      setRailMode((prev) =>
        prev === "surah"
          ? "juz"
          : prev === "juz"
            ? "ayah"
            : prev === "ayah"
              ? "page"
              : "surah"
      );
    }
  };

  const railBadge =
    effectiveRailMode === "surah"
      ? "114"
      : effectiveRailMode === "juz"
        ? "J30"
        : effectiveRailMode === "page"
          ? "604"
          : "Ay";

  return (
    <aside
      id="wave-fast-scroller"
      aria-label="Wave Fast-Scroller navigation"
      className="fixed top-16 right-1 bottom-16 z-30 flex flex-col items-end select-none sm:right-2.5"
    >
      {/* Compact Multi-Mode Toggle at top of rail (114 Surahs / 30 Juz / 604 Pages / Ayahs) */}
      <button
        id="rail-mode-toggle"
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          cycleRailMode();
        }}
        title={
          effectiveRailMode === "surah"
            ? "Wave-Rail: Suren (1–114). Tippen zum Wechseln."
            : effectiveRailMode === "juz"
              ? "Wave-Rail: Juz (1–30). Tippen zum Wechseln."
              : effectiveRailMode === "page"
                ? "Wave-Rail: Mushaf-Seiten (1–604). Tippen zum Wechseln."
                : `Wave-Rail: Ayat (1–${chapter.versesCount}). Tippen zum Wechseln.`
        }
        className="mb-2 flex h-6 min-w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-1.5 text-[10px] font-semibold tracking-tight text-[var(--text-muted)] shadow-[var(--shadow-sm)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
      >
        {railBadge}
      </button>

      {/* Slim Touch / Hover Rail */}
      <div
        id="wave-rail-track"
        ref={trackRef}
        role="slider"
        aria-label={
          effectiveRailMode === "surah"
            ? "Scrub Surahs 1 to 114"
            : effectiveRailMode === "page"
              ? "Scrub Mushaf Pages 1 to 604"
              : "Scrub Ayahs"
        }
        aria-valuemin={1}
        aria-valuemax={totalItems}
        aria-valuenow={activeIdx + 1}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerLeave}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            const next = Math.min(totalItems - 1, activeIdx + 1);
            setScrubIdx(next);
            commitNavigation(next);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            const prev = Math.max(0, activeIdx - 1);
            setScrubIdx(prev);
            commitNavigation(prev);
          }
        }}
        className="relative flex w-8 flex-1 cursor-ns-resize items-center justify-end pr-1.5"
        style={{ touchAction: "none" }}
      >
        {/* Subtle vertical hairline track */}
        <div
          className="relative h-full w-[3px] rounded-full transition-opacity duration-200"
          style={{
            backgroundColor: "var(--border-strong)",
            opacity: overlayVisible ? 0.9 : 0.45,
          }}
        >
          {/* Active thumb pill */}
          <div
            className="absolute right-1/2 h-5 w-[5px] translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-75 will-change-transform"
            style={{
              top: `${overlayVisible ? activeMarkerPercent : restingRatio}%`,
              backgroundColor: "var(--accent)",
              transform: `translate3d(50%, -50%, 0) scaleY(${overlayVisible ? 1.35 : 1})`,
            }}
          />
        </div>

        {/* Subtle edge ticks */}
        <span className="pointer-events-none absolute -top-0.5 right-3.5 text-[9px] tabular-nums text-[var(--text-subtle)] opacity-60">
          1
        </span>
        <span className="pointer-events-none absolute -bottom-0.5 right-3.5 text-[9px] tabular-nums text-[var(--text-subtle)] opacity-60">
          {totalItems}
        </span>
      </div>

      {/* Floating Fisheye Wave Overlay beside the rail */}
      <div
        id="wave-overlay"
        aria-hidden={!overlayVisible}
        className="pointer-events-none fixed right-9 z-40 flex flex-col items-end transition-opacity duration-150 sm:right-12"
        style={{
          top: `${waveTopPercent}%`,
          transform: "translate3d(0, -50%, 0)",
          opacity: overlayVisible ? 1 : 0,
        }}
      >
        <div className="flex flex-col items-end gap-1">
          {visibleIndices.map((idx) => {
            const distance = Math.abs(idx - activeIdx);
            const { scale, translateX, opacity } = getWaveStyle(distance);
            const isActive = distance === 0;

            if (effectiveRailMode === "surah") {
              const c = CHAPTERS[idx];
              if (!c) return null;
              return (
                <div
                  key={c.id}
                  data-wave-active={isActive ? "true" : undefined}
                  className="origin-right whitespace-nowrap rounded-full px-3 py-1 transition-[transform,opacity] duration-75 ease-out will-change-transform"
                  style={{
                    transform: `translate3d(${translateX}px, 0, 0) scale(${scale})`,
                    opacity,
                    backgroundColor: isActive
                      ? "var(--surface-elevated)"
                      : "var(--bg-translucent)",
                    border: isActive
                      ? "1px solid var(--border-strong)"
                      : "1px solid transparent",
                    boxShadow: isActive ? "var(--shadow-md)" : "none",
                    backdropFilter: "blur(10px)",
                    WebkitBackdropFilter: "blur(10px)",
                  }}
                >
                  <span className="inline-flex items-baseline gap-1.5 text-xs sm:text-[13px]">
                    <span
                      className="tabular-nums font-semibold"
                      style={{
                        color: isActive ? "var(--text)" : "var(--text-subtle)",
                      }}
                    >
                      {c.id}
                    </span>
                    <span
                      className={isActive ? "font-semibold" : "font-normal"}
                      style={{
                        color: isActive ? "var(--text)" : "var(--text-muted)",
                      }}
                    >
                      {c.nameSimple}
                    </span>
                    <span className="text-[var(--text-subtle)]">·</span>
                    <span
                      className="quran-arabic-compact text-sm"
                      style={{
                        color: isActive ? "var(--text)" : "var(--text-muted)",
                      }}
                      lang="ar"
                    >
                      {c.nameArabic}
                    </span>
                  </span>
                </div>
              );
            }

            if (effectiveRailMode === "juz") {
              const j = JUZS[idx];
              if (!j) return null;
              const startCh = getChapterMeta(j.startSurah);
              return (
                <div
                  key={j.juzNumber}
                  data-wave-active={isActive ? "true" : undefined}
                  className="origin-right whitespace-nowrap rounded-full px-3 py-1 transition-[transform,opacity] duration-75 ease-out will-change-transform"
                  style={{
                    transform: `translate3d(${translateX}px, 0, 0) scale(${scale})`,
                    opacity,
                    backgroundColor: isActive
                      ? "var(--surface-elevated)"
                      : "var(--bg-translucent)",
                    border: isActive
                      ? "1px solid var(--border-strong)"
                      : "1px solid transparent",
                    boxShadow: isActive ? "var(--shadow-md)" : "none",
                    backdropFilter: "blur(10px)",
                    WebkitBackdropFilter: "blur(10px)",
                  }}
                >
                  <span className="inline-flex items-baseline gap-1.5 text-xs sm:text-[13px]">
                    <span
                      className="tabular-nums font-semibold"
                      style={{
                        color: isActive ? "var(--text)" : "var(--text-subtle)",
                      }}
                    >
                      Juz {j.juzNumber}
                    </span>
                    <span
                      className={isActive ? "font-semibold" : "font-normal"}
                      style={{
                        color: isActive ? "var(--text)" : "var(--text-muted)",
                      }}
                    >
                      {startCh.nameSimple} {j.startSurah}:{j.startAyah}
                    </span>
                    <span className="text-[var(--text-subtle)]">·</span>
                    <span
                      className="quran-arabic-compact text-sm"
                      style={{
                        color: isActive ? "var(--text)" : "var(--text-muted)",
                      }}
                      lang="ar"
                    >
                      {startCh.nameArabic}
                    </span>
                  </span>
                </div>
              );
            }

            if (effectiveRailMode === "page") {
              const pageNum = idx + 1;
              const pageCh = getChapterForPage(pageNum);
              return (
                <div
                  key={pageNum}
                  data-wave-active={isActive ? "true" : undefined}
                  className="origin-right whitespace-nowrap rounded-full px-3 py-1 transition-[transform,opacity] duration-75 ease-out will-change-transform"
                  style={{
                    transform: `translate3d(${translateX}px, 0, 0) scale(${scale})`,
                    opacity,
                    backgroundColor: isActive
                      ? "var(--surface-elevated)"
                      : "var(--bg-translucent)",
                    border: isActive
                      ? "1px solid var(--border-strong)"
                      : "1px solid transparent",
                    boxShadow: isActive ? "var(--shadow-md)" : "none",
                    backdropFilter: "blur(10px)",
                    WebkitBackdropFilter: "blur(10px)",
                  }}
                >
                  <span className="inline-flex items-baseline gap-1.5 text-xs sm:text-[13px]">
                    <span
                      className="tabular-nums font-semibold"
                      style={{
                        color: isActive ? "var(--text)" : "var(--text-subtle)",
                      }}
                    >
                      p.{pageNum}
                    </span>
                    <span
                      className={isActive ? "font-semibold" : "font-normal"}
                      style={{
                        color: isActive ? "var(--text)" : "var(--text-muted)",
                      }}
                    >
                      {pageCh.nameSimple}
                    </span>
                    <span className="text-[var(--text-subtle)]">·</span>
                    <span
                      className="quran-arabic-compact text-sm"
                      style={{
                        color: isActive ? "var(--text)" : "var(--text-muted)",
                      }}
                      lang="ar"
                    >
                      {pageCh.nameArabic}
                    </span>
                  </span>
                </div>
              );
            }

            // Ayah scrubbing mode
            const ayahNum = idx + 1;
            return (
              <div
                key={ayahNum}
                data-wave-active={isActive ? "true" : undefined}
                className="origin-right whitespace-nowrap rounded-full px-3 py-1 transition-[transform,opacity] duration-75 ease-out will-change-transform"
                style={{
                  transform: `translate3d(${translateX}px, 0, 0) scale(${scale})`,
                  opacity,
                  backgroundColor: isActive
                    ? "var(--surface-elevated)"
                    : "var(--bg-translucent)",
                  border: isActive
                    ? "1px solid var(--border-strong)"
                    : "1px solid transparent",
                  boxShadow: isActive ? "var(--shadow-md)" : "none",
                  backdropFilter: "blur(10px)",
                  WebkitBackdropFilter: "blur(10px)",
                }}
              >
                <span className="inline-flex items-baseline gap-1.5 text-xs sm:text-[13px]">
                  <span
                    className={isActive ? "font-semibold" : "font-normal"}
                    style={{
                      color: isActive ? "var(--text)" : "var(--text-muted)",
                    }}
                  >
                    {chapter.id}:{ayahNum}
                  </span>
                  <span className="text-[var(--text-subtle)]">·</span>
                  <span
                    className="text-[11px]"
                    style={{
                      color: isActive ? "var(--text)" : "var(--text-muted)",
                    }}
                  >
                    Ayah {ayahNum} ({toArabicIndic(ayahNum)})
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
