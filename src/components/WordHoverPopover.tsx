"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Volume2,
  X,
} from "lucide-react";
import {
  analyzeArabicSigns,
  buildWordAudioUrl,
  explainSegmentGerman,
  formatRootLetters,
  getCachedRootsIndexSync,
  getCachedSurahMorphologySync,
  getCachedVerseWordGlossesSync,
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
import type { ReadingMode, VerseData } from "@/types/quran";

export interface WordHoverTarget {
  surahId: number;
  ayahNumber: number;
  verseKey: string;
  verse: VerseData;
  tokenIndex: number;
  anchorRect: DOMRect;
  pinned: boolean;
  mode: ReadingMode;
}

interface WordHoverPopoverProps {
  target: WordHoverTarget | null;
  onChangeTarget: (next: WordHoverTarget | null) => void;
  onClose: () => void;
  onPopoverMouseEnter: () => void;
  onPopoverMouseLeave: () => void;
}

export function WordHoverPopover({
  target,
  onChangeTarget,
  onClose,
  onPopoverMouseEnter,
  onPopoverMouseLeave,
}: WordHoverPopoverProps) {
  if (!target) return null;
  return (
    <WordHoverCard
      target={target}
      onChangeTarget={onChangeTarget}
      onClose={onClose}
      onPopoverMouseEnter={onPopoverMouseEnter}
      onPopoverMouseLeave={onPopoverMouseLeave}
    />
  );
}

function shortSignName(nameDe: string): string {
  const idx = nameDe.indexOf(" (");
  return idx > 0 ? nameDe.slice(0, idx) : nameDe;
}

function WordHoverCard({
  target,
  onChangeTarget,
  onClose,
  onPopoverMouseEnter,
  onPopoverMouseLeave,
}: {
  target: WordHoverTarget;
  onChangeTarget: (next: WordHoverTarget | null) => void;
  onClose: () => void;
  onPopoverMouseEnter: () => void;
  onPopoverMouseLeave: () => void;
}) {
  const navigateTo = useQuranStore((s) => s.navigateTo);

  const tokens = useMemo(
    () => tokenizeUthmaniVerse(target.verse.textUthmani),
    [target.verse.textUthmani]
  );
  const safeIdx = Math.max(0, Math.min(tokens.length - 1, target.tokenIndex));
  const token = tokens[safeIdx];
  const wordInstanceKey = `${target.verseKey}:${safeIdx}`;

  // Synchronous L1 cache reads for 0ms flicker-free hover rendering
  const syncMorph = getCachedSurahMorphologySync(target.surahId);
  const syncRoots = getCachedRootsIndexSync();
  const syncGloss = getCachedVerseWordGlossesSync(target.verseKey);

  const [morphFetch, setMorphFetch] = useState<{
    surahId: number;
    data: Record<string, MorphWordRecord>;
  }>({ surahId: 0, data: {} });
  const [rootsFetch, setRootsFetch] = useState<Record<string, RootIndexEntry> | null>(
    null
  );
  const [glossFetch, setGlossFetch] = useState<{
    verseKey: string;
    glosses: WordGloss[];
  }>({ verseKey: "", glosses: [] });

  const [expandedForKey, setExpandedForKey] = useState<string | null>(null);
  const [playingWordAudio, setPlayingWordAudio] = useState(false);

  const expanded = expandedForKey === wordInstanceKey;
  const popoverRef = useRef<HTMLDivElement>(null);
  const wordAudioRef = useRef<HTMLAudioElement | null>(null);

  // Fallback async load if surah morphology or roots index was not yet cached
  useEffect(() => {
    if (syncMorph && syncRoots) return;
    let cancelled = false;
    Promise.all([loadSurahMorphology(target.surahId), loadRootsIndex()]).then(
      ([morph, roots]) => {
        if (!cancelled) {
          setMorphFetch({ surahId: target.surahId, data: morph });
          setRootsFetch(roots);
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [target.surahId, syncMorph, syncRoots]);

  // Optional online word-by-word gloss & transliteration (graceful offline)
  useEffect(() => {
    if (syncGloss) return;
    let cancelled = false;
    loadVerseWordGlosses(target.verseKey).then((glosses) => {
      if (!cancelled) {
        setGlossFetch({ verseKey: target.verseKey, glosses });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [target.verseKey, syncGloss]);

  // Dismiss on outside tap/click or page scroll (inner card scroll does not bubble to window)
  useEffect(() => {
    const handleOutside = (e: PointerEvent) => {
      const el = popoverRef.current;
      if (el && !el.contains(e.target as Node)) {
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
  }, [onClose]);

  // Detach audio listeners on unmount
  useEffect(() => {
    return () => {
      if (wordAudioRef.current) {
        wordAudioRef.current.onended = null;
        wordAudioRef.current.onerror = null;
      }
    };
  }, []);

  const morphData =
    syncMorph ?? (morphFetch.surahId === target.surahId ? morphFetch.data : null);
  const rootsIndex = syncRoots ?? rootsFetch;
  const glossList =
    syncGloss ?? (glossFetch.verseKey === target.verseKey ? glossFetch.glosses : null);

  const morphRecord = useMemo(() => {
    if (!token || token.wordPosition === null || !morphData) return null;
    return morphData[`${target.ayahNumber}:${token.wordPosition}`] ?? null;
  }, [token, morphData, target.ayahNumber]);

  const wordGloss = useMemo(() => {
    if (!token || token.wordPosition === null || !glossList) return null;
    return glossList.find((g) => g.position === token.wordPosition) ?? null;
  }, [token, glossList]);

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
  const rootInfo = root && rootsIndex ? rootsIndex[root] : undefined;
  const rootMeaning = getRootMeaningDe(root);

  const hasExpandableDetails =
    signs.length > 0 ||
    segments.length > 0 ||
    (!!rootInfo && (rootInfo.l.length > 0 || rootInfo.e.length > 0));

  // Initial synchronous best-estimate coordinates before paint
  const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
  const vh = typeof window !== "undefined" ? window.innerHeight : 768;
  const estWidth = Math.min(320, vw - 24);
  const estHeight = 200;
  const initialLeft = Math.max(
    12,
    Math.min(
      vw - estWidth - 12,
      target.anchorRect.left + target.anchorRect.width / 2 - estWidth / 2
    )
  );
  const preferAbove = target.anchorRect.top - 64 >= estHeight + 8;
  const initialTop = Math.max(
    60,
    Math.min(
      vh - estHeight - 12,
      preferAbove ? target.anchorRect.top - estHeight - 8 : target.anchorRect.bottom + 8
    )
  );

  // Exact pixel-accurate viewport clamping before browser paint (including when accordion expands)
  useLayoutEffect(() => {
    const el = popoverRef.current;
    if (!el) return;

    const winW = window.innerWidth;
    const winH = window.innerHeight;
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    const gap = 8;
    const minTop = 60;
    const margin = 12;

    const centerX = target.anchorRect.left + target.anchorRect.width / 2;
    const left = Math.max(margin, Math.min(winW - width - margin, centerX - width / 2));

    const spaceAbove = target.anchorRect.top - minTop;
    const spaceBelow = winH - target.anchorRect.bottom - margin;

    let top: number;
    if (spaceAbove >= height + gap) {
      top = target.anchorRect.top - height - gap;
    } else if (spaceBelow >= height + gap) {
      top = target.anchorRect.bottom + gap;
    } else if (spaceBelow >= spaceAbove) {
      top = Math.min(winH - height - margin, target.anchorRect.bottom + gap);
    } else {
      top = Math.max(minTop, target.anchorRect.top - height - gap);
    }
    top = Math.max(minTop, Math.min(winH - height - margin, top));

    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }, [target.anchorRect, wordInstanceKey, expanded, root, wordGloss, signs.length, segments.length]);

  const handlePlaySingleWord = () => {
    if (!token || token.wordPosition === null) return;
    const url =
      wordGloss?.audioUrl ||
      buildWordAudioUrl(target.surahId, target.ayahNumber, token.wordPosition);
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
    const nextTok = tokens[nextIdx];
    const tokenKey = nextTok.wordPosition
      ? `${target.verseKey}:${nextTok.wordPosition}`
      : `${target.verseKey}:sign-${nextIdx}`;
    const nextEl = document.querySelector<HTMLElement>(`[data-word-token="${tokenKey}"]`);
    const nextRect = nextEl ? nextEl.getBoundingClientRect() : target.anchorRect;

    onChangeTarget({
      ...target,
      tokenIndex: nextIdx,
      anchorRect: nextRect,
      pinned: true,
    });
  };

  const toggleExpanded = () => {
    const willExpand = !expanded;
    setExpandedForKey(willExpand ? wordInstanceKey : null);
    if (willExpand && !target.pinned) {
      onChangeTarget({ ...target, pinned: true });
    }
  };

  const jumpToExample = (verseKey: string) => {
    const [s, a] = verseKey.split(":").map(Number);
    if (!s || !a) return;
    navigateTo(s, a);
    onClose();
  };

  if (!token) return null;

  return (
    <div
      id="word-hover-popover"
      ref={popoverRef}
      role="dialog"
      aria-modal="false"
      aria-label={`Wortanalyse ${target.verseKey}`}
      data-pinned={target.pinned ? "true" : "false"}
      onMouseEnter={onPopoverMouseEnter}
      onMouseLeave={onPopoverMouseLeave}
      onClick={(e) => e.stopPropagation()}
      className="fixed z-40 w-[min(320px,calc(100vw-24px))] rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] text-[var(--text)]"
      style={{
        left: `${Math.round(initialLeft)}px`,
        top: `${Math.round(initialTop)}px`,
        boxShadow: "var(--shadow-md)",
      }}
    >
      {/* Compact Header Row: Arabic Word + Transliteration/Gloss + Audio + Prev/Next + Close */}
      <div className="flex items-start justify-between gap-2 px-3.5 pt-3 pb-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span
              dir="rtl"
              lang="ar"
              className="quran-arabic-compact text-[26px] leading-[1.3] font-normal text-[var(--text)]"
            >
              {token.text}
            </span>
            {wordGloss?.transliteration && (
              <span className="truncate text-[11px] font-medium text-[var(--text-subtle)]">
                {wordGloss.transliteration}
              </span>
            )}
          </div>

          {wordGloss?.translation ? (
            <p className="mt-0.5 truncate text-xs font-medium text-[var(--text-muted)]">
              {wordGloss.translation}
            </p>
          ) : (
            <p className="mt-0.5 text-[10.5px] tabular-nums text-[var(--text-subtle)]">
              {token.isSignOnly
                ? `Mushaf-Zeichen · ${target.verseKey}`
                : `${target.verseKey} · Wort ${token.wordPosition}/${tokens.filter((t) => !t.isSignOnly).length}`}
            </p>
          )}
        </div>

        {/* Crisp Action Controls */}
        <div className="flex shrink-0 items-center gap-0.5 pt-0.5">
          {token.wordPosition !== null && (
            <button
              id="word-play-audio-btn"
              type="button"
              onClick={handlePlaySingleWord}
              title="Wort anhören"
              aria-label="Wort anhören"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
            >
              <Volume2
                className={`h-3.5 w-3.5 ${playingWordAudio ? "animate-subtle-pulse text-[var(--text)]" : ""}`}
              />
            </button>
          )}

          <button
            id="word-next-btn"
            type="button"
            disabled={safeIdx >= tokens.length - 1}
            onClick={() => stepToken(1)}
            title="Nächstes Wort (RTL)"
            aria-label="Nächstes Wort"
            className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] disabled:opacity-25"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          <button
            id="word-prev-btn"
            type="button"
            disabled={safeIdx <= 0}
            onClick={() => stepToken(-1)}
            title="Vorheriges Wort (RTL)"
            aria-label="Vorheriges Wort"
            className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] disabled:opacity-25"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          {target.pinned && (
            <button
              id="word-popover-close-btn"
              type="button"
              onClick={onClose}
              title="Schließen"
              aria-label="Wort-Popover schließen"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Compact Core Body */}
      <div className="space-y-2 px-3.5 pb-2.5">
        {/* Arabic Root (جِذْر) Block */}
        {root && (
          <div
            id="word-root-section"
            className="rounded-xl bg-[var(--surface)] px-3 py-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span
                  lang="ar"
                  className="quran-arabic-compact text-[11px] text-[var(--text-subtle)]"
                >
                  جِذْر
                </span>
                <span
                  dir="rtl"
                  lang="ar"
                  className="quran-arabic-compact text-[19px] leading-tight text-[var(--text)]"
                >
                  {formatRootLetters(root)}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-subtle)]">
                {morphRecord?.l && (
                  <span
                    dir="rtl"
                    lang="ar"
                    className="quran-arabic-compact text-[14px] text-[var(--text-muted)]"
                    title="Grundform (Lemma)"
                  >
                    {morphRecord.l}
                  </span>
                )}
                {rootInfo && (
                  <span className="rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
                    {rootInfo.c}×
                  </span>
                )}
              </div>
            </div>

            <p className="mt-1 text-[11.5px] leading-snug text-[var(--text-muted)]">
              {rootMeaning ??
                `${root.length}-buchstabige arabische Wurzel im Koran.`}
            </p>
          </div>
        )}

        {/* Standalone Waqf / Mushaf Sign Explanation */}
        {token.isSignOnly && signs.length > 0 && (
          <div className="rounded-xl bg-[var(--surface)] px-3 py-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text)]">
                {signs[0].nameDe}
              </span>
              <span
                lang="ar"
                className="quran-arabic-compact text-xs text-[var(--text-subtle)]"
              >
                {signs[0].nameAr}
              </span>
            </div>
            <p className="mt-1 text-[11.5px] leading-snug text-[var(--text-muted)]">
              {signs[0].description}
            </p>
          </div>
        )}

        {/* Compact Inline Chips: Morphology Summary + Unicode Signs/Diacritics */}
        {(segments.length > 0 || (!token.isSignOnly && signs.length > 0)) && (
          <div className="flex flex-wrap gap-1">
            {segments.map((seg, i) => (
              <span
                key={`seg-${i}-${seg.posLabel}`}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[10.5px] text-[var(--text-muted)]"
              >
                <span className="font-medium text-[var(--text)]">{seg.posLabel}</span>
                {seg.tags[0] && (
                  <span className="text-[var(--text-subtle)]">· {seg.tags[0]}</span>
                )}
              </span>
            ))}

            {!token.isSignOnly &&
              signs.slice(0, 5).map((sign) => (
                <span
                  key={sign.codePoint}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10.5px] text-[var(--text-muted)]"
                  title={`${sign.nameDe}: ${sign.description}`}
                >
                  <span
                    dir="rtl"
                    lang="ar"
                    className="quran-arabic-compact text-xs leading-none text-[var(--text)]"
                  >
                    {sign.symbol}
                  </span>
                  <span>{shortSignName(sign.nameDe)}</span>
                </span>
              ))}

            {!token.isSignOnly && signs.length > 5 && (
              <span className="inline-flex items-center rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] tabular-nums text-[var(--text-subtle)]">
                +{signs.length - 5}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Expandable Inline Accordion inside the SAME Compact Floating Card */}
      {hasExpandableDetails && (
        <div className="border-t border-[var(--border)]">
          <button
            id="word-accordion-toggle"
            type="button"
            onClick={toggleExpanded}
            aria-expanded={expanded}
            className="flex w-full items-center justify-between px-3.5 py-2 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] rounded-b-2xl"
          >
            <span>{expanded ? "Weniger" : "Zeichen & Wortfamilie"}</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {expanded && (
            <div className="max-h-[44vh] space-y-3 overflow-y-auto overscroll-contain border-t border-[var(--border)] px-3.5 py-3">
              {/* Derived Word Family Lemmas & Example Verses */}
              {rootInfo && (rootInfo.l.length > 0 || rootInfo.e.length > 0) && (
                <div className="space-y-2">
                  {rootInfo.l.length > 0 && (
                    <div>
                      <div className="mb-1 text-[10px] font-semibold tracking-[0.08em] uppercase text-[var(--text-subtle)]">
                        Wortfamilie
                      </div>
                      <div className="flex flex-wrap gap-1" dir="rtl">
                        {rootInfo.l.map((lem) => (
                          <span
                            key={lem}
                            lang="ar"
                            className="quran-arabic-compact rounded-full border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-sm text-[var(--text)]"
                          >
                            {lem}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {rootInfo.e.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] text-[var(--text-subtle)]">
                        Beispiele:
                      </span>
                      {rootInfo.e.map((vk) => (
                        <button
                          key={vk}
                          type="button"
                          onClick={() => jumpToExample(vk)}
                          className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10.5px] font-medium tabular-nums text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
                        >
                          {vk}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Detailed Morphology Segments */}
              {segments.length > 0 && (
                <div id="word-morphology-section">
                  <div className="mb-1.5 text-[10px] font-semibold tracking-[0.08em] uppercase text-[var(--text-subtle)]">
                    Wortaufbau
                  </div>
                  <div className="divide-y divide-[var(--border)]">
                    {segments.map((seg, i) => (
                      <div
                        key={`${seg.form}-${i}`}
                        className="flex items-start justify-between gap-2 py-1.5 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="rounded bg-[var(--surface)] px-1.5 py-0.5 text-[9.5px] font-medium text-[var(--text-subtle)]">
                              {seg.role}
                            </span>
                            <span className="text-[11px] font-medium text-[var(--text)]">
                              {seg.posLabel}
                            </span>
                          </div>
                          {seg.tags.length > 0 && (
                            <p className="mt-0.5 text-[10.5px] text-[var(--text-muted)]">
                              {seg.tags.join(" · ")}
                            </p>
                          )}
                          {seg.verbFormNote && (
                            <p className="mt-0.5 text-[10.5px] leading-snug text-[var(--text-subtle)]">
                              {seg.verbFormNote}
                            </p>
                          )}
                        </div>
                        <span
                          dir="rtl"
                          lang="ar"
                          className="quran-arabic-compact shrink-0 text-lg text-[var(--text)]"
                        >
                          {seg.form}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Detailed German Sign Explanations */}
              {signs.length > 0 && (
                <div id="word-signs-section">
                  <div className="mb-1.5 text-[10px] font-semibold tracking-[0.08em] uppercase text-[var(--text-subtle)]">
                    Zeichen &amp; Diakritika ({signs.length})
                  </div>
                  <div className="divide-y divide-[var(--border)]">
                    {signs.map((sign) => (
                      <div
                        key={sign.codePoint}
                        className="flex items-start gap-2.5 py-1.5 first:pt-0 last:pb-0"
                      >
                        <div
                          dir="rtl"
                          lang="ar"
                          className={`quran-arabic-compact flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--surface)] text-lg leading-none text-[var(--text)] ${
                            sign.category === "Pausenzeichen (Waqf)" ? "pt-2" : ""
                          }`}
                        >
                          {sign.symbol}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-1.5">
                            <span className="text-[11px] font-semibold text-[var(--text)]">
                              {sign.nameDe}
                            </span>
                            <span
                              lang="ar"
                              className="quran-arabic-compact text-[11px] text-[var(--text-subtle)]"
                            >
                              {sign.nameAr}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[10.5px] leading-snug text-[var(--text-muted)]">
                            {sign.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
