"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  BookOpen,
  CornerDownLeft,
  Eye,
  Headphones,
  Palette,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  CHAPTERS,
  getChapterMeta,
  JUZS,
  RECITERS,
  TRANSLATIONS,
} from "@/data/quranMetadata";
import { useQuranStore } from "@/store/useQuranStore";

interface PaletteItem {
  id: string;
  section: "Direct" | "Surahs" | "Juz" | "Bookmarks" | "Actions";
  title: string;
  subtitle?: string;
  arabic?: string;
  badge?: string;
  onSelect: () => void;
}

function fuzzyMatch(text: string, query: string): boolean {
  const hay = text.toLowerCase().replace(/[-'`\s]/g, "");
  const needle = query.toLowerCase().replace(/[-'`\s]/g, "");
  if (!needle) return true;
  if (hay.includes(needle)) return true;
  let i = 0;
  for (const ch of hay) {
    if (ch === needle[i]) i++;
    if (i === needle.length) return true;
  }
  return false;
}

export function QuickJumpModal() {
  const open = useQuranStore((s) => s.quickJumpOpen);
  if (!open) return null;
  return <QuickJumpDialog />;
}

function QuickJumpDialog() {
  const setQuickJumpOpen = useQuranStore((s) => s.setQuickJumpOpen);
  const setHifzDrawerOpen = useQuranStore((s) => s.setHifzDrawerOpen);
  const navigateTo = useQuranStore((s) => s.navigateTo);
  const navigateToPage = useQuranStore((s) => s.navigateToPage);
  const setMode = useQuranStore((s) => s.setMode);
  const bookmarks = useQuranStore((s) => s.bookmarks);
  const reciterId = useQuranStore((s) => s.reciterId);
  const setReciterId = useQuranStore((s) => s.setReciterId);
  const translationId = useQuranStore((s) => s.translationId);
  const setTranslationId = useQuranStore((s) => s.setTranslationId);
  const toggleTranslation = useQuranStore((s) => s.toggleTranslation);
  const showTranslation = useQuranStore((s) => s.showTranslation);
  const theme = useQuranStore((s) => s.theme);
  const setTheme = useQuranStore((s) => s.setTheme);
  const arabicFont = useQuranStore((s) => s.arabicFont);
  const setArabicFont = useQuranStore((s) => s.setArabicFont);

  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [subMenu, setSubMenu] = useState<null | "reciter" | "translation" | "font">(null);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim();

    // Submenu: Arabic calligraphy font selection
    if (subMenu === "font") {
      const fontOptions: Array<{
        id: "me-quran" | "amiri" | "hafs";
        title: string;
        subtitle: string;
        arabic: string;
      }> = [
        {
          id: "me-quran",
          title: "Me Quran (Traditioneller Mushaf)",
          subtitle: "Kräftige klassische Rohrfeder-Kalligrafie (Standard)",
          arabic: "بِسْمِ ٱللَّهِ",
        },
        {
          id: "amiri",
          title: "Amiri Quran (Klassisches Naskh)",
          subtitle: "Traditioneller Kairo-/Bulaq-Buchdruck",
          arabic: "بِسْمِ ٱللَّهِ",
        },
        {
          id: "hafs",
          title: "KFGQPC Uthmani Hafs",
          subtitle: "Feine moderne Madinah-Digital-Schrift",
          arabic: "بِسْمِ ٱللَّهِ",
        },
      ];
      return fontOptions
        .filter((f) => !q || fuzzyMatch(`${f.title} ${f.subtitle}`, q))
        .map((f) => ({
          id: `font-${f.id}`,
          section: "Actions",
          title: f.title,
          subtitle: f.subtitle,
          arabic: f.arabic,
          badge: f.id === arabicFont ? "Active" : undefined,
          onSelect: () => {
            setArabicFont(f.id);
            setQuickJumpOpen(false);
          },
        }));
    }

    // Submenu: Reciter selection
    if (subMenu === "reciter") {
      return RECITERS.filter((r) => !q || fuzzyMatch(`${r.name} ${r.style ?? ""}`, q)).map((r) => ({
        id: `reciter-${r.id}`,
        section: "Actions",
        title: r.name,
        subtitle: r.style ?? "Murattal",
        badge: r.id === reciterId ? "Active" : undefined,
        onSelect: () => {
          setReciterId(r.id);
          setQuickJumpOpen(false);
        },
      }));
    }

    // Submenu: Translation selection
    if (subMenu === "translation") {
      return TRANSLATIONS.filter((t) => !q || fuzzyMatch(`${t.name} ${t.author}`, q)).map((t) => ({
        id: `trans-${t.id}`,
        section: "Actions",
        title: t.name,
        subtitle: t.author,
        badge: t.id === translationId ? "Active" : undefined,
        onSelect: () => {
          setTranslationId(t.id);
          setQuickJumpOpen(false);
        },
      }));
    }

    const result: PaletteItem[] = [];

    // 1. Direct Mushaf Page jump: "p 562", "page 293", "seite 604", "s 1"
    const pageMatch = q.match(/^(?:p|page|seite|s)\s*(\d{1,3})$/i);
    if (pageMatch) {
      const pNum = Number(pageMatch[1]);
      if (pNum >= 1 && pNum <= 604) {
        const pageCh =
          CHAPTERS.find((c) => pNum >= c.pages[0] && pNum <= c.pages[1]) ?? CHAPTERS[0];
        result.push({
          id: `direct-page-${pNum}`,
          section: "Direct",
          title: `Mushaf Page ${pNum}`,
          subtitle: `${pageCh.nameSimple} · Open in Read mode`,
          arabic: pageCh.nameArabic,
          badge: "Page",
          onSelect: () => {
            setMode("read");
            navigateToPage(pNum);
            setQuickJumpOpen(false);
          },
        });
      }
    }

    // 1b. Direct Reference parsing: "67:1", "2:255", "18 10"
    const refMatch = q.match(/^(\d{1,3})\s*[:.\s]\s*(\d{1,3})$/);
    if (refMatch) {
      const sId = Number(refMatch[1]);
      const aNum = Number(refMatch[2]);
      if (sId >= 1 && sId <= 114) {
        const ch = getChapterMeta(sId);
        const clampedAyah = Math.max(1, Math.min(ch.versesCount, aNum));
        result.push({
          id: `direct-${sId}-${clampedAyah}`,
          section: "Direct",
          title: `${ch.nameSimple} ${sId}:${clampedAyah}`,
          subtitle: `${ch.translatedName} · Jump directly to Ayah ${clampedAyah}`,
          arabic: ch.nameArabic,
          badge: "Enter",
          onSelect: () => {
            navigateTo(sId, clampedAyah);
            setQuickJumpOpen(false);
          },
        });
      }
    }

    // 2. Juz parsing ("juz 29", "j 30", "30")
    const juzMatch = q.match(/^(?:juz|j)\s*(\d{1,2})$/i);
    if (juzMatch) {
      const jNum = Number(juzMatch[1]);
      const j = JUZS.find((item) => item.juzNumber === jNum);
      if (j) {
        const ch = getChapterMeta(j.startSurah);
        result.push({
          id: `juz-${j.juzNumber}`,
          section: "Juz",
          title: `Juz ${j.juzNumber}`,
          subtitle: `Starts at ${ch.nameSimple} ${j.startSurah}:${j.startAyah}`,
          arabic: ch.nameArabic,
          onSelect: () => {
            navigateTo(j.startSurah, j.startAyah);
            setQuickJumpOpen(false);
          },
        });
      }
    }

    // 3. Matching Bookmarks
    const matchingBookmarks = bookmarks
      .filter(
        (b) =>
          !q ||
          fuzzyMatch(`${b.surahName} ${b.verseKey} bookmark`, q)
      )
      .slice(0, q ? 4 : 3);

    for (const b of matchingBookmarks) {
      result.push({
        id: `bm-${b.verseKey}`,
        section: "Bookmarks",
        title: `${b.surahName} ${b.verseKey}`,
        subtitle: b.snippet || "Saved bookmark",
        badge: "Saved",
        onSelect: () => {
          navigateTo(b.surahId, b.ayahNumber);
          setQuickJumpOpen(false);
        },
      });
    }

    // 4. Matching Surahs (by number, English, translated name, or Arabic)
    const numericOnly = /^\d{1,3}$/.test(q) ? Number(q) : null;
    const surahMatches = CHAPTERS.filter((c) => {
      if (!q) return [1, 2, 18, 36, 55, 67, 112].includes(c.id);
      if (numericOnly !== null) {
        return c.id === numericOnly || String(c.id).startsWith(q);
      }
      return (
        c.nameArabic.includes(q) ||
        fuzzyMatch(`${c.id} ${c.nameSimple} ${c.translatedName}`, q)
      );
    })
      .sort((a, b) => {
        if (numericOnly !== null) {
          if (a.id === numericOnly) return -1;
          if (b.id === numericOnly) return 1;
        }
        return a.id - b.id;
      })
      .slice(0, q ? 12 : 7);

    for (const c of surahMatches) {
      result.push({
        id: `surah-${c.id}`,
        section: "Surahs",
        title: `${c.id}. ${c.nameSimple}`,
        subtitle: `${c.translatedName} · ${c.versesCount} ayahs · Juz ${c.juzStart}`,
        arabic: c.nameArabic,
        onSelect: () => {
          navigateTo(c.id, 1);
          setQuickJumpOpen(false);
        },
      });
    }

    // 5. Juz search when typing "juz"
    if (q.toLowerCase().startsWith("juz") && !juzMatch) {
      for (const j of JUZS.slice(0, 6)) {
        const ch = getChapterMeta(j.startSurah);
        result.push({
          id: `juz-list-${j.juzNumber}`,
          section: "Juz",
          title: `Juz ${j.juzNumber}`,
          subtitle: `${ch.nameSimple} ${j.startSurah}:${j.startAyah}`,
          onSelect: () => {
            navigateTo(j.startSurah, j.startAyah);
            setQuickJumpOpen(false);
          },
        });
      }
    }

    // 6. Quick Actions
    const activeReciter = RECITERS.find((r) => r.id === reciterId) ?? RECITERS[0];
    const activeTranslation = TRANSLATIONS.find((t) => t.id === translationId) ?? TRANSLATIONS[0];
    const activeFontLabel =
      arabicFont === "me-quran"
        ? "Me Quran (Traditioneller Mushaf)"
        : arabicFont === "amiri"
          ? "Amiri Quran (Klassisches Naskh)"
          : "KFGQPC Uthmani Hafs";
    const quickActions: PaletteItem[] = [
      {
        id: "action-hifz-plan",
        section: "Actions",
        title: "Sabaq · Sabqi · Manzil & Auswendig",
        subtitle: "Tagesplan & Hifz-Übersicht öffnen (H)",
        onSelect: () => {
          setQuickJumpOpen(false);
          setHifzDrawerOpen(true);
        },
      },
      {
        id: "action-arabic-font",
        section: "Actions",
        title: "Arabische Schriftart wechseln",
        subtitle: activeFontLabel,
        onSelect: () => {
          setSubMenu("font");
          setQuery("");
          setSelectedIdx(0);
        },
      },
      {
        id: "action-reciter",
        section: "Actions",
        title: "Switch Reciter",
        subtitle: activeReciter.name,
        onSelect: () => {
          setSubMenu("reciter");
          setQuery("");
          setSelectedIdx(0);
        },
      },
      {
        id: "action-translation-src",
        section: "Actions",
        title: "Switch Translation Edition",
        subtitle: activeTranslation.name,
        onSelect: () => {
          setSubMenu("translation");
          setQuery("");
          setSelectedIdx(0);
        },
      },
      {
        id: "action-toggle-trans",
        section: "Actions",
        title: showTranslation ? "Hide Translation" : "Show Translation",
        subtitle: "Shortcut: T",
        onSelect: () => {
          toggleTranslation();
          setQuickJumpOpen(false);
        },
      },
      {
        id: "action-theme-light",
        section: "Actions",
        title: "Theme: Light (Monochrome)",
        badge: theme === "light" ? "Active" : undefined,
        onSelect: () => {
          setTheme("light");
          setQuickJumpOpen(false);
        },
      },
      {
        id: "action-theme-sepia",
        section: "Actions",
        title: "Theme: Paper (Sepia)",
        badge: theme === "sepia" ? "Active" : undefined,
        onSelect: () => {
          setTheme("sepia");
          setQuickJumpOpen(false);
        },
      },
      {
        id: "action-theme-dark",
        section: "Actions",
        title: "Theme: Dark (Monochrome)",
        badge: theme === "dark" ? "Active" : undefined,
        onSelect: () => {
          setTheme("dark");
          setQuickJumpOpen(false);
        },
      },
    ];

    for (const act of quickActions) {
      if (!q || fuzzyMatch(`${act.title} ${act.subtitle ?? ""}`, q)) {
        result.push(act);
      }
    }

    return result;
  }, [
    query,
    subMenu,
    bookmarks,
    reciterId,
    translationId,
    showTranslation,
    theme,
    arabicFont,
    navigateTo,
    navigateToPage,
    setMode,
    setQuickJumpOpen,
    setHifzDrawerOpen,
    setReciterId,
    setTranslationId,
    toggleTranslation,
    setTheme,
    setArabicFont,
  ]);

  const safeSelectedIdx = Math.min(selectedIdx, Math.max(0, items.length - 1));

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      items[safeSelectedIdx]?.onSelect();
    } else if (e.key === "Backspace" && !query && subMenu) {
      setSubMenu(null);
      setSelectedIdx(0);
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (subMenu) {
        setSubMenu(null);
        setSelectedIdx(0);
      } else {
        setQuickJumpOpen(false);
      }
    }
  };

  const sectionIcon = (section: PaletteItem["section"], id: string) => {
    if (section === "Bookmarks") return <Bookmark className="h-3.5 w-3.5" />;
    if (section === "Direct") return <Sparkles className="h-3.5 w-3.5" />;
    if (id.includes("reciter")) return <Headphones className="h-3.5 w-3.5" />;
    if (id.includes("theme")) return <Palette className="h-3.5 w-3.5" />;
    if (id.includes("toggle-trans")) return <Eye className="h-3.5 w-3.5" />;
    return <BookOpen className="h-3.5 w-3.5" />;
  };

  return (
    <div
      id="quick-jump-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quick-Jump command palette"
      onClick={() => setQuickJumpOpen(false)}
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh] sm:pt-[15vh]"
      style={{
        backgroundColor: "rgba(0, 0, 0, 0.38)",
        backdropFilter: "blur(4px)",
        WebkitBackdropFilter: "blur(4px)",
      }}
    >
      <div
        id="quick-jump-dialog"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-elevated)]"
        style={{ boxShadow: "var(--shadow-lg)" }}
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-subtle)]" />
          {subMenu && (
            <button
              type="button"
              onClick={() => {
                setSubMenu(null);
                setSelectedIdx(0);
              }}
              className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              {subMenu === "reciter"
                ? "Reciter"
                : subMenu === "font"
                  ? "Schriftart"
                  : "Translation"}{" "}
              ×
            </button>
          )}
          <input
            id="quick-jump-input"
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            placeholder={
              subMenu === "reciter"
                ? "Filter reciters..."
                : subMenu === "translation"
                  ? "Filter translations..."
                  : "Surah, 67:1, 2:255, Juz 29, reciter, theme..."
            }
            className="w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setQuickJumpOpen(false)}
            aria-label="Close Quick-Jump"
            className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-subtle)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--text-subtle)]">
              No matching Surah, reference, or action. Try &ldquo;67:1&rdquo;, &ldquo;Kahf&rdquo;, or &ldquo;Juz 30&rdquo;.
            </p>
          ) : (
            items.map((item, idx) => {
              const showSectionHeader =
                idx === 0 || items[idx - 1]?.section !== item.section;
              const isActive = idx === safeSelectedIdx;

              return (
                <div key={item.id}>
                  {showSectionHeader && (
                    <div className="px-3 pt-2.5 pb-1 text-[10px] font-semibold tracking-[0.12em] uppercase text-[var(--text-subtle)]">
                      {item.section}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={item.onSelect}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors"
                    style={{
                      backgroundColor: isActive ? "var(--surface)" : "transparent",
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="text-[var(--text-subtle)]">
                        {sectionIcon(item.section, item.id)}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-[var(--text)]">
                          {item.title}
                        </div>
                        {item.subtitle && (
                          <div className="truncate text-xs text-[var(--text-subtle)]">
                            {item.subtitle}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {item.arabic && (
                        <span
                          className="quran-arabic-compact text-base text-[var(--text-muted)]"
                          lang="ar"
                        >
                          {item.arabic}
                        </span>
                      )}
                      {item.badge && (
                        <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                          {item.badge}
                        </span>
                      )}
                      {isActive && (
                        <CornerDownLeft className="h-3 w-3 text-[var(--text-subtle)]" />
                      )}
                    </div>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer hints */}
        <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-2 text-[11px] text-[var(--text-subtle)]">
          <span>↑↓ Navigate · Enter Select</span>
          <span>Esc Close</span>
        </div>
      </div>
    </div>
  );
}
