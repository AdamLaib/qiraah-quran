"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Repeat, Repeat1, SkipBack, SkipForward, X } from "lucide-react";
import { getChapterMeta, RECITERS } from "@/data/quranMetadata";
import {
  loadChapterAudio,
  normalizeAudioUrl,
  type ChapterAudioData,
} from "@/lib/quranService";
import { useQuranStore } from "@/store/useQuranStore";
import type { SurahData } from "@/types/quran";

interface AudioDockProps {
  surahData: SurahData | null;
}

export function AudioDock({ surahData }: AudioDockProps) {
  const audioActive = useQuranStore((s) => s.audioActive);
  const isPlaying = useQuranStore((s) => s.isPlaying);
  const playingSurah = useQuranStore((s) => s.playingSurah);
  const playingAyah = useQuranStore((s) => s.playingAyah);
  const loopMode = useQuranStore((s) => s.loopMode);
  const loopIteration = useQuranStore((s) => s.loopIteration);
  const playbackSpeed = useQuranStore((s) => s.playbackSpeed);
  const reciterId = useQuranStore((s) => s.reciterId);
  const audioError = useQuranStore((s) => s.audioError);

  const togglePlayPause = useQuranStore((s) => s.togglePlayPause);
  const stopAudio = useQuranStore((s) => s.stopAudio);
  const setIsPlaying = useQuranStore((s) => s.setIsPlaying);
  const setPlayingPosition = useQuranStore((s) => s.setPlayingPosition);
  const cycleLoopMode = useQuranStore((s) => s.cycleLoopMode);
  const incrementLoopIteration = useQuranStore((s) => s.incrementLoopIteration);
  const resetLoopIteration = useQuranStore((s) => s.resetLoopIteration);
  const cyclePlaybackSpeed = useQuranStore((s) => s.cyclePlaybackSpeed);
  const setReciterId = useQuranStore((s) => s.setReciterId);
  const setAudioError = useQuranStore((s) => s.setAudioError);
  const navigateTo = useQuranStore((s) => s.navigateTo);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const prefetchRef = useRef<HTMLAudioElement | null>(null);
  // Track which ayah was last auto-synced by chapter timeupdate so we don't re-seek during natural playback
  const naturalSyncAyahRef = useRef<number | null>(null);
  const pendingSeekSecRef = useRef<number | null>(null);

  const reciter = useMemo(
    () => RECITERS.find((r) => r.id === reciterId) ?? RECITERS[0],
    [reciterId]
  );
  const isChapterMode = reciter.playbackMode === "chapter";

  const chapter = useMemo(
    () => (playingSurah ? getChapterMeta(playingSurah) : null),
    [playingSurah]
  );

  // Chapter audio metadata + ayah timestamps (for Husary Broadcast ID 122)
  const chapterAudioKey =
    audioActive && isChapterMode && playingSurah ? `${reciterId}:${playingSurah}` : "";
  const [chapterAudioState, setChapterAudioState] = useState<{
    key: string;
    data: ChapterAudioData | null;
  }>({ key: "", data: null });

  const chapterAudio =
    chapterAudioKey && chapterAudioState.key === chapterAudioKey
      ? chapterAudioState.data
      : null;

  useEffect(() => {
    if (!chapterAudioKey || !playingSurah) return;
    let cancelled = false;
    loadChapterAudio(reciterId, playingSurah)
      .then((data) => {
        if (!cancelled) {
          setChapterAudioState({ key: chapterAudioKey, data });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAudioError("Audio unavailable");
          setIsPlaying(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [chapterAudioKey, reciterId, playingSurah, setAudioError, setIsPlaying]);

  // Resolve audio URL for either Chapter mode (Husary Broadcast) or Per-Ayah mode
  const audioUrl = useMemo(() => {
    if (!audioActive || !playingSurah || !playingAyah) return null;
    if (isChapterMode) {
      return chapterAudio?.audioUrl ?? null;
    }
    if (
      surahData &&
      surahData.chapterId === playingSurah &&
      surahData.reciterId === reciterId
    ) {
      const verse = surahData.verses.find((v) => v.verseNumber === playingAyah);
      if (verse?.audioUrl) {
        return normalizeAudioUrl(verse.audioUrl, playingSurah, playingAyah, reciterId);
      }
    }
    return normalizeAudioUrl(null, playingSurah, playingAyah, reciterId);
  }, [
    audioActive,
    playingSurah,
    playingAyah,
    isChapterMode,
    chapterAudio,
    surahData,
    reciterId,
  ]);

  const activeTiming = useMemo(() => {
    if (!isChapterMode || !chapterAudio || !playingAyah) return null;
    return chapterAudio.timings.find((t) => t.ayahNumber === playingAyah) ?? null;
  }, [isChapterMode, chapterAudio, playingAyah]);

  const handleNext = useCallback(() => {
    if (!playingSurah || !playingAyah || !chapter) return;
    naturalSyncAyahRef.current = null;
    if (playingAyah < chapter.versesCount) {
      setPlayingPosition(playingSurah, playingAyah + 1);
    } else if (playingSurah < 114) {
      navigateTo(playingSurah + 1, 1);
      setPlayingPosition(playingSurah + 1, 1);
    } else {
      setIsPlaying(false);
    }
  }, [playingSurah, playingAyah, chapter, setPlayingPosition, navigateTo, setIsPlaying]);

  const handlePrev = useCallback(() => {
    if (!playingSurah || !playingAyah) return;
    naturalSyncAyahRef.current = null;
    if (playingAyah > 1) {
      setPlayingPosition(playingSurah, playingAyah - 1);
    } else if (playingSurah > 1) {
      const prevChapter = getChapterMeta(playingSurah - 1);
      navigateTo(playingSurah - 1, prevChapter.versesCount);
      setPlayingPosition(playingSurah - 1, prevChapter.versesCount);
    }
  }, [playingSurah, playingAyah, setPlayingPosition, navigateTo]);

  // Sync HTMLAudioElement src, seek target (in chapter mode), playbackRate, and play/pause
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audioActive || !audioUrl) {
      audio.pause();
      if (!audioActive) {
        audio.removeAttribute("src");
      }
      return;
    }

    const srcChanged = audio.src !== audioUrl;
    if (srcChanged) {
      audio.src = audioUrl;
      audio.load();
    }
    audio.playbackRate = playbackSpeed;

    // In Chapter mode (Husary Broadcast), seek to ayah start when user selected/jumped to an ayah
    if (isChapterMode && activeTiming) {
      const isNaturalAdvance = naturalSyncAyahRef.current === playingAyah && !srcChanged;
      if (!isNaturalAdvance) {
        const targetSec = Math.max(0, activeTiming.timestampFrom / 1000);
        if (audio.readyState >= 1) {
          if (Math.abs(audio.currentTime - targetSec) > 0.35) {
            audio.currentTime = targetSec;
          }
          pendingSeekSecRef.current = null;
        } else {
          pendingSeekSecRef.current = targetSec;
        }
      }
      naturalSyncAyahRef.current = null;
    }

    if (isPlaying) {
      const playPromise = audio.play();
      if (playPromise) {
        playPromise.catch(() => {
          setAudioError("Tap Play");
          setIsPlaying(false);
        });
      }
    } else {
      audio.pause();
    }
  }, [
    audioActive,
    audioUrl,
    isChapterMode,
    activeTiming,
    playingAyah,
    isPlaying,
    playbackSpeed,
    setAudioError,
    setIsPlaying,
  ]);

  // Gapless background preload for next ayah in per-ayah mode
  useEffect(() => {
    if (isChapterMode || !audioActive || !playingSurah || !playingAyah || !chapter) return;
    if (playingAyah >= chapter.versesCount) return;
    const nextUrl = normalizeAudioUrl(null, playingSurah, playingAyah + 1, reciterId);
    if (!prefetchRef.current) {
      prefetchRef.current = new Audio();
      prefetchRef.current.preload = "auto";
    }
    prefetchRef.current.src = nextUrl;
  }, [isChapterMode, audioActive, playingSurah, playingAyah, chapter, reciterId]);

  const handleLoadedMetadata = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (pendingSeekSecRef.current !== null) {
      audio.currentTime = pendingSeekSecRef.current;
      pendingSeekSecRef.current = null;
    }
  };

  // Real-time ayah highlight & ayah-level 3x/inf looping for Chapter Broadcast reciters
  const handleTimeUpdate = () => {
    if (!isChapterMode || !chapterAudio || !playingSurah || !playingAyah) return;
    const audio = audioRef.current;
    if (!audio || audio.paused) return;

    const nowMs = audio.currentTime * 1000;

    if (activeTiming && activeTiming.timestampTo > activeTiming.timestampFrom) {
      if (nowMs >= activeTiming.timestampTo - 80) {
        if (loopMode === "inf") {
          audio.currentTime = activeTiming.timestampFrom / 1000;
          return;
        }
        if (loopMode === "3x") {
          if (loopIteration < 2) {
            incrementLoopIteration();
            audio.currentTime = activeTiming.timestampFrom / 1000;
            return;
          }
          resetLoopIteration();
          const nextTiming = chapterAudio.timings.find(
            (t) => t.ayahNumber === playingAyah + 1
          );
          if (nextTiming) {
            naturalSyncAyahRef.current = nextTiming.ayahNumber;
            setPlayingPosition(playingSurah, nextTiming.ayahNumber);
            if (audio.currentTime * 1000 < nextTiming.timestampFrom) {
              audio.currentTime = nextTiming.timestampFrom / 1000;
            }
          } else {
            handleNext();
          }
          return;
        }
      }
    }

    // Track current ayah naturally as the broadcast flows across ayahs
    if (loopMode === "1x" || loopMode === "3x") {
      const current = chapterAudio.timings.find(
        (t) => nowMs >= t.timestampFrom && nowMs < t.timestampTo
      );
      if (current && current.ayahNumber !== playingAyah) {
        naturalSyncAyahRef.current = current.ayahNumber;
        setPlayingPosition(playingSurah, current.ayahNumber);
      }
    }
  };

  const handleEnded = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isChapterMode) {
      if (loopMode === "inf" && activeTiming) {
        audio.currentTime = activeTiming.timestampFrom / 1000;
        void audio.play().catch(() => {});
        return;
      }
      if (loopMode === "3x" && activeTiming) {
        if (loopIteration < 2) {
          incrementLoopIteration();
          audio.currentTime = activeTiming.timestampFrom / 1000;
          void audio.play().catch(() => {});
          return;
        }
        resetLoopIteration();
      }
      if (playingSurah && playingSurah < 114) {
        navigateTo(playingSurah + 1, 1);
        setPlayingPosition(playingSurah + 1, 1);
      } else {
        setIsPlaying(false);
      }
      return;
    }

    if (loopMode === "inf") {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
      return;
    }

    if (loopMode === "3x") {
      if (loopIteration < 2) {
        incrementLoopIteration();
        audio.currentTime = 0;
        void audio.play().catch(() => {});
        return;
      }
      resetLoopIteration();
    }

    handleNext();
  };

  const showDock = Boolean(audioActive && playingSurah && playingAyah && chapter);

  const loopLabel =
    loopMode === "inf"
      ? "∞"
      : loopMode === "3x"
        ? `3x${loopIteration > 0 ? ` (${loopIteration + 1}/3)` : ""}`
        : "1x";

  return (
    <>
      <audio
        ref={audioRef}
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
        onError={() => {
          setAudioError("Audio unavailable");
          setIsPlaying(false);
        }}
        className="hidden"
      />

      {showDock && chapter && playingSurah && playingAyah && (
      <div
        id="audio-dock"
        role="region"
        aria-label="Audio recitation player"
        className="fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 py-1.5 sm:gap-2 sm:px-4"
        style={{
          boxShadow: "var(--shadow-lg)",
          backdropFilter: "blur(14px)",
          WebkitBackdropFilter: "blur(14px)",
        }}
      >
        {/* Active verse badge (click to jump to recited ayah) */}
        <button
          type="button"
          onClick={() => navigateTo(playingSurah, playingAyah)}
          className="hidden shrink-0 whitespace-nowrap rounded-full px-2 py-1 text-left text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)] sm:block"
          title="Jump to currently recited ayah"
        >
          <span className="tabular-nums">
            {playingSurah}:{playingAyah}
          </span>{" "}
          <span className="font-normal text-[var(--text-subtle)]">
            {chapter.nameSimple}
          </span>
        </button>

        {/* Transport controls */}
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            id="audio-prev-btn"
            type="button"
            onClick={handlePrev}
            aria-label="Previous Ayah"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>

          <button
            id="audio-play-pause-btn"
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? "Pause recitation" : "Play recitation"}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] transition-opacity hover:opacity-85"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
            )}
          </button>

          <button
            id="audio-next-btn"
            type="button"
            onClick={handleNext}
            aria-label="Next Ayah"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>

        <span className="h-4 w-px shrink-0 bg-[var(--border)]" />

        {/* Loop Toggle (1x / 3x / ∞) */}
        <button
          id="audio-loop-btn"
          type="button"
          onClick={cycleLoopMode}
          title="Loop mode: 1x / 3x / ∞ (Press L)"
          className="flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 text-[11px] font-medium tabular-nums transition-colors hover:bg-[var(--surface)]"
          style={{
            backgroundColor: loopMode !== "1x" ? "var(--surface)" : "transparent",
            color: loopMode !== "1x" ? "var(--text)" : "var(--text-muted)",
          }}
        >
          {loopMode === "inf" ? (
            <Repeat1 className="h-3.5 w-3.5" />
          ) : (
            <Repeat className="h-3.5 w-3.5" />
          )}
          <span>{loopLabel}</span>
        </button>

        {/* Playback Speed (1x / 1.25x / 1.5x) */}
        <button
          id="audio-speed-btn"
          type="button"
          onClick={cyclePlaybackSpeed}
          title="Playback speed"
          className="flex h-7 shrink-0 items-center whitespace-nowrap rounded-full px-2 text-[11px] font-medium tabular-nums text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
        >
          {playbackSpeed}x
        </button>

        {/* Reciter selector */}
        <select
          id="audio-reciter-select"
          aria-label="Select reciter"
          value={reciterId}
          onChange={(e) => setReciterId(Number(e.target.value))}
          className="hidden max-w-44 cursor-pointer truncate rounded-full bg-transparent px-1.5 py-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)] focus:outline-none md:block"
        >
          {RECITERS.map((r) => (
            <option
              key={r.id}
              value={r.id}
              style={{
                backgroundColor: "var(--surface-elevated)",
                color: "var(--text)",
              }}
            >
              {r.name}
              {r.style && r.style !== "Murattal" ? ` (${r.style})` : ""}
            </option>
          ))}
        </select>

        {audioError && (
          <span className="hidden shrink-0 whitespace-nowrap text-[10px] text-[var(--text-subtle)] lg:inline">
            {audioError}
          </span>
        )}

        {/* Dismiss dock */}
        <button
          id="audio-close-btn"
          type="button"
          onClick={stopAudio}
          aria-label="Close audio player"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-subtle)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      )}
    </>
  );
}
