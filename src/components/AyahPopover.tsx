"use client";

import { useEffect, useRef } from "react";
import { Bookmark, BookOpenText, Languages, Play, Repeat } from "lucide-react";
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
  const bookmarks = useQuranStore((s) => s.bookmarks);
  const playAyah = useQuranStore((s) => s.playAyah);
  const openTafsir = useQuranStore((s) => s.openTafsir);
  const toggleBookmark = useQuranStore((s) => s.toggleBookmark);

  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!verse) return;
    const handleOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleScroll = () => onClose();
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [verse, onClose]);

  if (!verse || !anchorRect) return null;

  const targetSurah = verse.chapterId ?? currentSurah;
  const chapter = getChapterMeta(targetSurah);
  const isBookmarked = bookmarks.some((b) => b.verseKey === verse.verseKey);

  // Position cleanly above the tapped ayah (or below if near top bar)
  const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
  const centerX = anchorRect.left + anchorRect.width / 2;
  const clampedX = Math.max(170, Math.min(vw - 170, centerX));
  const showBelow = anchorRect.top < 118;
  const topY = showBelow ? anchorRect.bottom + 8 : anchorRect.top - 52;

  return (
    <div
      id="ayah-popover"
      ref={popoverRef}
      role="toolbar"
      aria-label={`Actions for Ayah ${verse.verseKey}`}
      className="fixed z-40 flex items-center gap-0.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-1"
      style={{
        left: `${clampedX}px`,
        top: `${Math.max(60, topY)}px`,
        transform: "translateX(-50%)",
        boxShadow: "var(--shadow-md)",
      }}
    >
      <span className="px-2 text-[11px] font-medium tabular-nums text-[var(--text-subtle)]">
        {verse.verseKey}
      </span>
      <span className="h-4 w-px bg-[var(--border)]" />

      <button
        id="popover-words-btn"
        type="button"
        onClick={() => {
          onInspectWords(verse, targetSurah);
          onClose();
        }}
        className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)]"
        title="Wörter, Wurzeln & Zeichen analysieren"
      >
        <Languages className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Wörter</span>
      </button>

      <button
        id="popover-play-btn"
        type="button"
        onClick={() => {
          playAyah(targetSurah, verse.verseNumber, { loop: "1x" });
          onClose();
        }}
        className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)]"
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
        className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)]"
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
        className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)]"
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
        className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)]"
        title={isBookmarked ? "Remove bookmark" : "Bookmark ayah"}
      >
        <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? "fill-current" : ""}`} />
        <span className="hidden sm:inline">{isBookmarked ? "Saved" : "Bookmark"}</span>
      </button>
    </div>
  );
}
