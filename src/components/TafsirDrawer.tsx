"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { getChapterMeta, TAFSIRS } from "@/data/quranMetadata";
import { triggerHapticTick } from "@/lib/haptics";
import { loadTafsir } from "@/lib/quranService";
import { useQuranStore } from "@/store/useQuranStore";
import type { SurahData, TafsirData } from "@/types/quran";

function sanitizeTafsirHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\son\w+='[^']*'/gi, "")
    .replace(/javascript:/gi, "");
}

interface TafsirDrawerProps {
  surahData: SurahData | null;
}

export function TafsirDrawer({ surahData }: TafsirDrawerProps) {
  const tafsirVerseKey = useQuranStore((s) => s.tafsirVerseKey);
  const tafsirId = useQuranStore((s) => s.tafsirId);
  const closeTafsir = useQuranStore((s) => s.closeTafsir);
  const openTafsir = useQuranStore((s) => s.openTafsir);
  const setTafsirId = useQuranStore((s) => s.setTafsirId);

  const [fetchState, setFetchState] = useState<{
    key: string;
    data: TafsirData | null;
    error: string | null;
  }>({ key: "", data: null, error: null });
  const [dragX, setDragX] = useState(0);
  const touchRef = useRef<{ x: number; y: number; locked: "h" | "v" | null } | null>(null);

  const parsed = useMemo(() => {
    if (!tafsirVerseKey) return null;
    const [s, a] = tafsirVerseKey.split(":").map(Number);
    if (!s || !a) return null;
    return { surahId: s, ayahNumber: a, chapter: getChapterMeta(s) };
  }, [tafsirVerseKey]);

  const verseContext = useMemo(() => {
    if (!tafsirVerseKey || !surahData) return null;
    return surahData.verses.find((v) => v.verseKey === tafsirVerseKey) ?? null;
  }, [tafsirVerseKey, surahData]);

  const requestKey = tafsirVerseKey ? `${tafsirVerseKey}:${tafsirId}` : "";

  useEffect(() => {
    if (!tafsirVerseKey) return;
    let cancelled = false;
    const key = `${tafsirVerseKey}:${tafsirId}`;

    loadTafsir(tafsirVerseKey, tafsirId)
      .then((res) => {
        if (!cancelled) {
          setFetchState({ key, data: res, error: null });
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setFetchState({
            key,
            data: null,
            error: err instanceof Error ? err.message : "Could not load tafsir",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [tafsirVerseKey, tafsirId]);

  // Lock background page scroll while Tafsir drawer is open
  useEffect(() => {
    if (!tafsirVerseKey) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [tafsirVerseKey]);

  const loading = !!requestKey && fetchState.key !== requestKey;
  const data = fetchState.key === requestKey ? fetchState.data : null;
  const error = fetchState.key === requestKey ? fetchState.error : null;

  if (!tafsirVerseKey || !parsed) return null;

  const activeTafsirMeta = TAFSIRS.find((t) => t.id === tafsirId) ?? TAFSIRS[0];
  const isArabicTafsir = activeTafsirMeta.language === "ar";
  const hasPrev = parsed.ayahNumber > 1;
  const hasNext = parsed.ayahNumber < parsed.chapter.versesCount;

  return (
    <div
      id="tafsir-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Tafsir for ${tafsirVerseKey}`}
      onClick={closeTafsir}
      className="fixed inset-0 z-50 flex justify-end"
      style={{
        backgroundColor: "rgba(0, 0, 0, 0.32)",
        backdropFilter: "blur(2px)",
        WebkitBackdropFilter: "blur(2px)",
      }}
    >
      <aside
        id="tafsir-drawer"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (!t) return;
          touchRef.current = { x: t.clientX, y: t.clientY, locked: null };
        }}
        onTouchMove={(e) => {
          const start = touchRef.current;
          const t = e.touches[0];
          if (!start || !t) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (!start.locked) {
            if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
              start.locked = "v";
              return;
            }
            if (dx > 18 && dx > Math.abs(dy) * 1.6) {
              start.locked = "h";
            } else {
              return;
            }
          }
          if (start.locked === "h") {
            setDragX(Math.max(0, Math.min(220, dx * 0.82)));
          }
        }}
        onTouchEnd={() => {
          const start = touchRef.current;
          touchRef.current = null;
          if (start?.locked === "h" && dragX > 88) {
            triggerHapticTick(6);
            setDragX(0);
            closeTafsir();
            return;
          }
          setDragX(0);
        }}
        onTouchCancel={() => {
          touchRef.current = null;
          setDragX(0);
        }}
        className="flex h-[100dvh] w-full max-w-full flex-col bg-[var(--bg)] sm:max-w-xl sm:border-l sm:border-[var(--border-strong)]"
        style={{
          boxShadow: "var(--shadow-lg)",
          paddingTop: "env(safe-area-inset-top, 0px)",
          transform: dragX > 0 ? `translate3d(${dragX}px, 0, 0)` : undefined,
          transition: dragX > 0 ? "none" : "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-3.5">
          <div className="min-w-0">
            <div className="text-[11px] font-medium tracking-[0.12em] uppercase text-[var(--text-subtle)]">
              Tafsir · {parsed.chapter.nameSimple} {tafsirVerseKey}
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <select
                id="tafsir-source-select"
                aria-label="Select Tafsir source"
                value={tafsirId}
                onChange={(e) => setTafsirId(Number(e.target.value))}
                className="cursor-pointer rounded-md bg-transparent text-sm font-semibold text-[var(--text)] focus:outline-none"
              >
                {TAFSIRS.map((t) => (
                  <option
                    key={t.id}
                    value={t.id}
                    style={{
                      backgroundColor: "var(--surface-elevated)",
                      color: "var(--text)",
                    }}
                  >
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={() => openTafsir(`${parsed.surahId}:${parsed.ayahNumber - 1}`)}
              title="Previous Ayah Tafsir"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!hasNext}
              onClick={() => openTafsir(`${parsed.surahId}:${parsed.ayahNumber + 1}`)}
              title="Next Ayah Tafsir"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              id="tafsir-close-btn"
              type="button"
              onClick={closeTafsir}
              aria-label="Close Tafsir drawer"
              className="ml-1 flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div
          className="flex-1 overflow-y-auto overscroll-contain px-5 py-6 sm:px-7"
          style={{
            paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))",
          }}
        >
          {verseContext && (
            <div className="mb-6 border-b border-[var(--border)] pb-5">
              <p
                dir="rtl"
                lang="ar"
                className="quran-arabic text-right text-2xl text-[var(--text)]"
              >
                {verseContext.textUthmani}
              </p>
              {verseContext.translation && (
                <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
                  {verseContext.translation}
                </p>
              )}
            </div>
          )}

          {loading && (
            <div className="space-y-3 py-4" aria-busy="true">
              <div className="h-4 w-3/4 rounded bg-[var(--surface)] animate-subtle-pulse" />
              <div className="h-4 w-full rounded bg-[var(--surface)] animate-subtle-pulse" />
              <div className="h-4 w-5/6 rounded bg-[var(--surface)] animate-subtle-pulse" />
              <div className="h-4 w-2/3 rounded bg-[var(--surface)] animate-subtle-pulse" />
            </div>
          )}

          {error && !loading && (
            <p className="py-6 text-sm text-[var(--text-muted)]">
              {error}. Offline Tafsir is pre-cached for Surahs 1, 18, and 67 and all previously visited ayahs.
            </p>
          )}

          {!loading && !error && data && (
            <div
              dir={isArabicTafsir ? "rtl" : "ltr"}
              lang={isArabicTafsir ? "ar" : "en"}
              className={`tafsir-prose ${isArabicTafsir ? "quran-arabic text-xl" : ""}`}
              dangerouslySetInnerHTML={{ __html: sanitizeTafsirHtml(data.text) }}
            />
          )}
        </div>
      </aside>
    </div>
  );
}
