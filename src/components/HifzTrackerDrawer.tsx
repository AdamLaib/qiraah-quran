"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Edit3,
  Minus,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { CHAPTERS, getChapterMeta, getSurahsForJuz, JUZS } from "@/data/quranMetadata";
import { SurahAyahPicker } from "@/components/SurahAyahPicker";
import { formatAyahRanges, getMemorizedAyahCount } from "@/lib/ayahProgress";
import { triggerHapticTick } from "@/lib/haptics";
import { computeAdaptiveHifzPlan } from "@/lib/hifzPlanner";
import { getTodayIso, useQuranStore } from "@/store/useQuranStore";
import type { HifzSlotType, HifzTarget, MemorizationStatus } from "@/types/quran";

type DrawerTab = "daily" | "memorized";
type OverviewView = "surahs" | "juz";
type StatusFilter = "all" | "memorized" | "learning";

const DAILY_AYAH_PRESETS = [1, 3, 5, 7, 10] as const;

const SLOT_META: Array<{
  id: HifzSlotType;
  title: string;
  arabic: string;
  subtitle: string;
  actionLabel: string;
}> = [
  {
    id: "sabaq",
    title: "Sabaq",
    arabic: "سَبَق",
    subtitle: "Neue Lektion heute",
    actionLabel: "Im Hifz üben",
  },
  {
    id: "sabqi",
    title: "Sabqi",
    arabic: "سَبْقِي",
    subtitle: "Zuletzt gelerntes wiederholen",
    actionLabel: "Im Hifz prüfen",
  },
  {
    id: "manzil",
    title: "Manzil",
    arabic: "مَنْزِل",
    subtitle: "7-Tage-Wiederholung",
    actionLabel: "Im Mushaf lesen",
  },
];

export function HifzTrackerDrawer() {
  const open = useQuranStore((s) => s.hifzDrawerOpen);
  if (!open) return null;
  return <HifzTrackerSheet />;
}

function HifzTrackerSheet() {
  const setOpen = useQuranStore((s) => s.setHifzDrawerOpen);

  const currentSurah = useQuranStore((s) => s.currentSurah);
  const currentPage = useQuranStore((s) => s.currentPage);
  const hifzDirection = useQuranStore((s) => s.hifzDirection);
  const dailyAyahTarget = useQuranStore((s) => s.dailyAyahTarget);
  const memorizedSurahs = useQuranStore((s) => s.memorizedSurahs);
  const memorizedAyahs = useQuranStore((s) => s.memorizedAyahs);
  const recentMemorizedOrder = useQuranStore((s) => s.recentMemorizedOrder);
  const manualSabaq = useQuranStore((s) => s.manualSabaq);
  const manualSabqi = useQuranStore((s) => s.manualSabqi);
  const manualManzil = useQuranStore((s) => s.manualManzil);
  const dailyHifz = useQuranStore((s) => s.dailyHifz);

  const setHifzDirection = useQuranStore((s) => s.setHifzDirection);
  const setDailyAyahTarget = useQuranStore((s) => s.setDailyAyahTarget);
  const setSurahStatus = useQuranStore((s) => s.setSurahStatus);
  const cycleSurahStatus = useQuranStore((s) => s.cycleSurahStatus);
  const markJuzMemorized = useQuranStore((s) => s.markJuzMemorized);
  const setHifzSlotOverride = useQuranStore((s) => s.setHifzSlotOverride);
  const toggleDailySlot = useQuranStore((s) => s.toggleDailySlot);
  const toggleDailySlotSurah = useQuranStore((s) => s.toggleDailySlotSurah);
  const completeAndAdvanceSabaq = useQuranStore((s) => s.completeAndAdvanceSabaq);
  const navigateTo = useQuranStore((s) => s.navigateTo);
  const navigateToPage = useQuranStore((s) => s.navigateToPage);
  const setMode = useQuranStore((s) => s.setMode);

  const [tab, setTab] = useState<DrawerTab>("daily");
  const [overviewView, setOverviewView] = useState<OverviewView>("surahs");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [surahSearch, setSurahSearch] = useState("");
  const [expandedAyahSurahId, setExpandedAyahSurahId] = useState<number | null>(null);
  const [editingSlot, setEditingSlot] = useState<HifzSlotType | null>(null);
  const [draftTarget, setDraftTarget] = useState<HifzTarget | null>(null);
  const [inspectedSurahBySlot, setInspectedSurahBySlot] = useState<
    Partial<Record<HifzSlotType, number | null>>
  >({});
  const [expandedSurahList, setExpandedSurahList] = useState<
    Partial<Record<HifzSlotType, boolean>>
  >({});
  const [cardDrag, setCardDrag] = useState<{ slot: HifzSlotType; dx: number } | null>(null);
  const [drawerDragX, setDrawerDragX] = useState(0);

  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const cardTouchRef = useRef<{
    slot: HifzSlotType;
    x: number;
    y: number;
    locked: "h" | "v" | null;
    crossed: boolean;
  } | null>(null);
  const drawerTouchRef = useRef<{ x: number; y: number; locked: "h" | "v" | null } | null>(null);

  // Lock background page scroll while sheet is open (essential on mobile phones)
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Reset sheet scroll position when switching between 3er Plan and Auswendig tabs
  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [tab]);

  const plan = useMemo(
    () =>
      computeAdaptiveHifzPlan({
        memorizedSurahs,
        memorizedAyahs,
        recentMemorizedOrder,
        direction: hifzDirection,
        manualSabaq,
        manualSabqi,
        manualManzil,
        dailyAyahTarget,
      }),
    [
      memorizedSurahs,
      memorizedAyahs,
      recentMemorizedOrder,
      hifzDirection,
      manualSabaq,
      manualSabqi,
      manualManzil,
      dailyAyahTarget,
    ]
  );

  const today = getTodayIso();
  const todayState =
    dailyHifz.date === today
      ? dailyHifz
      : {
          date: today,
          sabaqDone: false,
          sabqiDone: false,
          manzilDone: false,
          checkedSurahs: {},
        };

  const completedToday =
    (todayState.sabaqDone ? 1 : 0) +
    (todayState.sabqiDone ? 1 : 0) +
    (todayState.manzilDone ? 1 : 0);

  const filteredChapters = useMemo(() => {
    const q = surahSearch.trim().toLowerCase();
    return CHAPTERS.filter((ch) => {
      const st = memorizedSurahs[ch.id] ?? "none";
      if (filter === "memorized" && st !== "memorized") return false;
      if (filter === "learning" && st !== "learning") return false;
      if (!q) return true;
      return (
        String(ch.id) === q ||
        ch.nameSimple.toLowerCase().includes(q) ||
        ch.translatedName.toLowerCase().includes(q) ||
        ch.nameArabic.includes(surahSearch.trim())
      );
    });
  }, [filter, memorizedSurahs, surahSearch]);

  const juzStats = useMemo(() => {
    return JUZS.map((j) => {
      const surahIds = getSurahsForJuz(j.juzNumber);
      const done = surahIds.filter((id) => memorizedSurahs[id] === "memorized").length;
      const allMemorized = surahIds.length > 0 && done === surahIds.length;
      return {
        juzNumber: j.juzNumber,
        startSurah: j.startSurah,
        surahCount: surahIds.length,
        memorizedCount: done,
        allMemorized,
      };
    });
  }, [memorizedSurahs]);

  const isSlotDone = (slot: HifzSlotType): boolean =>
    slot === "sabaq"
      ? todayState.sabaqDone
      : slot === "sabqi"
        ? todayState.sabqiDone
        : todayState.manzilDone;

  const startEditing = (slot: HifzSlotType) => {
    if (editingSlot === slot) {
      setEditingSlot(null);
      setDraftTarget(null);
      return;
    }
    const existing = plan[slot].target;
    const ch = getChapterMeta(existing?.surahId ?? currentSurah);
    setEditingSlot(slot);
    setDraftTarget(
      existing
        ? { ...existing }
        : {
            surahId: ch.id,
            fromAyah: 1,
            toAyah: Math.min(ch.versesCount, slot === "sabaq" ? dailyAyahTarget : ch.versesCount),
            page: ch.pages[0],
          }
    );
  };

  const saveEdit = () => {
    if (!editingSlot || !draftTarget) return;
    const ch = getChapterMeta(draftTarget.surahId);
    const fromAyah = Math.max(1, Math.min(ch.versesCount, draftTarget.fromAyah));
    const toAyah = Math.max(fromAyah, Math.min(ch.versesCount, draftTarget.toAyah));
    setHifzSlotOverride(editingSlot, {
      surahId: ch.id,
      fromAyah,
      toAyah,
      page: ch.pages[0],
    });
    setEditingSlot(null);
    setDraftTarget(null);
  };

  const openSlotInReader = (slot: HifzSlotType, target: HifzTarget) => {
    if (slot === "manzil") {
      setMode("read");
      if (target.page) navigateToPage(target.page);
      else navigateTo(target.surahId, target.fromAyah);
    } else {
      setMode("hifz");
      navigateTo(target.surahId, target.fromAyah, target.page);
    }
    setOpen(false);
  };

  const handleUseCurrentSurah = (slot: HifzSlotType) => {
    const ch = getChapterMeta(currentSurah);
    setHifzSlotOverride(slot, {
      surahId: ch.id,
      fromAyah: 1,
      toAyah: Math.min(ch.versesCount, slot === "sabaq" ? dailyAyahTarget : ch.versesCount),
      page: currentPage,
    });
    setEditingSlot(null);
    setDraftTarget(null);
  };

  const statusBadge = (status: MemorizationStatus) => {
    if (status === "memorized") {
      return (
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)]">
          <Check className="h-3.5 w-3.5" />
        </span>
      );
    }
    if (status === "learning") {
      return (
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[var(--accent)]">
          <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
        </span>
      );
    }
    return (
      <span className="inline-flex h-6 w-6 shrink-0 rounded-full border border-[var(--border-strong)]" />
    );
  };

  const openSingleSurahFromSlot = (slot: HifzSlotType, surahId: number) => {
    const ch = getChapterMeta(surahId);
    if (slot === "manzil") {
      setMode("read");
      navigateToPage(ch.pages[0]);
    } else {
      setMode("hifz");
      navigateTo(ch.id, 1, ch.pages[0]);
    }
    setOpen(false);
  };

  const handleDrawerTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    const t = e.touches[0];
    if (!t) return;
    drawerTouchRef.current = { x: t.clientX, y: t.clientY, locked: null };
  };

  const handleDrawerTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    const start = drawerTouchRef.current;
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
      setDrawerDragX(Math.max(0, Math.min(220, dx * 0.82)));
    }
  };

  const handleDrawerTouchEnd = () => {
    const start = drawerTouchRef.current;
    drawerTouchRef.current = null;
    if (start?.locked === "h" && drawerDragX > 88) {
      triggerHapticTick(6);
      setDrawerDragX(0);
      setOpen(false);
      return;
    }
    setDrawerDragX(0);
  };

  return (
    <div
      id="hifz-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Sabaq, Sabqi, Manzil & Auswendig-Übersicht"
      onClick={() => setOpen(false)}
      className="fixed inset-0 z-50 flex justify-end"
      style={{
        backgroundColor: "rgba(0, 0, 0, 0.36)",
        backdropFilter: "blur(2px)",
        WebkitBackdropFilter: "blur(2px)",
      }}
    >
      <aside
        id="hifz-drawer"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleDrawerTouchStart}
        onTouchMove={handleDrawerTouchMove}
        onTouchEnd={handleDrawerTouchEnd}
        onTouchCancel={handleDrawerTouchEnd}
        className="flex h-[100dvh] w-full max-w-full flex-col bg-[var(--bg)] sm:max-w-md sm:border-l sm:border-[var(--border-strong)]"
        style={{
          boxShadow: "var(--shadow-lg)",
          paddingTop: "env(safe-area-inset-top, 0px)",
          transform: drawerDragX > 0 ? `translate3d(${drawerDragX}px, 0, 0)` : undefined,
          transition: drawerDragX > 0 ? "none" : "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {/* Mobile-safe Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="text-[10px] font-medium tracking-[0.12em] uppercase text-[var(--text-subtle)]">
              Hifz Plan · v1.2.0
            </div>
            <h2 className="truncate text-base font-semibold tracking-[-0.01em] text-[var(--text)]">
              Sabaq · Sabqi · Manzil
            </h2>
          </div>

          <button
            id="hifz-drawer-close-btn"
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Hifz-Menü schließen"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 2-Tab Segmented Switcher */}
        <div className="shrink-0 border-b border-[var(--border)] px-4 py-2.5 sm:px-5">
          <div
            className="grid grid-cols-2 rounded-full p-0.5"
            style={{
              backgroundColor: "var(--surface)",
              border: "1px solid var(--border)",
            }}
          >
            <button
              id="hifz-tab-daily"
              type="button"
              onClick={() => setTab("daily")}
              className="min-h-[36px] rounded-full text-xs font-medium transition-colors"
              style={{
                backgroundColor: tab === "daily" ? "var(--accent)" : "transparent",
                color: tab === "daily" ? "var(--accent-fg)" : "var(--text-muted)",
              }}
            >
              3er Plan ({completedToday}/3)
            </button>
            <button
              id="hifz-tab-memorized"
              type="button"
              onClick={() => setTab("memorized")}
              className="min-h-[36px] rounded-full text-xs font-medium transition-colors"
              style={{
                backgroundColor: tab === "memorized" ? "var(--accent)" : "transparent",
                color: tab === "memorized" ? "var(--accent-fg)" : "var(--text-muted)",
              }}
            >
              Auswendig ({plan.stats.memorizedCount}/114)
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Body */}
        <div
          ref={scrollBodyRef}
          className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5"
          style={{
            paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))",
          }}
        >
          {/* TAB 1: ADAPTIVE 3ER PLAN (SABAQ / SABQI / MANZIL) */}
          {tab === "daily" && (
            <div className="space-y-4">
              {/* Direction + compact progress strip */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs tabular-nums text-[var(--text-subtle)]">
                  {plan.stats.memorizedCount}/114 Suren · {plan.stats.pagesCount}/604 S. ({plan.stats.percent}%)
                </div>

                {/* Hifz Direction Toggle */}
                <div className="inline-flex rounded-full border border-[var(--border)] p-0.5 text-[11px]">
                  <button
                    id="hifz-dir-backward"
                    type="button"
                    onClick={() => setHifzDirection("backward")}
                    className="rounded-full px-2.5 py-1 font-medium transition-colors"
                    style={{
                      backgroundColor:
                        hifzDirection === "backward" ? "var(--surface)" : "transparent",
                      color:
                        hifzDirection === "backward" ? "var(--text)" : "var(--text-subtle)",
                    }}
                  >
                    Ab Juz 30
                  </button>
                  <button
                    id="hifz-dir-forward"
                    type="button"
                    onClick={() => setHifzDirection("forward")}
                    className="rounded-full px-2.5 py-1 font-medium transition-colors"
                    style={{
                      backgroundColor:
                        hifzDirection === "forward" ? "var(--surface)" : "transparent",
                      color:
                        hifzDirection === "forward" ? "var(--text)" : "var(--text-subtle)",
                    }}
                  >
                    Ab Surah 1
                  </button>
                </div>
              </div>

              {/* Minimalist Daily Ayah Goal Control (Default 3 Ayat / Tag, adjustable 1..30) */}
              <section
                id="hifz-daily-goal-card"
                aria-label="Tägliches Lernziel in Ayat"
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--text)]">
                      Tägliches Lernziel
                    </div>
                    <div className="text-[11px] tabular-nums text-[var(--text-subtle)]">
                      <span id="hifz-daily-goal-value">
                        {dailyAyahTarget} {dailyAyahTarget === 1 ? "Ayah" : "Ayat"}
                      </span>{" "}
                      pro Tag (Sabaq)
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      id="hifz-daily-goal-dec"
                      type="button"
                      disabled={dailyAyahTarget <= 1}
                      onClick={() => setDailyAyahTarget(dailyAyahTarget - 1)}
                      aria-label="Tagesziel verringern"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-strong)] text-[var(--text)] transition-colors hover:bg-[var(--surface)] disabled:opacity-30"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[28px] text-center text-sm font-semibold tabular-nums text-[var(--text)]">
                      {dailyAyahTarget}
                    </span>
                    <button
                      id="hifz-daily-goal-inc"
                      type="button"
                      disabled={dailyAyahTarget >= 30}
                      onClick={() => setDailyAyahTarget(dailyAyahTarget + 1)}
                      aria-label="Tagesziel erhöhen"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-strong)] text-[var(--text)] transition-colors hover:bg-[var(--surface)] disabled:opacity-30"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Quick 1-Tap Presets */}
                <div className="mt-2.5 flex items-center gap-1.5">
                  {DAILY_AYAH_PRESETS.map((preset) => {
                    const active = dailyAyahTarget === preset;
                    return (
                      <button
                        key={preset}
                        id={`hifz-daily-preset-${preset}`}
                        type="button"
                        onClick={() => setDailyAyahTarget(preset)}
                        className="flex-1 rounded-full py-1 text-[11px] font-medium tabular-nums transition-colors"
                        style={{
                          backgroundColor: active ? "var(--accent)" : "var(--surface)",
                          color: active ? "var(--accent-fg)" : "var(--text-muted)",
                        }}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 3 Mobile-Optimized Cards with Swipe-Right-to-Complete & Interactive Surah List */}
              <div className="space-y-3">
                {SLOT_META.map((slot) => {
                  const slotPlan = plan[slot.id];
                  const done = isSlotDone(slot.id);
                  const isEditing = editingSlot === slot.id && draftTarget;
                  const dragDx = cardDrag?.slot === slot.id ? cardDrag.dx : 0;

                  const surahIds = slotPlan.surahIds;
                  const checkedMap = todayState.checkedSurahs ?? {};
                  const checkedInSlot = surahIds.filter(
                    (id) => done || !!checkedMap[`${slot.id}:${id}`]
                  ).length;

                  const isExpanded = !!expandedSurahList[slot.id];
                  const visibleSurahIds =
                    surahIds.length > 8 && !isExpanded ? surahIds.slice(0, 8) : surahIds;
                  const hiddenSurahCount = Math.max(0, surahIds.length - visibleSurahIds.length);
                  const inspectedId = inspectedSurahBySlot[slot.id] ?? null;
                  const inspectedChapter =
                    inspectedId && surahIds.includes(inspectedId)
                      ? getChapterMeta(inspectedId)
                      : null;

                  return (
                    <div
                      key={slot.id}
                      className="relative overflow-hidden rounded-2xl"
                    >
                      {/* Subtle swipe-right action backdrop */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 flex items-center justify-start rounded-2xl bg-[var(--surface)] px-4 text-xs font-medium text-[var(--text)]"
                        style={{
                          opacity: dragDx > 10 ? Math.min(1, dragDx / 54) : 0,
                        }}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Check className="h-3.5 w-3.5" />
                          <span>{done ? "Als offen markieren" : "Erledigt ✓"}</span>
                        </span>
                      </div>

                      <section
                        id={`hifz-card-${slot.id}`}
                        onTouchStart={(e) => {
                          if (isEditing) return;
                          e.stopPropagation();
                          const t = e.touches[0];
                          if (!t) return;
                          cardTouchRef.current = {
                            slot: slot.id,
                            x: t.clientX,
                            y: t.clientY,
                            locked: null,
                            crossed: false,
                          };
                        }}
                        onTouchMove={(e) => {
                          const start = cardTouchRef.current;
                          if (!start || start.slot !== slot.id) return;
                          e.stopPropagation();
                          const t = e.touches[0];
                          if (!t) return;
                          const dx = t.clientX - start.x;
                          const dy = t.clientY - start.y;
                          if (!start.locked) {
                            if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
                              start.locked = "v";
                              return;
                            }
                            if (dx > 16 && dx > Math.abs(dy) * 1.6) {
                              start.locked = "h";
                            } else {
                              return;
                            }
                          }
                          if (start.locked === "h") {
                            const damped = Math.max(0, Math.min(86, dx * 0.58));
                            if (damped >= 56 && !start.crossed) {
                              start.crossed = true;
                              triggerHapticTick(6);
                            }
                            setCardDrag({ slot: slot.id, dx: damped });
                          }
                        }}
                        onTouchEnd={(e) => {
                          const start = cardTouchRef.current;
                          if (!start || start.slot !== slot.id) return;
                          e.stopPropagation();
                          cardTouchRef.current = null;
                          if (start.locked === "h" && dragDx >= 56) {
                            toggleDailySlot(slot.id);
                          }
                          setCardDrag(null);
                        }}
                        onTouchCancel={() => {
                          cardTouchRef.current = null;
                          setCardDrag(null);
                        }}
                        className="relative rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
                        style={{
                          transform:
                            dragDx > 0 ? `translate3d(${dragDx}px, 0, 0)` : undefined,
                          transition:
                            dragDx > 0
                              ? "none"
                              : "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
                        }}
                      >
                        {/* Top Row: Large Checkbox + Title + Auto/Edit */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-3">
                            <button
                              id={`hifz-check-${slot.id}`}
                              type="button"
                              onClick={() => {
                                triggerHapticTick(5);
                                toggleDailySlot(slot.id);
                              }}
                              aria-pressed={done}
                              aria-label={`${slot.title} als erledigt markieren`}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors"
                              style={{
                                borderColor: done ? "var(--accent)" : "var(--border-strong)",
                                backgroundColor: done ? "var(--accent)" : "transparent",
                                color: done ? "var(--accent-fg)" : "transparent",
                              }}
                            >
                              <Check className="h-4 w-4" />
                            </button>

                            <div className="min-w-0">
                              <div className="flex items-baseline gap-2">
                                <span
                                  className={`text-sm font-semibold ${
                                    done
                                      ? "line-through text-[var(--text-subtle)]"
                                      : "text-[var(--text)]"
                                  }`}
                                >
                                  {slot.title}
                                </span>
                                <span
                                  className="quran-arabic-compact text-sm text-[var(--text-subtle)]"
                                  lang="ar"
                                >
                                  {slot.arabic}
                                </span>
                                {surahIds.length > 1 && (
                                  <span className="text-[10px] font-medium tabular-nums text-[var(--text-subtle)]">
                                    {checkedInSlot}/{surahIds.length}
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-[11px] text-[var(--text-subtle)]">
                                {slot.subtitle}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            {!slotPlan.isAuto && (
                              <button
                                type="button"
                                onClick={() => setHifzSlotOverride(slot.id, null)}
                                title="Zurück zu automatischer Anpassung"
                                className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--surface)] px-2 text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>Auto</span>
                              </button>
                            )}
                            <button
                              id={`hifz-edit-${slot.id}`}
                              type="button"
                              onClick={() => startEditing(slot.id)}
                              aria-label={`${slot.title} anpassen`}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-subtle)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {/* Middle Row: Clear Full-Width Target Summary + Explicit Multi-Surah Chips */}
                        <div className="mt-3 rounded-xl bg-[var(--surface)] px-3.5 py-2.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <div className="text-sm font-medium text-[var(--text)]">
                              {slotPlan.summary}
                            </div>
                          </div>
                          <div className="mt-0.5 text-xs tabular-nums text-[var(--text-muted)]">
                            {slotPlan.detail}
                          </div>

                          {/* Explicit Surah Breakdown for Multi-Surah Slots (e.g. all 6 Surahs visible!) */}
                          {surahIds.length > 1 && (
                            <div
                              id={`hifz-surah-list-${slot.id}`}
                              className="mt-2.5 border-t border-[var(--border)] pt-2.5"
                            >
                              <div className="flex flex-wrap gap-1.5">
                                {visibleSurahIds.map((sid) => {
                                  const ch = getChapterMeta(sid);
                                  const surahChecked =
                                    done || !!checkedMap[`${slot.id}:${sid}`];
                                  const isActive = inspectedId === sid;
                                  return (
                                    <button
                                      key={sid}
                                      id={`hifz-surah-chip-${slot.id}-${sid}`}
                                      type="button"
                                      onMouseEnter={() =>
                                        setInspectedSurahBySlot((prev) => ({
                                          ...prev,
                                          [slot.id]: sid,
                                        }))
                                      }
                                      onClick={() =>
                                        setInspectedSurahBySlot((prev) => ({
                                          ...prev,
                                          [slot.id]: prev[slot.id] === sid ? null : sid,
                                        }))
                                      }
                                      className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors"
                                      style={{
                                        borderColor: isActive
                                          ? "var(--accent)"
                                          : "var(--border-strong)",
                                        backgroundColor: isActive
                                          ? "var(--accent)"
                                          : "var(--surface-elevated)",
                                        color: isActive
                                          ? "var(--accent-fg)"
                                          : surahChecked
                                            ? "var(--text-subtle)"
                                            : "var(--text)",
                                      }}
                                    >
                                      {surahChecked && (
                                        <Check className="h-2.5 w-2.5 shrink-0" />
                                      )}
                                      <span className="tabular-nums opacity-70">{ch.id}</span>
                                      <span className={surahChecked ? "line-through" : ""}>
                                        {ch.nameSimple}
                                      </span>
                                    </button>
                                  );
                                })}

                                {hiddenSurahCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedSurahList((prev) => ({
                                        ...prev,
                                        [slot.id]: true,
                                      }))
                                    }
                                    className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                                  >
                                    +{hiddenSurahCount} mehr
                                  </button>
                                )}
                                {isExpanded && surahIds.length > 8 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedSurahList((prev) => ({
                                        ...prev,
                                        [slot.id]: false,
                                      }))
                                    }
                                    className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[11px] text-[var(--text-subtle)] hover:text-[var(--text)]"
                                  >
                                    Weniger
                                  </button>
                                )}
                              </div>

                              {/* Minimalist Hover / Tap Micro-Info Strip for Selected Surah */}
                              {inspectedChapter && (
                                <div
                                  id={`hifz-surah-preview-${slot.id}`}
                                  className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2"
                                >
                                  <div className="min-w-0">
                                    <div className="flex items-baseline gap-1.5">
                                      <span className="truncate text-xs font-semibold text-[var(--text)]">
                                        {inspectedChapter.id}. {inspectedChapter.nameSimple}
                                      </span>
                                      <span
                                        lang="ar"
                                        className="quran-arabic-compact text-sm text-[var(--text-muted)]"
                                      >
                                        {inspectedChapter.nameArabic}
                                      </span>
                                    </div>
                                    <div className="text-[10px] tabular-nums text-[var(--text-subtle)]">
                                      {inspectedChapter.versesCount} Ayat · S.{" "}
                                      {inspectedChapter.pages[0]}
                                      {inspectedChapter.pages[1] !== inspectedChapter.pages[0]
                                        ? `–${inspectedChapter.pages[1]}`
                                        : ""}{" "}
                                      · Juz {inspectedChapter.juzStart}
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-1">
                                    <button
                                      id={`hifz-surah-check-${slot.id}-${inspectedChapter.id}`}
                                      type="button"
                                      onClick={() => {
                                        triggerHapticTick(5);
                                        toggleDailySlotSurah(
                                          slot.id,
                                          inspectedChapter.id,
                                          surahIds
                                        );
                                      }}
                                      title="Einzelne Surah heute abhaken"
                                      className="flex h-7 w-7 items-center justify-center rounded-full border transition-colors"
                                      style={{
                                        borderColor:
                                          done ||
                                          checkedMap[`${slot.id}:${inspectedChapter.id}`]
                                            ? "var(--accent)"
                                            : "var(--border-strong)",
                                        backgroundColor:
                                          done ||
                                          checkedMap[`${slot.id}:${inspectedChapter.id}`]
                                            ? "var(--accent)"
                                            : "transparent",
                                        color:
                                          done ||
                                          checkedMap[`${slot.id}:${inspectedChapter.id}`]
                                            ? "var(--accent-fg)"
                                            : "var(--text-muted)",
                                      }}
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      id={`hifz-surah-open-${slot.id}-${inspectedChapter.id}`}
                                      type="button"
                                      onClick={() =>
                                        openSingleSurahFromSlot(
                                          slot.id,
                                          inspectedChapter.id
                                        )
                                      }
                                      className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--border-strong)] px-2.5 text-[11px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)]"
                                    >
                                      <span>Öffnen</span>
                                      <ArrowUpRight className="h-3 w-3" />
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Bottom Action Row: Clean thumb-sized buttons */}
                        {!isEditing && (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            {slotPlan.target ? (
                              <button
                                id={`hifz-open-${slot.id}`}
                                type="button"
                                onClick={() => openSlotInReader(slot.id, slotPlan.target!)}
                                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] px-3 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)]"
                              >
                                <span>{slot.actionLabel}</span>
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setTab("memorized")}
                                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
                              >
                                <span>Unter „Auswendig“ markieren</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </button>
                            )}

                            {slot.id === "sabaq" && done && slotPlan.target && (
                              <button
                                id="hifz-advance-sabaq-btn"
                                type="button"
                                onClick={completeAndAdvanceSabaq}
                                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90"
                              >
                                <span>In Sabqi &amp; weiter</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}

                      {/* Mobile-Friendly Inline Editor */}
                      {isEditing && (
                        <div className="mt-3 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-xs font-medium text-[var(--text-muted)]">
                              Surah wählen
                            </label>
                            <button
                              type="button"
                              onClick={() => handleUseCurrentSurah(slot.id)}
                              className="text-xs underline text-[var(--text-muted)] hover:text-[var(--text)]"
                            >
                              Aktuelle ({currentSurah})
                            </button>
                          </div>

                          <select
                            value={draftTarget.surahId}
                            onChange={(e) => {
                              const nextId = Number(e.target.value);
                              const nextCh = getChapterMeta(nextId);
                              setDraftTarget({
                                surahId: nextId,
                                fromAyah: 1,
                                toAyah: Math.min(
                                  nextCh.versesCount,
                                  slot.id === "sabaq" ? dailyAyahTarget : nextCh.versesCount
                                ),
                                page: nextCh.pages[0],
                              });
                            }}
                            className="min-h-[40px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm text-[var(--text)] focus:outline-none"
                          >
                            {CHAPTERS.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.id}. {c.nameSimple} ({c.versesCount} Ayahs)
                              </option>
                            ))}
                          </select>

                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="mb-1 block text-[11px] text-[var(--text-subtle)]">
                                Von Ayah
                              </label>
                              <input
                                type="number"
                                inputMode="numeric"
                                min={1}
                                max={getChapterMeta(draftTarget.surahId).versesCount}
                                value={draftTarget.fromAyah}
                                onChange={(e) =>
                                  setDraftTarget({
                                    ...draftTarget,
                                    fromAyah: Number(e.target.value) || 1,
                                  })
                                }
                                className="min-h-[40px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm tabular-nums text-[var(--text)] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] text-[var(--text-subtle)]">
                                Bis Ayah
                              </label>
                              <input
                                type="number"
                                inputMode="numeric"
                                min={1}
                                max={getChapterMeta(draftTarget.surahId).versesCount}
                                value={draftTarget.toAyah}
                                onChange={(e) =>
                                  setDraftTarget({
                                    ...draftTarget,
                                    toAyah: Number(e.target.value) || 1,
                                  })
                                }
                                className="min-h-[40px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm tabular-nums text-[var(--text)] focus:outline-none"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSlot(null);
                                setDraftTarget(null);
                              }}
                              className="min-h-[40px] rounded-xl border border-[var(--border)] text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface)]"
                            >
                              Abbrechen
                            </button>
                            <button
                              type="button"
                              onClick={saveEdit}
                              className="min-h-[40px] rounded-xl bg-[var(--accent)] text-xs font-medium text-[var(--accent-fg)]"
                            >
                              Speichern
                            </button>
                          </div>
                        </div>
                      )}
                      </section>
                    </div>
                  );
                })}
              </div>

              <p className="text-[11px] leading-relaxed text-[var(--text-subtle)]">
                Tippe auf eine Surah für Details &amp; Direktstart · Karte nach rechts wischen zum Abhaken.
              </p>
            </div>
          )}

          {/* TAB 2: MEMORIZED OVERVIEW (PHONE-OPTIMIZED) */}
          {tab === "memorized" && (
            <div className="space-y-4">
              {/* Progress Summary Card */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <div className="text-2xl font-semibold tracking-tight tabular-nums text-[var(--text)]">
                      {plan.stats.percent}%
                    </div>
                    <div className="text-xs tabular-nums text-[var(--text-muted)]">
                      {plan.stats.memorizedCount}/114 Suren · {plan.stats.memorizedAyahsCount.toLocaleString("de-DE")} / {plan.stats.totalAyahsCount.toLocaleString("de-DE")} Ayat
                    </div>
                  </div>
                  {plan.stats.learningCount > 0 && (
                    <span className="shrink-0 rounded-full border border-[var(--border)] px-2.5 py-0.5 text-[11px] text-[var(--text-muted)]">
                      {plan.stats.learningCount} in Arbeit
                    </span>
                  )}
                </div>

                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                    style={{ width: `${plan.stats.percent}%` }}
                  />
                </div>
              </div>

              {/* View Switcher (114 Suren / 30 Juz) */}
              <div className="grid grid-cols-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-0.5">
                <button
                  id="memorized-view-surahs"
                  type="button"
                  onClick={() => setOverviewView("surahs")}
                  className="min-h-[34px] rounded-lg text-xs font-medium transition-colors"
                  style={{
                    backgroundColor:
                      overviewView === "surahs" ? "var(--surface-elevated)" : "transparent",
                    color:
                      overviewView === "surahs" ? "var(--text)" : "var(--text-subtle)",
                  }}
                >
                  114 Suren
                </button>
                <button
                  id="memorized-view-juz"
                  type="button"
                  onClick={() => setOverviewView("juz")}
                  className="min-h-[34px] rounded-lg text-xs font-medium transition-colors"
                  style={{
                    backgroundColor:
                      overviewView === "juz" ? "var(--surface-elevated)" : "transparent",
                    color:
                      overviewView === "juz" ? "var(--text)" : "var(--text-subtle)",
                  }}
                >
                  30 Juz (Schnellwahl)
                </button>
              </div>

              {/* 114 SURAHS VIEW */}
              {overviewView === "surahs" && (
                <div className="space-y-3">
                  {/* Search + Filter row */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2">
                      <Search className="h-4 w-4 shrink-0 text-[var(--text-subtle)]" />
                      <input
                        id="memorized-search-input"
                        type="text"
                        value={surahSearch}
                        onChange={(e) => setSurahSearch(e.target.value)}
                        placeholder="Surah suchen (z. B. Mulk, 67, Kahf)..."
                        className="w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none"
                      />
                      {surahSearch && (
                        <button
                          type="button"
                          onClick={() => setSurahSearch("")}
                          className="text-[var(--text-subtle)]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-xs">
                      {(["all", "memorized", "learning"] as StatusFilter[]).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setFilter(f)}
                          className="min-h-[34px] rounded-xl border text-xs font-medium transition-colors"
                          style={{
                            borderColor:
                              filter === f ? "var(--border-strong)" : "var(--border)",
                            backgroundColor:
                              filter === f ? "var(--surface)" : "transparent",
                            color: filter === f ? "var(--text)" : "var(--text-subtle)",
                          }}
                        >
                          {f === "all" ? "Alle" : f === "memorized" ? "Gelernt" : "In Arbeit"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <p className="text-[11px] text-[var(--text-subtle)]">
                    Tippe auf eine Surah für einzelne Ayat · Tippe auf den Kreis links für die ganze Surah.
                  </p>

                  <div className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]">
                    {filteredChapters.length === 0 ? (
                      <p className="px-4 py-8 text-center text-xs text-[var(--text-subtle)]">
                        Keine passenden Suren gefunden.
                      </p>
                    ) : (
                      filteredChapters.map((ch) => {
                        const status = memorizedSurahs[ch.id] ?? "none";
                        const memCount = getMemorizedAyahCount(
                          ch.id,
                          memorizedSurahs,
                          memorizedAyahs
                        );
                        const isPartial = memCount > 0 && memCount < ch.versesCount;
                        const partialPct = isPartial
                          ? Math.round((memCount / ch.versesCount) * 100)
                          : 0;
                        const partialRanges = isPartial
                          ? formatAyahRanges(memorizedAyahs[ch.id] ?? [], 2)
                          : "";
                        const isExpanded = expandedAyahSurahId === ch.id;

                        return (
                          <div key={ch.id} id={`memorized-surah-row-${ch.id}`}>
                            <div className="relative flex min-h-[54px] items-center justify-between gap-2 px-3.5 py-2 transition-colors hover:bg-[var(--highlight-bg)]">
                              {/* Left Circle: 1-tap whole-Surah status cycle */}
                              <button
                                id={`surah-status-toggle-${ch.id}`}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  triggerHapticTick(5);
                                  cycleSurahStatus(ch.id);
                                }}
                                aria-label={`${ch.nameSimple} komplett umschalten`}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                              >
                                {statusBadge(status)}
                              </button>

                              {/* Surah Row Body: Tap to expand hidden smart Ayah Picker */}
                              <button
                                id={`surah-expand-btn-${ch.id}`}
                                type="button"
                                aria-expanded={isExpanded}
                                onClick={() => {
                                  triggerHapticTick(4);
                                  setExpandedAyahSurahId((prev) =>
                                    prev === ch.id ? null : ch.id
                                  );
                                }}
                                className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-baseline gap-1.5">
                                    <span className="shrink-0 text-xs font-medium tabular-nums text-[var(--text-subtle)]">
                                      {ch.id}
                                    </span>
                                    <span className="truncate text-sm font-medium text-[var(--text)]">
                                      {ch.nameSimple}
                                    </span>
                                  </div>
                                  <div className="truncate text-[11px] tabular-nums text-[var(--text-subtle)]">
                                    {isPartial
                                      ? `${memCount}/${ch.versesCount} Ayat (${partialRanges}) · S. ${ch.pages[0]}`
                                      : status === "memorized"
                                        ? `Auswendig · ${ch.versesCount} Ayat · S. ${ch.pages[0]}`
                                        : status === "learning"
                                          ? `In Arbeit · ${ch.versesCount} Ayat · S. ${ch.pages[0]}`
                                          : `${ch.versesCount} Ayat · S. ${ch.pages[0]}`}
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                  <span
                                    className="quran-arabic-compact text-base text-[var(--text-muted)]"
                                    lang="ar"
                                  >
                                    {ch.nameArabic}
                                  </span>
                                  <ChevronDown
                                    className={`h-3.5 w-3.5 text-[var(--text-subtle)] transition-transform duration-150 ${
                                      isExpanded ? "rotate-180 text-[var(--text)]" : ""
                                    }`}
                                  />
                                </div>
                              </button>

                              {/* Whisper-thin hairline progress bar for partially memorized Surahs */}
                              {isPartial && !isExpanded && (
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute right-3.5 bottom-0 left-3.5 h-[2px] overflow-hidden rounded-full bg-[var(--surface)]"
                                >
                                  <div
                                    className="h-full rounded-full bg-[var(--accent)] opacity-70"
                                    style={{ width: `${partialPct}%` }}
                                  />
                                </div>
                              )}
                            </div>

                            {/* Hidden-by-default Smart Per-Ayah Picker (expands cleanly on tap) */}
                            {isExpanded && (
                              <SurahAyahPicker
                                surahId={ch.id}
                                onOpenInHifz={(sId, startAyah) => {
                                  const targetCh = getChapterMeta(sId);
                                  setMode("hifz");
                                  navigateTo(sId, startAyah, targetCh.pages[0]);
                                  setOpen(false);
                                }}
                              />
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* 30 JUZ QUICK-MARK GRID */}
              {overviewView === "juz" && (
                <div className="space-y-3">
                  <p className="text-xs leading-relaxed text-[var(--text-subtle)]">
                    Tippe auf ein Juz, um alle Suren dieses Juz mit 1 Tap als auswendig zu markieren — dein 3er Plan (Sabaq, Sabqi, Manzil) passt sich sofort an.
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {juzStats.map((j) => (
                      <button
                        key={j.juzNumber}
                        id={`juz-btn-${j.juzNumber}`}
                        type="button"
                        onClick={() => markJuzMemorized(j.juzNumber, !j.allMemorized)}
                        className="flex min-h-[58px] flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-colors"
                        style={{
                          backgroundColor: j.allMemorized
                            ? "var(--accent)"
                            : "var(--surface-elevated)",
                          borderColor: j.allMemorized
                            ? "var(--accent)"
                            : "var(--border)",
                          color: j.allMemorized
                            ? "var(--accent-fg)"
                            : "var(--text)",
                        }}
                      >
                        <span className="text-xs font-semibold tabular-nums">
                          Juz {j.juzNumber}
                        </span>
                        <span
                          className="mt-0.5 text-[11px] tabular-nums"
                          style={{
                            color: j.allMemorized
                              ? "var(--accent-fg)"
                              : "var(--text-subtle)",
                            opacity: j.allMemorized ? 0.85 : 1,
                          }}
                        >
                          {j.memorizedCount}/{j.surahCount}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Current Surah quick mark shortcut */}
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-3 text-xs">
                <span className="truncate text-[var(--text-muted)]">
                  Aktuell: <strong className="text-[var(--text)]">{getChapterMeta(currentSurah).nameSimple}</strong>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSurahStatus(
                      currentSurah,
                      memorizedSurahs[currentSurah] === "memorized" ? "none" : "memorized"
                    )
                  }
                  className="min-h-[34px] shrink-0 rounded-full border border-[var(--border-strong)] px-3 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface)]"
                >
                  {memorizedSurahs[currentSurah] === "memorized"
                    ? "Gelernt ✓"
                    : "Als gelernt markieren"}
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
