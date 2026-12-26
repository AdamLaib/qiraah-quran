"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { Bookmark, BookOpenText, EyeOff, Languages, Play, Repeat } from "lucide-react";
import { getChapterMeta } from "@/data/quranMetadata";
import { useQuranStore } from "@/store/useQuranStore";
import type { VerseData } from "@/types/quran";

interface AyahPopoverProps {
  verse: VerseData | null;
  anchorRect: DOMRect | null;
  onClose: () => void;
  onInspectWords: (verse: VerseData, surahId: number) => void;
}

export function AyahPopover({
  verse,
  anchorRect,
  onClose,
  onInspectWords,
}: AyahPopoverProps) {
  const currentSurah = useQuranStore((s) => s.currentSurah);
  const mode = useQuranStore((s) => s.mode);
  const bookmarks = useQuranStore((s) => s.bookmarks);
  const playAyah = useQuranStore((s) => s.playAyah);
  const openTafsir = useQuranStore((s) => s.openTafsir);
  const toggleBookmark = useQuranStore((s) => s.toggleBookmark);
  const toggleRevealAyah = useQuranStore((s) => s.toggleRevealAyah);

  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!verse) return;
    const handleOutside = (e: PointerEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleScroll = () => onClose();
    window.addEventListener("pointerdown", handleOutside, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", handleOutside);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [verse, onClose]);

  // Exact pixel-accurate horizontal & vertical viewport clamping (safe on 360px phones & tall ayahs)
  useLayoutEffect(() => {
    const el = popoverRef.current;
    if (!el || !anchorRect) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    const margin = 8;
    const minTop = 60;
    const maxTop = Math.max(minTop, vh - height - 16);

    const centerX = anchorRect.left + anchorRect.width / 2;
    const left = Math.max(margin, Math.min(vw - width - margin, centerX - width / 2));

    const showBelow = anchorRect.top < minTop + height + 10;
    const rawTop = showBelow ? anchorRect.bottom + 8 : anchorRect.top - height - 8;
    const top = Math.max(minTop, Math.min(maxTop, rawTop));

    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }, [anchorRect, verse, mode]);

  if (!verse || !anchorRect) return null;

  const targetSurah = verse.chapterId ?? currentSurah;
  const chapter = getChapterMeta(targetSurah);
  const isBookmarked = bookmarks.some((b) => b.verseKey === verse.verseKey);

  // Safe initial estimate before useLayoutEffect clamps exact rendered dimensions
  const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
  const vh = typeof window !== "undefined" ? window.innerHeight : 768;
  const estWidth = Math.min(340, vw - 16);
  const initialLeft = Math.max(
    8,
    Math.min(vw - estWidth - 8, anchorRect.left + anchorRect.width / 2 - estWidth / 2)
  );
  const initialTop = Math.max(
    60,
    Math.min(
      vh - 76,
      anchorRect.top < 118 ? anchorRect.bottom + 8 : anchorRect.top - 52
    )
  );

  return (
    <div
      id="ayah-popover"
      ref={popoverRef}
      role="toolbar"
      aria-label={`Actions for Ayah ${verse.verseKey}`}
      onClick={(e) => e.stopPropagation()}
      className="fixed z-40 flex max-w-[calc(100vw-16px)] items-center gap-0.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-1"
      style={{
        left: `${Math.round(initialLeft)}px`,
        top: `${Math.round(initialTop)}px`,
        boxShadow: "var(--shadow-md)",
      }}
    >
      <span className="shrink-0 px-1.5 text-[11px] font-medium tabular-nums text-[var(--text-subtle)] sm:px-2">
        {verse.verseKey}
      </span>
      <span className="h-4 w-px shrink-0 bg-[var(--border)]" />

      <button
        id="popover-play-btn"
        type="button"
        onClick={() => {
          playAyah(targetSurah, verse.verseNumber, { loop: "1x" });
          onClose();
        }}
        className="flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)] sm:px-2.5"
        aria-label="Play from here"
        title="Play from here"
      >
        <Play className="h-3.5 w-3.5 fill-current" />
        <span className="hidden sm:inline">Play</span>
      </button>

      <button
        id="popover-loop-btn"
        type="button"
        onClick={() => {
          playAyah(targetSurah, verse.verseNumber, { loop: "inf" });
          onClose();
        }}
        className="flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)] sm:px-2.5"
        aria-label="Loop this ayah"
        title="Loop this ayah for Hifz"
      >
        <Repeat className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Loop</span>
      </button>

      <button
        id="popover-tafsir-btn"
        type="button"
        onClick={() => {
          openTafsir(verse.verseKey);
          onClose();
        }}
        className="flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)] sm:px-2.5"
        aria-label="Read Tafsir"
        title="Read Tafsir"
      >
        <BookOpenText className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Tafsir</span>
      </button>

      <button
        id="popover-bookmark-btn"
        type="button"
        onClick={() => {
          toggleBookmark({
            verseKey: verse.verseKey,
            surahId: targetSurah,
            ayahNumber: verse.verseNumber,
            surahName: chapter.nameSimple,
            snippet: verse.translation.slice(0, 72) || verse.textUthmani.slice(0, 48),
          });
          onClose();
        }}
        className="flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)] sm:px-2.5"
        aria-label={isBookmarked ? "Remove bookmark" : "Bookmark ayah"}
        title={isBookmarked ? "Remove bookmark" : "Bookmark ayah"}
      >
        <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? "fill-current" : ""}`} />
        <span className="hidden sm:inline">{isBookmarked ? "Saved" : "Bookmark"}</span>
      </button>

      {mode === "hifz" && (
        <button
          id="popover-hide-btn"
          type="button"
          onClick={() => {
            toggleRevealAyah(verse.verseKey);
            onClose();
          }}
          className="flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)] sm:px-2.5"
          aria-label="Ayah verdecken"
          title="Ayah wieder verdecken"
        >
          <EyeOff className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Verdecken</span>
        </button>
      )}

      <button
        id="popover-words-btn"
        type="button"
        onClick={() => {
          onInspectWords(verse, targetSurah);
        }}
        className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)] sm:gap-1.5 sm:px-2.5"
        aria-label="Wort, Wurzel und Zeichen"
        title="Wort, Wurzel & Zeichen anzeigen"
      >
        <Languages className="h-3.5 w-3.5" />
        <span className="text-[11px] sm:text-xs">Wort</span>
      </button>
    </div>
  );
}
