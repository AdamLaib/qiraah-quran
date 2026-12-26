"use client";

import { useEffect, useMemo, useRef } from "react";
import { Bookmark, ChevronLeft, ChevronRight, Play, RotateCcw } from "lucide-react";
import { getChapterMeta, TRANSLATIONS } from "@/data/quranMetadata";
import { tokenizeUthmaniVerse } from "@/lib/arabicAnalyzer";
import { useQuranStore } from "@/store/useQuranStore";
import type { SurahData, VerseData } from "@/types/quran";
import type { SelectedWordTarget } from "@/components/WordInspectorDrawer";

const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

export function toArabicIndic(num: number): string {
  return String(num)
    .split("")
    .map((d) => ARABIC_DIGITS[Number(d)] ?? d)
    .join("");
}

interface QuranReaderProps {
  surahData: SurahData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectAyah: (verse: VerseData, rect: DOMRect) => void;
  onSelectWord: (target: SelectedWordTarget) => void;
}

export function QuranReader({
  surahData,
  loading,
  error,
  onRetry,
  onSelectAyah,
  onSelectWord,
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
  const playAyah = useQuranStore((s) => s.playAyah);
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

  // Scroll to target ayah when jumping via Quick-Jump, Wave Fast-Scroller, or Bookmark
  useEffect(() => {
    if (!surahData || pendingJumpAyah === null) return;
    if (surahData.chapterId !== currentSurah) return;

    const target = pendingJumpAyah;
    const raf = window.requestAnimationFrame(() => {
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

  const handleAyahClick = (e: React.MouseEvent<HTMLElement>, verse: VerseData) => {
    e.stopPropagation();
    setActiveAyah(verse.verseNumber, verse.pageNumber);

    if (mode === "hifz") {
      // Hifz mode: tapping an ayah ONLY reveals/hides it silently (audio starts only via Play button)
      toggleRevealAyah(verse.verseKey);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    onSelectAyah(verse, rect);
  };

  const handleAyahActionOpen = (e: React.MouseEvent<HTMLElement>, verse: VerseData) => {
    e.stopPropagation();
    setActiveAyah(verse.verseNumber, verse.pageNumber);
    const rect = e.currentTarget.getBoundingClientRect();
    onSelectAyah(verse, rect);
  };

  const verses = useMemo(() => surahData?.verses ?? [], [surahData]);
  const revealedCount = useMemo(
    () => verses.filter((v) => revealedAyahs[v.verseKey]).length,
    [verses, revealedAyahs]
  );

  const memorizedStatus = useQuranStore((s) => s.memorizedSurahs[currentSurah] ?? "none");
  const setSurahStatus = useQuranStore((s) => s.setSurahStatus);
  const setHifzDrawerOpen = useQuranStore((s) => s.setHifzDrawerOpen);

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
              <span>Tippe zum Aufdecken · Audio nur per Play</span>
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
              type="button"
              onClick={() => setHifzDrawerOpen(true)}
              className="rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              Sabaq · Sabqi · Manzil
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

      {/* READ MODE: Pure continuous flowing Arabic Mushaf text */}
      {surahData && mode === "read" && (
        <article
          dir="rtl"
          lang="ar"
          className="quran-arabic text-justify [text-align-last:center] text-[var(--text)]"
          style={{ fontSize: `${fontSize}px` }}
        >
          {verses.map((verse) => {
            const isSelected = popoverAyah === verse.verseNumber;
            const isReciting =
              playingSurah === currentSurah && playingAyah === verse.verseNumber;
            const isBookmarked = bookmarkedSet.has(verse.verseKey);

            return (
              <span
                key={verse.verseKey}
                data-ayah={verse.verseNumber}
                role="button"
                tabIndex={0}
                onClick={(e) => handleAyahClick(e, verse)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    const rect = e.currentTarget.getBoundingClientRect();
                    onSelectAyah(verse, rect);
                  }
                }}
                className="cursor-pointer rounded-md px-1 py-0.5 transition-colors duration-150 hover:bg-[var(--highlight-bg)] focus-visible:outline-1 focus-visible:outline-[var(--accent)]"
                style={{
                  backgroundColor: isReciting
                    ? "var(--playing-bg)"
                    : isSelected
                      ? "var(--highlight-bg)"
                      : undefined,
                }}
              >
                {verse.textUthmani}
                <span
                  className="ayah-marker"
                  style={
                    isBookmarked || isReciting
                      ? {
                          borderColor: "var(--accent)",
                          color: "var(--text)",
                        }
                      : undefined
                  }
                  title={`Ayah ${verse.verseKey}`}
                >
                  {toArabicIndic(verse.verseNumber)}
                </span>{" "}
              </span>
            );
          })}
        </article>
      )}

      {/* STUDY & HIFZ MODES: Pure vertical rhythm with zero persistent button clutter */}
      {surahData && (mode === "study" || mode === "hifz") && (
        <div className="divide-y divide-[var(--border)]">
          {verses.map((verse) => {
            const isSelected = popoverAyah === verse.verseNumber;
            const isReciting =
              playingSurah === currentSurah && playingAyah === verse.verseNumber;
            const isBookmarked = bookmarkedSet.has(verse.verseKey);
            const isRevealed = mode !== "hifz" || !!revealedAyahs[verse.verseKey];

            return (
              <article
                key={verse.verseKey}
                data-ayah={verse.verseNumber}
                data-page={verse.pageNumber}
                onClick={(e) => handleAyahClick(e, verse)}
                className="group relative -mx-3 cursor-pointer rounded-xl px-3 py-6 transition-colors duration-150 hover:bg-[var(--highlight-bg)] sm:-mx-5 sm:px-5 sm:py-7"
                style={{
                  backgroundColor: isReciting
                    ? "var(--playing-bg)"
                    : isSelected
                      ? "var(--highlight-bg)"
                      : undefined,
                }}
              >
                {/* Minimal inline verse key indicator (no button rows!) */}
                <div className="mb-3 flex items-center justify-between text-[11px] tabular-nums text-[var(--text-subtle)]">
                  <button
                    type="button"
                    onClick={(e) => handleAyahActionOpen(e, verse)}
                    className="inline-flex items-center gap-1.5 rounded-full px-1.5 py-0.5 transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
                    title="Ayah actions"
                  >
                    <span>{verse.verseKey}</span>
                    {isBookmarked && (
                      <Bookmark className="h-3 w-3 fill-current text-[var(--text)]" />
                    )}
                    {isReciting && (
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent)] animate-subtle-pulse" />
                    )}
                  </button>

                  {mode === "hifz" && (
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] tracking-wide uppercase opacity-60">
                        {isRevealed ? "Aufgedeckt" : "Aufdecken"}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveAyah(verse.verseNumber, verse.pageNumber);
                          playAyah(currentSurah, verse.verseNumber, { loop: "inf" });
                        }}
                        aria-label={`Ayah ${verse.verseKey} abspielen`}
                        title="Ayah abspielen (Loop)"
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
                      >
                        <Play className="ml-0.5 h-2.5 w-2.5 fill-current" />
                      </button>
                    </div>
                  )}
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
                  {mode === "study"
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
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveAyah(verse.verseNumber, verse.pageNumber);
                              onSelectWord({
                                surahId: currentSurah,
                                ayahNumber: verse.verseNumber,
                                verseKey: verse.verseKey,
                                verse,
                                tokenIndex: tokenIdx,
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setActiveAyah(verse.verseNumber, verse.pageNumber);
                                onSelectWord({
                                  surahId: currentSurah,
                                  ayahNumber: verse.verseNumber,
                                  verseKey: verse.verseKey,
                                  verse,
                                  tokenIndex: tokenIdx,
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
            Uthmani Hafs · Press{" "}
            <kbd className="rounded border border-[var(--border)] px-1 py-0.5 font-mono text-[10px]">
              /
            </kbd>{" "}
            to jump ·{" "}
            <kbd className="rounded border border-[var(--border)] px-1 py-0.5 font-mono text-[10px]">
              1 2 3
            </kbd>{" "}
            modes ·{" "}
            <kbd className="rounded border border-[var(--border)] px-1 py-0.5 font-mono text-[10px]">
              Space
            </kbd>{" "}
            audio
          </p>
        </footer>
      )}
    </main>
  );
}
