"use client";

import { MobileNavigation } from "./MobileNavigation";
import { isPublicEntry } from "@/lib/entry-access";
import { LayoutGroup } from "framer-motion";
import { useLenis } from "lenis/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AskGardenDrawer } from "@/components/common/AskGardenDrawer";
import {
  BroadsheetFrontRoll,
  BroadsheetLowerRoll,
  BroadsheetPaper,
  BroadsheetTableEdgeBend,
} from "@/components/common/BroadsheetFold";
import { CommandSearch } from "@/components/common/CommandSearch";
import { EditorialStatusDock } from "@/components/common/EditorialStatusDock";
import {
  PressTransitionOverlay,
  type PressTransitionState,
} from "@/components/common/PressTransitionOverlay";
import { QuickMemoModal } from "@/components/common/QuickMemoModal";
import { ReaderPassDrawer } from "@/components/common/ReaderPassDrawer";
import { MasonryGallery } from "@/components/gallery/MasonryGallery";
import { ReadingModal } from "@/components/gallery/ReadingModal";
import { HeroColophon } from "@/components/hero/HeroColophon";
import { PortalAccordionStrip } from "@/components/portal/PortalAccordionStrip";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { useSensory } from "@/components/providers/SensoryProvider";
import { COLLECTION_MAP, isContentCollection, resolveEntryCollection } from "@/lib/collections";
import type { Entry, FavoriteTrack, GalleryFilter, Profile, WeReadOverview } from "@/lib/types";

interface JournalShellProps {
  profile: Profile;
  entries: Entry[];
  tracks: FavoriteTrack[];
  weread: WeReadOverview;
  stats: { label: string; value: number }[];
}

const FILTER_PRESS_META: Record<GalleryFilter, { en: string; zh: string }> = {
  all: { en: "LIBRARY", zh: "全部典藏" },
  essay: { en: "ESSAYS", zh: "长文随笔" },
  thought: { en: "FRAGMENTS", zh: "闪念手记" },
  photo: { en: "FRAMES", zh: "光影胶片" },
  media: { en: "MEDIA", zh: "书影音志" },
  figures: { en: "LUMINAIRES", zh: "人物小传" },
  politics: { en: "DISCOURSE", zh: "政见专栏" },
  prompts: { en: "VIBE PROMPTS", zh: "提示词库" },
  tech: { en: "ENGINEERING", zh: "工程与代码" },
  study: { en: "STUDY NOTES", zh: "学科笔记" },
  music: { en: "VINYL", zh: "私藏黑胶" },
  bookshelf: { en: "EX LIBRIS", zh: "私家藏书" },
  archive: { en: "CHRONICLE", zh: "编年史归档" },
  now: { en: "NOW", zh: "当下近况" },
  graph: { en: "CONSTELLATION", zh: "知识图谱" },
  annual: { en: "ANNUAL", zh: "年度专刊" },
  community: { en: "VISITOR SPACE", zh: "访客广场" },
};

export function JournalShell({
  profile,
  entries: initialEntries,
  tracks,
  weread,
  stats,
}: JournalShellProps) {
  const accordionRef = useRef<HTMLElement>(null);
  const galleryRef = useRef<HTMLElement>(null);
  const pushedHistoryRef = useRef(false);
  const pressTimersRef = useRef<number[]>([]);
  const pressSeqRef = useRef(0);

  const lenis = useLenis();
  const { user, isAdmin, recordRead } = useReaderAuth();
  const { motionEnabled, playSound } = useSensory();
  const [entries, setEntries] = useState<Entry[]>(initialEntries);
  // 正文补全只更新画廊；头版不随异步 passages 重新选稿或排版。
  const [frontPageEntries, setFrontPageEntries] = useState(initialEntries);
  const [filter, setFilter] = useState<GalleryFilter>("all");
  const [pressState, setPressState] = useState<PressTransitionState | null>(null);
  const [activeEntry, setActiveEntry] = useState<Entry | null>(null);
  const [pendingEntry, setPendingEntry] = useState<Entry | null>(null);
  const returnSearchRef = useRef(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [memoOpen, setMemoOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [readerOpen, setReaderOpen] = useState(false);
  const [discourseUnlocked, setDiscourseUnlocked] = useState(false);

  const clearPressTimers = useCallback(() => {
    for (const id of pressTimersRef.current) {
      window.clearTimeout(id);
    }
    pressTimersRef.current = [];
  }, []);

  useEffect(() => clearPressTimers, [clearPressTimers]);

  // 黑色报刊印刷机切页引擎：遮罩推入 → 峰值无感切换板块与定位 → 利落掀起
  const navigateWithPress = useCallback(
    (target: GalleryFilter, scrollToGallery: boolean) => {
      const jumpNow = () => {
        setFilter(target);
        if (scrollToGallery && galleryRef.current) {
          if (lenis) {
            lenis.scrollTo(galleryRef.current, { immediate: true });
          } else {
            galleryRef.current.scrollIntoView({ behavior: "instant" as ScrollBehavior });
          }
        }
      };

      if (!motionEnabled) {
        jumpNow();
        return;
      }

      clearPressTimers();
      playSound("drawer");

      const meta =
        FILTER_PRESS_META[target] ??
        (isContentCollection(target)
          ? { en: COLLECTION_MAP[target].title, zh: COLLECTION_MAP[target].zhHint }
          : { en: "LIBRARY", zh: "全部典藏" });

      const id = ++pressSeqRef.current;
      setPressState({ id, enLabel: meta.en, zhLabel: meta.zh, phase: "in" });

      const midTimer = window.setTimeout(() => {
        jumpNow();
      }, 240);

      const liftTimer = window.setTimeout(() => {
        setPressState((prev) => (prev && prev.id === id ? { ...prev, phase: "out" } : prev));
      }, 310);

      const doneTimer = window.setTimeout(() => {
        setPressState((prev) => (prev && prev.id === id ? null : prev));
      }, 680);

      pressTimersRef.current = [midTimer, liftTimer, doneTimer];
    },
    [clearPressTimers, lenis, motionEnabled, playSound],
  );

  // 检查当前浏览器是否已通过政见专栏密码验证（创作者自动解锁）
  useEffect(() => {
    let active = true;
    fetch("/api/discourse/unlock")
      .then((res) => res.json())
      .then((data) => {
        if (active && data.unlocked) setDiscourseUnlocked(true);
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      active = false;
    };
  }, [user]);

  // 为报刊头版与下方多栏正文补全真实文章正文（支持已登录读者的 reader 权限文章）
  useEffect(() => {
    let active = true;
    fetch("/api/entries/preview-passages")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { passages?: Record<string, string> } | null) => {
        if (!active || !data?.passages) return;
        const passages = data.passages;
        setEntries((prev) => {
          let changed = false;
          const next = prev.map((item) => {
            const p = passages[item.id];
            if (p && p.length > (item.content?.length ?? 0)) {
              changed = true;
              return { ...item, content: p };
            }
            return item;
          });
          return changed ? next : prev;
        });
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      active = false;
    };
  }, [user]);

  const canViewDiscourse = isAdmin || discourseUnlocked;

  // 为所有随笔分配稳定期号
  const issueMap = useMemo(() => {
    const map = new Map<string, number>();
    let n = 1;
    for (const item of entries) {
      if (item.type === "essay") {
        map.set(item.id, n++);
      }
    }
    return map;
  }, [entries]);

  const filteredEntries = useMemo(() => {
    if (isContentCollection(filter)) {
      return entries.filter((item) => resolveEntryCollection(item) === filter);
    }
    return entries.filter(
      (item) => canViewDiscourse || resolveEntryCollection(item) !== "politics",
    );
  }, [entries, filter, canViewDiscourse]);

  const revealEntry = useCallback(
    (entry: Entry) => {
      setActiveEntry(entry);
      recordRead(entry.slug);
      const targetUrl = `/entry/${entry.slug}`;
      if (pushedHistoryRef.current) {
        window.history.replaceState({ entrySlug: entry.slug }, "", targetUrl);
      } else {
        window.history.pushState({ entrySlug: entry.slug }, "", targetUrl);
        pushedHistoryRef.current = true;
      }
    },
    [recordRead],
  );

  const openEntry = useCallback(
    (entry: Entry) => {
      if (resolveEntryCollection(entry) === "politics" && !canViewDiscourse) {
        navigateWithPress("politics", true);
        return;
      }
      if (!user && !isPublicEntry(entry)) {
        setPendingEntry(entry);
        setReaderOpen(true);
        return;
      }
      revealEntry(entry);
    },
    [user, canViewDiscourse, navigateWithPress, revealEntry],
  );

  // 未登录用户点击文章后，一旦完成登录立刻无缝打开刚才想看的文章
  useEffect(() => {
    if (!user || !pendingEntry) return;
    const target = pendingEntry;
    const timer = window.setTimeout(() => {
      setPendingEntry(null);
      setReaderOpen(false);
      revealEntry(target);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user, pendingEntry, revealEntry]);

  const closeEntry = useCallback(() => {
    setActiveEntry(null);
    if (returnSearchRef.current) {
      setSearchOpen(true);
      returnSearchRef.current = false;
    }
    if (pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      window.history.back();
    } else if (window.location.pathname.startsWith("/entry/")) {
      window.history.replaceState(null, "", "/");
    }
  }, []);

  // 全局 ⌘K 搜索 & ⌘J 一秒闪念速记快捷键
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (isAdmin && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setMemoOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAdmin]);

  // 浏览器前进 / 后退与 ReadingModal 状态同步
  useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname;
      if (path.startsWith("/entry/")) {
        const slug = decodeURIComponent(path.slice("/entry/".length));
        const matched = entries.find((e) => e.slug === slug) ?? null;
        if (!user && matched && !isPublicEntry(matched)) {
          pushedHistoryRef.current = false;
          setActiveEntry(null);
          if (matched) {
            setPendingEntry(matched);
            setReaderOpen(true);
          }
          return;
        }
        pushedHistoryRef.current = Boolean(matched);
        setActiveEntry(matched);
      } else {
        pushedHistoryRef.current = false;
        setActiveEntry(null);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [entries, user]);

  return (
    <LayoutGroup>
      <main className="broadsheet-desk min-h-screen">
        <BroadsheetPaper>
          <BroadsheetFrontRoll>
            <HeroColophon
              profile={profile}
              onOpenSearch={()=>setSearchOpen(true)}
              entries={frontPageEntries}
              stats={stats}
              galleryRef={accordionRef}
              onOpenReaderPass={() => setReaderOpen(true)}
              onEnterCommunity={() => navigateWithPress("community", true)}
              onJumpSection={(targetFilter) => navigateWithPress(targetFilter, true)}
              onSelectEntry={openEntry}
            />
          </BroadsheetFrontRoll>

          <BroadsheetTableEdgeBend />

          <BroadsheetLowerRoll>
            <PortalAccordionStrip
              sectionRef={accordionRef}
              entries={entries}
              tracks={tracks}
              weread={weread}
              onEnterSection={(target) => navigateWithPress(target, true)}
            />

            <MasonryGallery
              galleryRef={galleryRef}
              profile={profile}
              entries={filteredEntries}
              allEntries={entries}
              tracks={tracks}
              weread={weread}
              filter={filter}
              onFilterChange={(next) => {
                if (next !== filter) {
                  navigateWithPress(next, false);
                }
              }}
              onSelectEntry={openEntry}
              onOpenSearch={() => setSearchOpen(true)}
              onOpenAskGarden={() => setAskOpen(true)}
              onOpenReaderPass={() => setReaderOpen(true)}
              discourseUnlocked={canViewDiscourse}
              onDiscourseUnlocked={() => setDiscourseUnlocked(true)}
              onEntryDeleted={(deletedId) => {
                setEntries((prev) => prev.filter((item) => item.id !== deletedId));
                setFrontPageEntries((prev) => prev.filter((item) => item.id !== deletedId));
              }}
            />
          </BroadsheetLowerRoll>
        </BroadsheetPaper>
      </main>

      <MobileNavigation
        onSection={(next) => navigateWithPress(next, true)}
        onSearch={() => setSearchOpen(true)}
        onAccount={() => setReaderOpen(true)}
      />

      <ReadingModal
        entry={activeEntry}
        allEntries={entries}
        issueNumber={activeEntry ? issueMap.get(activeEntry.id) : undefined}
        onSelectEntry={openEntry}
        onOpenReaderPass={() => setReaderOpen(true)}
        onClose={closeEntry}
      />

      <CommandSearch
        open={searchOpen}
        books={weread.shelf.books}
        tracks={tracks}
        entries={entries.filter(e=>canViewDiscourse||resolveEntryCollection(e)!=="politics")}
        onClose={() => setSearchOpen(false)}
        onSelectEntry={(entry) => {
          returnSearchRef.current = Boolean(user || isPublicEntry(entry));
          setSearchOpen(false);
          openEntry(entry);
        }}
      />

      <QuickMemoModal
        open={memoOpen}
        onClose={() => setMemoOpen(false)}
        onCreated={(created) => {
          setEntries((prev) => [created, ...prev]);
          setFrontPageEntries((prev) => [created, ...prev]);
        }}
      />

      <AskGardenDrawer
        open={askOpen}
        entries={entries}
        onClose={() => setAskOpen(false)}
        onSelectEntry={openEntry}
      />

      <ReaderPassDrawer
        open={readerOpen}
        entries={entries}
        pendingEntry={pendingEntry}
        onClose={() => {
          setReaderOpen(false);
          setPendingEntry(null);
        }}
        onSelectEntry={openEntry}
      />

      <EditorialStatusDock onOpenSearch={() => setSearchOpen(true)} />
      <PressTransitionOverlay state={pressState} />
    </LayoutGroup>
  );
}
