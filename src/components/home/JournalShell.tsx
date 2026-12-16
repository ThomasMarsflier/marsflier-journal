"use client";

import { MobileNavigation } from "./MobileNavigation";
import { isPublicEntry } from "@/lib/entry-access";
import { LayoutGroup } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AskGardenDrawer } from "@/components/common/AskGardenDrawer";
import { CommandSearch } from "@/components/common/CommandSearch";
import { EditorialStatusDock } from "@/components/common/EditorialStatusDock";
import { QuickMemoModal } from "@/components/common/QuickMemoModal";
import { ReaderPassDrawer } from "@/components/common/ReaderPassDrawer";
import { FloatingSidebar } from "@/components/gallery/FloatingSidebar";
import { MasonryGallery } from "@/components/gallery/MasonryGallery";
import { ReadingModal } from "@/components/gallery/ReadingModal";
import { HeroColophon } from "@/components/hero/HeroColophon";
import { DailyLuminaireShowcase } from "@/components/portal/DailyLuminaireShowcase";
import { FilmReelInterlude } from "@/components/portal/FilmReelInterlude";
import { InterludePortal } from "@/components/portal/InterludePortal";
import { PortalAccordionStrip } from "@/components/portal/PortalAccordionStrip";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { isContentCollection, resolveEntryCollection } from "@/lib/collections";
import type { Entry, FavoriteTrack, GalleryFilter, Profile, WeReadOverview } from "@/lib/types";

interface JournalShellProps {
  profile: Profile;
  entries: Entry[];
  tracks: FavoriteTrack[];
  weread: WeReadOverview;
  stats: { label: string; value: number }[];
}

export function JournalShell({
  profile,
  entries: initialEntries,
  tracks,
  weread,
  stats,
}: JournalShellProps) {
  const dailyRef = useRef<HTMLElement>(null);
  const portalRef = useRef<HTMLElement>(null);
  const galleryRef = useRef<HTMLElement>(null);
  const pushedHistoryRef = useRef(false);

  const { user, isAdmin, recordRead } = useReaderAuth();
  const [entries, setEntries] = useState<Entry[]>(initialEntries);
  const [filter, setFilter] = useState<GalleryFilter>("all");
  const [activeEntry, setActiveEntry] = useState<Entry | null>(null);
  const [pendingEntry, setPendingEntry] = useState<Entry | null>(null);
  const returnSearchRef = useRef(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [memoOpen, setMemoOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [readerOpen, setReaderOpen] = useState(false);
  const [discourseUnlocked, setDiscourseUnlocked] = useState(false);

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
    // 政见专栏未解锁时，不在「全部 LIBRARY」中暴露政见卡片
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
        setFilter("politics");
        window.requestAnimationFrame(() => {
          galleryRef.current?.scrollIntoView({ behavior: "smooth" });
        });
        return;
      }
      if (!user && !isPublicEntry(entry)) {
        setPendingEntry(entry);
        setReaderOpen(true);
        return;
      }
      revealEntry(entry);
    },
    [user, canViewDiscourse, revealEntry],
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
    if (returnSearchRef.current) { setSearchOpen(true); returnSearchRef.current = false; }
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
      <main>
        <HeroColophon
          profile={profile}
          entries={entries}
          stats={stats}
          galleryRef={dailyRef}
          onOpenReaderPass={() => setReaderOpen(true)}
          onEnterCommunity={() => {
            setFilter("community");
            window.requestAnimationFrame(() => {
              galleryRef.current?.scrollIntoView({ behavior: "smooth" });
            });
          }}
          onJumpSection={(targetFilter) => {
            setFilter(targetFilter);
            window.requestAnimationFrame(() => {
              galleryRef.current?.scrollIntoView({ behavior: "smooth" });
            });
          }}
        />

        <DailyLuminaireShowcase
          sectionRef={dailyRef}
          nextSectionRef={portalRef}
          entries={entries}
          profile={profile}
          onSelectEntry={openEntry}
        />

        <InterludePortal
          portalRef={portalRef}
          galleryRef={galleryRef}
          profile={profile}
          onEnterSection={setFilter}
        />

        <PortalAccordionStrip
          entries={entries}
          tracks={tracks}
          weread={weread}
          onEnterSection={(target) => {
            setFilter(target);
            window.requestAnimationFrame(() => {
              galleryRef.current?.scrollIntoView({ behavior: "smooth" });
            });
          }}
        />

        <FilmReelInterlude
          entries={entries}
          profile={profile}
          onSelectEntry={openEntry}
        />

        <MasonryGallery
          galleryRef={galleryRef}
          profile={profile}
          entries={filteredEntries}
          allEntries={entries}
          tracks={tracks}
          weread={weread}
          filter={filter}
          onFilterChange={setFilter}
          onSelectEntry={openEntry}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenAskGarden={() => setAskOpen(true)}
          onOpenReaderPass={() => setReaderOpen(true)}
          discourseUnlocked={canViewDiscourse}
          onDiscourseUnlocked={() => setDiscourseUnlocked(true)}
          onEntryDeleted={(deletedId) => {
            setEntries((prev) => prev.filter((item) => item.id !== deletedId));
          }}
        />
      </main>

      <MobileNavigation onSection={(next) => {
        setFilter(next);
        requestAnimationFrame(() => galleryRef.current?.scrollIntoView({ behavior: "smooth" }));
      }} onSearch={() => setSearchOpen(true)} onAccount={() => setReaderOpen(true)} />
      <FloatingSidebar
        avatarUrl={profile.avatar_url}
        name={profile.name}
        filter={filter}
        onFilterChange={setFilter}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenQuickMemo={isAdmin ? () => setMemoOpen(true) : undefined}
        onOpenAskGarden={() => setAskOpen(true)}
        onOpenReaderPass={() => setReaderOpen(true)}
        galleryRef={galleryRef}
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
        entries={entries}
        onClose={() => setSearchOpen(false)}
        onSelectEntry={(entry) => {
          returnSearchRef.current = true;
          setSearchOpen(false);
          openEntry(entry);
        }}
      />

      <QuickMemoModal
        open={memoOpen}
        onClose={() => setMemoOpen(false)}
        onCreated={(created) => {
          setEntries((prev) => [created, ...prev]);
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
          if (returnSearchRef.current) { setSearchOpen(true); returnSearchRef.current = false; }
        }}
        onSelectEntry={openEntry}
      />

      <EditorialStatusDock />
    </LayoutGroup>
  );
}
