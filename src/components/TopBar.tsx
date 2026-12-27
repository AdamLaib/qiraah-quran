"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Eye, EyeOff, ListChecks, Moon, Search, Sun } from "lucide-react";
import { getChapterMeta } from "@/data/quranMetadata";
import { triggerHapticTick } from "@/lib/haptics";
import { useQuranStore } from "@/store/useQuranStore";
import type { ReadingMode } from "@/types/quran";

interface TopBarProps {
  onBeforeLayoutChange: () => void;
}

const MODES: { id: ReadingMode; label: string; shortcut: string }[] = [
  { id: "read", label: "Read", shortcut: "1" },
  { id: "study", label: "Study", shortcut: "2" },
  { id: "hifz", label: "Hifz", shortcut: "3" },
];

export function TopBar({ onBeforeLayoutChange }: TopBarProps) {
  const currentSurah = useQuranStore((s) => s.currentSurah);
  const activeAyah = useQuranStore((s) => s.activeAyah);
  const currentPage = useQuranStore((s) => s.currentPage);
  const mode = useQuranStore((s) => s.mode);
  const showTranslation = useQuranStore((s) => s.showTranslation);
  const theme = useQuranStore((s) => s.theme);
  const fontSize = useQuranStore((s) => s.fontSize);

  const setMode = useQuranStore((s) => s.setMode);
  const toggleTranslation = useQuranStore((s) => s.toggleTranslation);
  const cycleTheme = useQuranStore((s) => s.cycleTheme);
  const increaseFontSize = useQuranStore((s) => s.increaseFontSize);
  const decreaseFontSize = useQuranStore((s) => s.decreaseFontSize);
  const setQuickJumpOpen = useQuranStore((s) => s.setQuickJumpOpen);
  const setHifzDrawerOpen = useQuranStore((s) => s.setHifzDrawerOpen);

  const [hidden, setHidden] = useState(false);
  const lastScrollY = useRef(0);
  const ignoreScrollRef = useRef(false);
  const ignoreTimerRef = useRef<number | null>(null);
  const pillScrubRef = useRef<{ active: boolean; startX: number; scrubbed: boolean }>({
    active: false,
    startX: 0,
    scrubbed: false,
  });
  const chapter = getChapterMeta(currentSurah);

  const pinTopBarBriefly = () => {
    ignoreScrollRef.current = true;
    if (ignoreTimerRef.current !== null) {
      window.clearTimeout(ignoreTimerRef.current);
    }
    ignoreTimerRef.current = window.setTimeout(() => {
      ignoreScrollRef.current = false;
      ignoreTimerRef.current = null;
    }, 450);
    lastScrollY.current = typeof window !== "undefined" ? window.scrollY : 0;
    setHidden(false);
  };

  useEffect(() => {
    let ticking = false;
    const onKeepTopBar = () => {
      ignoreScrollRef.current = true;
      if (ignoreTimerRef.current !== null) {
        window.clearTimeout(ignoreTimerRef.current);
      }
      ignoreTimerRef.current = window.setTimeout(() => {
        ignoreScrollRef.current = false;
        ignoreTimerRef.current = null;
      }, 450);
      lastScrollY.current = window.scrollY;
      setHidden(false);
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        if (ignoreScrollRef.current) {
          lastScrollY.current = y;
          setHidden(false);
          ticking = false;
          return;
        }
        const delta = y - lastScrollY.current;
        if (y < 72) {
          setHidden(false);
        } else if (delta > 16) {
          setHidden(true);
        } else if (delta < -6) {
          setHidden(false);
        }
        lastScrollY.current = y;
        ticking = false;
      });
    };

    window.addEventListener("qiraah:keep-topbar", onKeepTopBar);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("qiraah:keep-topbar", onKeepTopBar);
      window.removeEventListener("scroll", onScroll);
      if (ignoreTimerRef.current !== null) {
        window.clearTimeout(ignoreTimerRef.current);
      }
    };
  }, []);

  const handleModeSwitch = (nextMode: ReadingMode) => {
    if (nextMode === mode) {
      pinTopBarBriefly();
      return;
    }
    triggerHapticTick(5);
    pinTopBarBriefly();
    onBeforeLayoutChange();
    setMode(nextMode);
  };

  const pickModeFromPillX = (el: HTMLElement, clientX: number) => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(0.999, (clientX - rect.left) / rect.width));
    const idx = Math.floor(ratio * MODES.length);
    const next = MODES[idx]?.id;
    if (next && next !== useQuranStore.getState().mode) {
      handleModeSwitch(next);
    }
  };

  const handleFontChange = (delta: "inc" | "dec") => {
    pinTopBarBriefly();
    onBeforeLayoutChange();
    if (delta === "inc") increaseFontSize();
    else decreaseFontSize();
  };

  const handleToggleTranslation = () => {
    pinTopBarBriefly();
    onBeforeLayoutChange();
    toggleTranslation();
  };

  const themeLabel =
    theme === "light" ? "Light" : theme === "sepia" ? "Sepia" : "Dark";

  return (
    <header
      id="top-bar"
      className="fixed top-0 inset-x-0 z-30 transition-transform duration-200 ease-out"
      style={{
        transform: hidden ? "translateY(-100%)" : "translateY(0)",
        backgroundColor: "var(--bg-translucent)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        borderBottom: "1px solid var(--border)",
        paddingTop: "env(safe-area-inset-top, 0px)",
      }}
    >
      <div className="mx-auto flex h-13 max-w-4xl items-center justify-between gap-1.5 px-2.5 sm:gap-2 sm:px-6">
        {/* Left: Current Surah / Ayah or Mushaf Page indicator -> opens Quick-Jump */}
        <button
          id="surah-indicator-btn"
          type="button"
          onClick={() => setQuickJumpOpen(true)}
          className="group flex min-w-0 max-w-[108px] items-center gap-1.5 rounded-full px-2 py-1.5 text-left transition-colors hover:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] sm:max-w-none sm:gap-2 sm:px-2.5"
          title="Quick-Jump (Cmd+K or /)"
        >
          <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] px-1 text-[11px] font-medium tabular-nums text-[var(--text-muted)] group-hover:bg-[var(--border)] sm:px-1.5">
            {chapter.id}
          </span>
          <span className="truncate text-xs font-medium tracking-[-0.01em] text-[var(--text)] sm:text-sm">
            {chapter.nameSimple}
          </span>
          <span className="hidden text-xs tabular-nums text-[var(--text-subtle)] sm:inline">
            {mode === "read" ? `p. ${currentPage}` : `${chapter.id}:${activeAyah}`}
          </span>
        </button>

        {/* Center: 3-Way Segmented Mode Pill (supports both 1-tap click & horizontal thumb-scrub!) */}
        <nav
          aria-label="Reading mode"
          onPointerDown={(e) => {
            pillScrubRef.current = { active: true, startX: e.clientX, scrubbed: false };
          }}
          onPointerMove={(e) => {
            if (!pillScrubRef.current.active) return;
            if (!pillScrubRef.current.scrubbed && Math.abs(e.clientX - pillScrubRef.current.startX) > 12) {
              pillScrubRef.current.scrubbed = true;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore capture failures
              }
            }
            if (pillScrubRef.current.scrubbed) {
              pickModeFromPillX(e.currentTarget, e.clientX);
            }
          }}
          onPointerUp={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            pillScrubRef.current.active = false;
            pillScrubRef.current.scrubbed = false;
          }}
          onPointerCancel={() => {
            pillScrubRef.current.active = false;
            pillScrubRef.current.scrubbed = false;
          }}
          className="flex shrink-0 touch-none items-center rounded-full p-0.5 select-none"
          style={{
            backgroundColor: "var(--surface)",
            border: "1px solid var(--border)",
          }}
        >
          {MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                id={`mode-btn-${m.id}`}
                type="button"
                aria-pressed={active}
                onClick={() => handleModeSwitch(m.id)}
                title={`${m.label} mode (Press ${m.shortcut} or swipe)`}
                className="relative rounded-full px-2.5 py-1 text-[11px] font-medium tracking-[-0.01em] transition-all duration-150 sm:px-3.5 sm:text-xs"
                style={{
                  backgroundColor: active ? "var(--accent)" : "transparent",
                  color: active ? "var(--accent-fg)" : "var(--text-muted)",
                }}
              >
                {m.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Minimal controls (Hifz Plan, Translation toggle, Font A-/A+, Theme, Search) */}
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <button
            id="hifz-tracker-trigger-btn"
            type="button"
            onClick={() => setHifzDrawerOpen(true)}
            title="Sabaq · Sabqi · Manzil & Auswendig (H)"
            aria-label="Open Sabaq, Sabqi, Manzil & Memorized Overview"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
          >
            <ListChecks className="h-3.5 w-3.5" />
          </button>

          {mode === "study" && (
            <button
              id="toggle-translation-btn"
              type="button"
              onClick={handleToggleTranslation}
              title="Toggle translation (T)"
              className="hidden h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] md:inline-flex"
            >
              {showTranslation ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </button>
          )}

          {/* Font size adjuster */}
          <div
            className="hidden items-center rounded-full sm:flex"
            style={{ border: "1px solid var(--border)" }}
          >
            <button
              id="font-dec-btn"
              type="button"
              onClick={() => handleFontChange("dec")}
              disabled={fontSize <= 22}
              title="Decrease Arabic font size"
              className="flex h-7 w-7 items-center justify-center rounded-l-full text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] disabled:opacity-30"
            >
              A-
            </button>
            <span className="h-3.5 w-px bg-[var(--border)]" />
            <button
              id="font-inc-btn"
              type="button"
              onClick={() => handleFontChange("inc")}
              disabled={fontSize >= 54}
              title="Increase Arabic font size"
              className="flex h-7 w-7 items-center justify-center rounded-r-full text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] disabled:opacity-30"
            >
              A+
            </button>
          </div>

          {/* Theme toggle */}
          <button
            id="theme-toggle-btn"
            type="button"
            onClick={cycleTheme}
            title={`Theme: ${themeLabel} (click to switch)`}
            aria-label={`Switch theme, currently ${themeLabel}`}
            className="flex h-8 w-8 items-center justify-center gap-1 rounded-full text-xs text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] lg:w-auto lg:px-2"
          >
            {theme === "dark" ? (
              <Moon className="h-3.5 w-3.5" />
            ) : theme === "sepia" ? (
              <BookOpen className="h-3.5 w-3.5" />
            ) : (
              <Sun className="h-3.5 w-3.5" />
            )}
            <span className="hidden text-[11px] lg:inline">{themeLabel}</span>
          </button>

          {/* Search / Quick-Jump */}
          <button
            id="quick-jump-trigger-btn"
            type="button"
            onClick={() => setQuickJumpOpen(true)}
            title="Quick-Jump (Cmd+K or /)"
            aria-label="Open Quick-Jump command palette"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
          >
            <Search className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
