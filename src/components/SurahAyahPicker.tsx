"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { getChapterMeta } from "@/data/quranMetadata";
import {
  findNextUnmemorizedChunk,
  formatAyahRanges,
  getLeadingContiguousAyahCount,
  getMemorizedAyahSet,
} from "@/lib/ayahProgress";
import { triggerHapticTick } from "@/lib/haptics";
import { useQuranStore } from "@/store/useQuranStore";

interface SurahAyahPickerProps {
  surahId: number;
  onOpenInHifz: (surahId: number, startAyah: number) => void;
}

type PickMode = "single" | "upto";

const BLOCK_SIZE = 50;

export function SurahAyahPicker({ surahId, onOpenInHifz }: SurahAyahPickerProps) {
  const memorizedSurahs = useQuranStore((s) => s.memorizedSurahs);
  const memorizedAyahs = useQuranStore((s) => s.memorizedAyahs);
  const dailyAyahTarget = useQuranStore((s) => s.dailyAyahTarget);
  const toggleMemorizedAyah = useQuranStore((s) => s.toggleMemorizedAyah);
  const setMemorizedAyahUpTo = useQuranStore((s) => s.setMemorizedAyahUpTo);
  const setMemorizedAyahRange = useQuranStore((s) => s.setMemorizedAyahRange);

  const chapter = getChapterMeta(surahId);
  const total = chapter.versesCount;

  const memorizedSet = useMemo(
    () => getMemorizedAyahSet(surahId, memorizedSurahs, memorizedAyahs),
    [surahId, memorizedSurahs, memorizedAyahs]
  );

  const count = memorizedSet.size;
  const percent = Math.round((count / Math.max(1, total)) * 100);
  const rangeSummary = useMemo(() => formatAyahRanges(memorizedSet, 4), [memorizedSet]);
  const leadingCount = useMemo(
    () => getLeadingContiguousAyahCount(surahId, memorizedSet),
    [surahId, memorizedSet]
  );

  const nextChunk = useMemo(
    () => findNextUnmemorizedChunk(surahId, memorizedSet, dailyAyahTarget),
    [surahId, memorizedSet, dailyAyahTarget]
  );

  const [pickMode, setPickMode] = useState<PickMode>("single");
  const [blockIdx, setBlockIdx] = useState(0);

  // Drag-paint state for sweeping across multiple Ayah tiles smoothly in 1 finger motion
  const paintRef = useRef<{
    active: boolean;
    targetState: boolean;
    lastAyah: number;
    moved: boolean;
  }>({ active: false, targetState: true, lastAyah: -1, moved: false });

  const blockCount = Math.ceil(total / BLOCK_SIZE);
  const safeBlockIdx = Math.min(blockIdx, Math.max(0, blockCount - 1));
  const blockStart = safeBlockIdx * BLOCK_SIZE + 1;
  const blockEnd = Math.min(total, blockStart + BLOCK_SIZE - 1);

  const visibleAyahs = useMemo(() => {
    const arr: number[] = [];
    for (let a = blockStart; a <= blockEnd; a++) arr.push(a);
    return arr;
  }, [blockStart, blockEnd]);

  const handleTileTap = (ayah: number) => {
    triggerHapticTick(5);
    if (pickMode === "upto") {
      // If tapping the exact current leading boundary, toggle off by 1; else fill 1..ayah
      if (ayah === leadingCount && count === leadingCount) {
        setMemorizedAyahUpTo(surahId, ayah - 1);
      } else {
        setMemorizedAyahUpTo(surahId, ayah);
      }
      return;
    }
    toggleMemorizedAyah(surahId, ayah);
  };

  const handleGridPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pickMode !== "single") return;
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-ayah-tile]");
    if (!target) return;
    const ayah = Number(target.dataset.ayahTile);
    if (!ayah) return;
    const targetState = !memorizedSet.has(ayah);
    paintRef.current = {
      active: true,
      targetState,
      lastAyah: ayah,
      moved: false,
    };
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!paintRef.current.active || pickMode !== "single") return;
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const tile = el?.closest<HTMLElement>("[data-ayah-tile]");
    if (!tile) return;
    const ayah = Number(tile.dataset.ayahTile);
    if (!ayah || ayah === paintRef.current.lastAyah) return;

    if (!paintRef.current.moved) {
      paintRef.current.moved = true;
      // Apply initial tile too when entering drag-paint mode
      setMemorizedAyahRange(
        surahId,
        paintRef.current.lastAyah,
        paintRef.current.lastAyah,
        paintRef.current.targetState
      );
    }
    setMemorizedAyahRange(
      surahId,
      paintRef.current.lastAyah,
      ayah,
      paintRef.current.targetState
    );
    paintRef.current.lastAyah = ayah;
    triggerHapticTick(4);
  };

  const handleGridPointerEnd = () => {
    paintRef.current.active = false;
  };

  return (
    <div
      id={`surah-ayah-picker-${surahId}`}
      onClick={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className="border-t border-[var(--border)] bg-[var(--surface)] px-3.5 py-3.5"
    >
      {/* Top Summary + Alle / Keine quick controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div
            id={`surah-ayah-summary-${surahId}`}
            className="text-xs font-medium tabular-nums text-[var(--text)]"
          >
            {count} / {total} Ayat ({percent}%)
          </div>
          <div className="truncate text-[11px] tabular-nums text-[var(--text-subtle)]">
            {count === 0
              ? "Noch keine Ayat markiert"
              : count === total
                ? "Komplette Surah auswendig ✓"
                : `Gekonnt: ${rangeSummary}`}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            id={`surah-ayah-all-${surahId}`}
            type="button"
            onClick={() => {
              triggerHapticTick(6);
              setMemorizedAyahUpTo(surahId, total);
            }}
            className="rounded-full border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-2.5 py-1 text-[10px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--bg)]"
          >
            Alle
          </button>
          {count > 0 && (
            <button
              id={`surah-ayah-clear-${surahId}`}
              type="button"
              onClick={() => {
                triggerHapticTick(5);
                setMemorizedAyahUpTo(surahId, 0);
              }}
              className="rounded-full border border-[var(--border)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
            >
              Keine
            </button>
          )}
        </div>
      </div>

      {/* Smart "Bis Ayah" Quick Slider — instant 1-motion selection for Surahs of any length */}
      <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2.5">
        <div className="mb-1.5 flex items-center justify-between text-[11px]">
          <span className="font-medium text-[var(--text-muted)]">
            Schnellwahl: Bis Ayah
          </span>
          <span
            id={`surah-ayah-slider-label-${surahId}`}
            className="font-semibold tabular-nums text-[var(--text)]"
          >
            {leadingCount === 0 ? "0" : `1–${leadingCount}`}
          </span>
        </div>
        <input
          id={`surah-ayah-slider-${surahId}`}
          type="range"
          min={0}
          max={total}
          value={leadingCount}
          aria-label={`Bis Ayah für ${chapter.nameSimple} markieren`}
          onChange={(e) => {
            const val = Number(e.target.value);
            triggerHapticTick(3);
            setMemorizedAyahUpTo(surahId, val);
          }}
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--surface)] accent-[var(--accent)]"
        />
      </div>

      {/* Mode Switcher (Einzeln / Wischen vs. 1-Tap Bis Ayah) */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-[10px] text-[var(--text-subtle)]">
          {pickMode === "single"
            ? "Tippen oder drüberfahren"
            : "Tippe eine Zahl für 1 bis N"}
        </span>
        <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5 text-[10px]">
          <button
            id={`surah-pick-mode-single-${surahId}`}
            type="button"
            onClick={() => setPickMode("single")}
            className="rounded-full px-2 py-0.5 font-medium transition-colors"
            style={{
              backgroundColor: pickMode === "single" ? "var(--accent)" : "transparent",
              color: pickMode === "single" ? "var(--accent-fg)" : "var(--text-subtle)",
            }}
          >
            Einzeln
          </button>
          <button
            id={`surah-pick-mode-upto-${surahId}`}
            type="button"
            onClick={() => setPickMode("upto")}
            className="rounded-full px-2 py-0.5 font-medium transition-colors"
            style={{
              backgroundColor: pickMode === "upto" ? "var(--accent)" : "transparent",
              color: pickMode === "upto" ? "var(--accent-fg)" : "var(--text-subtle)",
            }}
          >
            Bis Ayah
          </button>
        </div>
      </div>

      {/* Compact Block Tabs for Long Surahs (> 50 Ayahs, e.g. Al-Baqarah 286) */}
      {blockCount > 1 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {Array.from({ length: blockCount }).map((_, idx) => {
            const start = idx * BLOCK_SIZE + 1;
            const end = Math.min(total, start + BLOCK_SIZE - 1);
            const active = idx === safeBlockIdx;
            let doneInBlock = 0;
            for (let a = start; a <= end; a++) {
              if (memorizedSet.has(a)) doneInBlock++;
            }
            const fullBlock = doneInBlock === end - start + 1;
            return (
              <button
                key={idx}
                id={`surah-block-${surahId}-${idx}`}
                type="button"
                onClick={() => setBlockIdx(idx)}
                className="rounded-full border px-2 py-0.5 text-[10px] font-medium tabular-nums transition-colors"
                style={{
                  borderColor: active
                    ? "var(--accent)"
                    : fullBlock
                      ? "var(--border-strong)"
                      : "var(--border)",
                  backgroundColor: active ? "var(--accent)" : "var(--surface-elevated)",
                  color: active ? "var(--accent-fg)" : "var(--text-muted)",
                }}
              >
                {start}–{end}
                {doneInBlock > 0 && !active ? ` (${doneInBlock})` : ""}
              </button>
            );
          })}
        </div>
      )}

      {/* Minimalist Monochrome Ayah Number Grid */}
      <div
        id={`surah-ayah-grid-${surahId}`}
        onPointerDown={handleGridPointerDown}
        onPointerMove={handleGridPointerMove}
        onPointerUp={handleGridPointerEnd}
        onPointerCancel={handleGridPointerEnd}
        className="mt-2.5 grid grid-cols-7 gap-1.5 select-none sm:grid-cols-8"
        style={{ touchAction: pickMode === "single" ? "pan-y" : "manipulation" }}
      >
        {visibleAyahs.map((ayah) => {
          const isMemorized = memorizedSet.has(ayah);
          return (
            <button
              key={ayah}
              id={`ayah-tile-${surahId}-${ayah}`}
              data-ayah-tile={ayah}
              data-memorized={isMemorized ? "true" : "false"}
              type="button"
              onClick={() => {
                if (paintRef.current.moved) {
                  paintRef.current.moved = false;
                  return;
                }
                handleTileTap(ayah);
              }}
              aria-pressed={isMemorized}
              aria-label={`Ayah ${ayah} ${isMemorized ? "gekonnt" : "noch offen"}`}
              className="flex h-8 items-center justify-center rounded-lg border text-xs font-medium tabular-nums transition-colors"
              style={{
                borderColor: isMemorized ? "var(--accent)" : "var(--border)",
                backgroundColor: isMemorized
                  ? "var(--accent)"
                  : "var(--surface-elevated)",
                color: isMemorized ? "var(--accent-fg)" : "var(--text-muted)",
              }}
            >
              {ayah}
            </button>
          );
        })}
      </div>

      {/* Smart Footer Action: Jump directly to first unmemorized Ayah in Hifz mode */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          id={`surah-ayah-continue-${surahId}`}
          type="button"
          onClick={() => onOpenInHifz(surahId, nextChunk?.fromAyah ?? 1)}
          className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--bg)]"
        >
          <span>
            {nextChunk
              ? `Ab Ayah ${nextChunk.fromAyah} im Hifz üben`
              : "Komplett im Hifz prüfen"}
          </span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
