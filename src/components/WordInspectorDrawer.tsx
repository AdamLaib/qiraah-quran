"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  Play,
  Repeat,
  Volume2,
  X,
} from "lucide-react";
import { getChapterMeta } from "@/data/quranMetadata";
import {
  analyzeArabicSigns,
  buildWordAudioUrl,
  explainSegmentGerman,
  formatRootLetters,
  getRootMeaningDe,
  loadRootsIndex,
  loadSurahMorphology,
  loadVerseWordGlosses,
  tokenizeUthmaniVerse,
  type MorphWordRecord,
  type RootIndexEntry,
  type WordGloss,
} from "@/lib/arabicAnalyzer";
import { useQuranStore } from "@/store/useQuranStore";
import type { VerseData } from "@/types/quran";

export interface SelectedWordTarget {
  surahId: number;
  ayahNumber: number;
  verseKey: string;
  verse: VerseData;
  tokenIndex: number; // index inside tokenizeUthmaniVerse(verse.textUthmani)
}

interface WordInspectorDrawerProps {
  selection: SelectedWordTarget | null;
  onChangeSelection: (next: SelectedWordTarget | null) => void;
}

export function WordInspectorDrawer({
  selection,
  onChangeSelection,
}: WordInspectorDrawerProps) {
  if (!selection) return null;
  return (
    <WordInspectorSheet
      selection={selection}
      onChangeSelection={onChangeSelection}
    />
  );
}

function WordInspectorSheet({
  selection,
  onChangeSelection,
}: {
  selection: SelectedWordTarget;
  onChangeSelection: (next: SelectedWordTarget | null) => void;
}) {
  const bookmarks = useQuranStore((s) => s.bookmarks);
  const playAyah = useQuranStore((s) => s.playAyah);
  const openTafsir = useQuranStore((s) => s.openTafsir);
  const toggleBookmark = useQuranStore((s) => s.toggleBookmark);
  const navigateTo = useQuranStore((s) => s.navigateTo);

  const tokens = useMemo(
    () => tokenizeUthmaniVerse(selection.verse.textUthmani),
    [selection.verse.textUthmani]
  );
  const safeIdx = Math.max(0, Math.min(tokens.length - 1, selection.tokenIndex));
  const token = tokens[safeIdx];

  const [morphState, setMorphState] = useState<{
    surahId: number;
    data: Record<string, MorphWordRecord>;
  }>({ surahId: 0, data: {} });
  const [rootsIndex, setRootsIndex] = useState<Record<string, RootIndexEntry>>({});
  const [glossState, setGlossState] = useState<{
    verseKey: string;
    glosses: WordGloss[];
  }>({ verseKey: "", glosses: [] });
  const [playingWordAudio, setPlayingWordAudio] = useState(false);

  const wordAudioRef = useRef<HTMLAudioElement | null>(null);

  // Lock background scroll while sheet is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Load offline per-Surah morphology + global roots index
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadSurahMorphology(selection.surahId), loadRootsIndex()]).then(
      ([morph, roots]) => {
        if (!cancelled) {
          setMorphState({ surahId: selection.surahId, data: morph });
          setRootsIndex(roots);
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [selection.surahId]);

  // Load optional online word-by-word translation & transliteration
  useEffect(() => {
    let cancelled = false;
    loadVerseWordGlosses(selection.verseKey).then((glosses) => {
      if (!cancelled) {
        setGlossState({ verseKey: selection.verseKey, glosses });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selection.verseKey]);

  const morphRecord = useMemo(() => {
    if (!token || token.wordPosition === null) return null;
    if (morphState.surahId !== selection.surahId) return null;
    return morphState.data[`${selection.ayahNumber}:${token.wordPosition}`] ?? null;
  }, [token, morphState, selection.surahId, selection.ayahNumber]);

  const wordGloss = useMemo(() => {
    if (!token || token.wordPosition === null) return null;
    if (glossState.verseKey !== selection.verseKey) return null;
    return glossState.glosses.find((g) => g.position === token.wordPosition) ?? null;
  }, [token, glossState, selection.verseKey]);

  const signs = useMemo(
    () => (token ? analyzeArabicSigns(token.text) : []),
    [token]
  );

  const segments = useMemo(
    () =>
      morphRecord
        ? morphRecord.s.map(([form, pos, feat]) => explainSegmentGerman(form, pos, feat))
        : [],
    [morphRecord]
  );

  const root = morphRecord?.r;
  const rootInfo = root ? rootsIndex[root] : undefined;
  const rootMeaning = getRootMeaningDe(root);

  const chapter = getChapterMeta(selection.surahId);
  const isBookmarked = bookmarks.some((b) => b.verseKey === selection.verseKey);

  const handlePlaySingleWord = () => {
    if (!token || token.wordPosition === null) return;
    const url =
      wordGloss?.audioUrl ||
      buildWordAudioUrl(selection.surahId, selection.ayahNumber, token.wordPosition);
    if (!wordAudioRef.current) {
      wordAudioRef.current = new Audio();
    }
    const audio = wordAudioRef.current;
    audio.pause();
    audio.src = url;
    setPlayingWordAudio(true);
    audio.onended = () => setPlayingWordAudio(false);
    audio.onerror = () => setPlayingWordAudio(false);
    void audio.play().catch(() => setPlayingWordAudio(false));
  };

  const stepToken = (delta: number) => {
    const nextIdx = safeIdx + delta;
    if (nextIdx < 0 || nextIdx >= tokens.length) return;
    onChangeSelection({ ...selection, tokenIndex: nextIdx });
  };

  const jumpToExample = (verseKey: string) => {
    const [s, a] = verseKey.split(":").map(Number);
    if (!s || !a) return;
    navigateTo(s, a);
    onChangeSelection(null);
  };

  if (!token) return null;

  return (
    <div
      id="word-inspector-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Wortanalyse ${selection.verseKey}`}
      onClick={() => onChangeSelection(null)}
      className="fixed inset-0 z-50 flex justify-end"
      style={{
        backgroundColor: "rgba(0, 0, 0, 0.36)",
        backdropFilter: "blur(2px)",
        WebkitBackdropFilter: "blur(2px)",
      }}
    >
      <aside
        id="word-inspector-drawer"
        onClick={(e) => e.stopPropagation()}
        className="flex h-[100dvh] w-full max-w-full flex-col bg-[var(--bg)] sm:max-w-md sm:border-l sm:border-[var(--border-strong)]"
        style={{
          boxShadow: "var(--shadow-lg)",
          paddingTop: "env(safe-area-inset-top, 0px)",
        }}
      >
        {/* Header with Prev/Next Word Stepping (RTL-aware order: Next word on left, Prev on right) */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="text-[10px] font-medium tracking-[0.12em] uppercase text-[var(--text-subtle)]">
              {token.isSignOnly ? "Zeichen-Erklärung" : "Wort & Wurzel"} · {chapter.nameSimple} {selection.verseKey}
            </div>
            <div className="truncate text-xs text-[var(--text-muted)]">
              {token.wordPosition
                ? `Wort ${token.wordPosition} · Position ${safeIdx + 1}/${tokens.length}`
                : `Pausen-/Mushaf-Zeichen`}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              id="word-next-btn"
              type="button"
              disabled={safeIdx >= tokens.length - 1}
              onClick={() => stepToken(1)}
              title="Nächstes Wort (RTL links)"
              aria-label="Nächstes Wort"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] disabled:opacity-25"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              id="word-prev-btn"
              type="button"
              disabled={safeIdx <= 0}
              onClick={() => stepToken(-1)}
              title="Vorheriges Wort (RTL rechts)"
              aria-label="Vorheriges Wort"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] disabled:opacity-25"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              id="word-inspector-close-btn"
              type="button"
              onClick={() => onChangeSelection(null)}
              aria-label="Wortanalyse schließen"
              className="ml-1 flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div
          className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-5 sm:px-5"
          style={{
            paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))",
          }}
        >
          {/* 1. Hero Arabic Word Card */}
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-5 py-6 text-center">
            <div
              dir="rtl"
              lang="ar"
              className="quran-arabic text-[44px] leading-[1.85] text-[var(--text)]"
            >
              {token.text}
            </div>

            {wordGloss?.transliteration && (
              <div className="mt-1 text-xs font-medium tracking-wide text-[var(--text-subtle)]">
                {wordGloss.transliteration}
              </div>
            )}

            {wordGloss?.translation && (
              <div className="mt-1.5 text-sm font-medium text-[var(--text)]">
                {wordGloss.translation}
              </div>
            )}

            {token.wordPosition !== null && (
              <div className="mt-4 flex justify-center">
                <button
                  id="word-play-audio-btn"
                  type="button"
                  onClick={handlePlaySingleWord}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3.5 py-1 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)]"
                >
                  <Volume2 className={`h-3.5 w-3.5 ${playingWordAudio ? "animate-subtle-pulse" : ""}`} />
                  <span>{playingWordAudio ? "Spricht..." : "Wort anhören"}</span>
                </button>
              </div>
            )}
          </section>

          {/* 2. Arabic Root (جِذْر) & Word Family */}
          {root && (
            <section
              id="word-root-section"
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold tracking-[0.12em] uppercase text-[var(--text-subtle)]">
                  Arabische Wurzel · جِذْر
                </span>
                {rootInfo && (
                  <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
                    {rootInfo.c}× im Koran
                  </span>
                )}
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-3">
                <div
                  dir="rtl"
                  lang="ar"
                  className="quran-arabic-compact text-3xl font-normal text-[var(--text)]"
                >
                  {formatRootLetters(root)}
                </div>
                {morphRecord?.l && (
                  <div className="text-right">
                    <span className="block text-[10px] uppercase tracking-wider text-[var(--text-subtle)]">
                      Grundform (Lemma)
                    </span>
                    <span
                      dir="rtl"
                      lang="ar"
                      className="quran-arabic-compact text-lg text-[var(--text-muted)]"
                    >
                      {morphRecord.l}
                    </span>
                  </div>
                )}
              </div>

              {rootMeaning ? (
                <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                  {rootMeaning}
                </p>
              ) : (
                <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                  Diese {root.length}-buchstabige arabische Wurzel bildet das Bedeutungsfeld für alle untenstehenden verwandten Wörter im Koran.
                </p>
              )}

              {/* Related words (Word Family) */}
              {rootInfo && rootInfo.l.length > 0 && (
                <div className="mt-4 border-t border-[var(--border)] pt-3">
                  <div className="mb-2 text-[10px] font-semibold tracking-[0.1em] uppercase text-[var(--text-subtle)]">
                    Verwandte Wörter derselben Wurzel
                  </div>
                  <div className="flex flex-wrap gap-1.5" dir="rtl">
                    {rootInfo.l.map((lem) => (
                      <span
                        key={lem}
                        lang="ar"
                        className="quran-arabic-compact rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 text-sm text-[var(--text)]"
                      >
                        {lem}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Sample verses with the same root */}
              {rootInfo && rootInfo.e.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] text-[var(--text-subtle)]">
                    Beispiele:
                  </span>
                  {rootInfo.e.map((vk) => (
                    <button
                      key={vk}
                      type="button"
                      onClick={() => jumpToExample(vk)}
                      className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
                    >
                      {vk}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 3. Morphological Breakdown (Prefix + Stem + Suffix & Grammar) */}
          {segments.length > 0 && (
            <section
              id="word-morphology-section"
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
            >
              <div className="mb-3 text-[10px] font-semibold tracking-[0.12em] uppercase text-[var(--text-subtle)]">
                Wortaufbau &amp; Grammatik
              </div>

              <div className="divide-y divide-[var(--border)]">
                {segments.map((seg, i) => (
                  <div
                    key={`${seg.form}-${i}`}
                    className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-subtle)]">
                          {seg.role}
                        </span>
                        <span className="text-xs font-medium text-[var(--text)]">
                          {seg.posLabel}
                        </span>
                      </div>

                      {seg.tags.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {seg.tags.map((t) => (
                            <span
                              key={t}
                              className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      )}

                      {seg.verbFormNote && (
                        <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-subtle)]">
                          {seg.verbFormNote}
                        </p>
                      )}
                    </div>

                    <span
                      dir="rtl"
                      lang="ar"
                      className="quran-arabic-compact shrink-0 text-2xl text-[var(--text)]"
                    >
                      {seg.form}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 4. Used Arabic Signs, Harakat, Tajweed & Waqf Marks */}
          <section
            id="word-signs-section"
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-[0.12em] uppercase text-[var(--text-subtle)]">
                Benutzte Zeichen &amp; Diakritika
              </span>
              <span className="text-[11px] tabular-nums text-[var(--text-subtle)]">
                {signs.length}
              </span>
            </div>

            {signs.length === 0 ? (
              <p className="text-xs text-[var(--text-subtle)]">
                Keine besonderen Diakritika oder Pausenzeichen in diesem Wort.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {signs.map((sign) => (
                  <div
                    key={sign.codePoint}
                    className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div
                      dir="rtl"
                      lang="ar"
                      className={`quran-arabic-compact flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface)] text-2xl leading-none text-[var(--text)] ${
                        sign.category === "Pausenzeichen (Waqf)" ? "pt-3" : ""
                      }`}
                    >
                      {sign.symbol}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-1.5">
                        <span className="text-xs font-semibold text-[var(--text)]">
                          {sign.nameDe}
                        </span>
                        <span
                          lang="ar"
                          className="quran-arabic-compact text-xs text-[var(--text-subtle)]"
                        >
                          {sign.nameAr}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                        {sign.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 5. Quick Ayah Actions Footer (keeps Play / Loop / Tafsir / Bookmark 1 tap away) */}
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2">
            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                onClick={() => {
                  playAyah(selection.surahId, selection.ayahNumber, { loop: "1x" });
                  onChangeSelection(null);
                }}
                className="flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-elevated)]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Play</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playAyah(selection.surahId, selection.ayahNumber, { loop: "inf" });
                  onChangeSelection(null);
                }}
                className="flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-elevated)]"
              >
                <Repeat className="h-3.5 w-3.5" />
                <span>Loop</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  openTafsir(selection.verseKey);
                  onChangeSelection(null);
                }}
                className="flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-elevated)]"
              >
                <BookOpenText className="h-3.5 w-3.5" />
                <span>Tafsir</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  toggleBookmark({
                    verseKey: selection.verseKey,
                    surahId: selection.surahId,
                    ayahNumber: selection.ayahNumber,
                    surahName: chapter.nameSimple,
                    snippet:
                      selection.verse.translation.slice(0, 72) ||
                      selection.verse.textUthmani.slice(0, 48),
                  });
                }}
                className="flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-elevated)]"
              >
                <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? "fill-current" : ""}`} />
                <span>{isBookmarked ? "Gemerkt" : "Merken"}</span>
              </button>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
