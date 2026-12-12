"use client";

import type { User } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getUserDisplayName,
  isAdminUser,
  resolveAccountRole,
  type AccountRole,
} from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/client";

const LOCAL_RECENT_KEY = "marsflier:recent-reads";

interface ReaderAuthContextValue {
  user: User | null;
  role: AccountRole | null;
  isAdmin: boolean;
  displayName: string;
  avatarUrl: string;
  bookmarks: string[];
  recentSlugs: string[];
  loading: boolean;
  isBookmarked: (slug: string) => boolean;
  toggleBookmark: (slug: string) => Promise<{ ok: boolean; needsLogin?: boolean }>;
  recordRead: (slug: string) => void;
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
}

const ReaderAuthContext = createContext<ReaderAuthContextValue | null>(null);

function extractStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
}

export function ReaderAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. 先读取本地阅读足迹
    const localTimer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(LOCAL_RECENT_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          setRecentSlugs(extractStringArray(parsed).slice(0, 12));
        }
      } catch {
        /* ignore */
      }
    }, 0);

    // 2. 订阅 Supabase 登录态
    const supabase = createClient();
    if (!supabase) {
      const doneTimer = window.setTimeout(() => setLoading(false), 0);
      return () => {
        window.clearTimeout(localTimer);
        window.clearTimeout(doneTimer);
      };
    }

    const syncUser = (u: User | null) => {
      setUser(u);
      setBookmarks(extractStringArray(u?.user_metadata?.bookmarks));
      const cloudRecent = extractStringArray(u?.user_metadata?.recent_slugs);
      if (cloudRecent.length > 0) {
        setRecentSlugs((prev) => Array.from(new Set([...cloudRecent, ...prev])).slice(0, 12));
      }
      setLoading(false);

      // 每次浏览器会话静默上报一次登录活跃记录（仅创作者可在 /admin/users 查看）
      if (u) {
        try {
          const beatKey = `marsflier:beat:${u.id}`;
          if (!window.sessionStorage.getItem(beatKey)) {
            window.sessionStorage.setItem(beatKey, "1");
            void fetch("/api/community/heartbeat", { method: "POST" });
          }
        } catch {
          /* ignore */
        }
      }
    };

    void supabase.auth.getUser().then(({ data }) => syncUser(data.user ?? null));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      syncUser(session?.user ?? null);
    });

    return () => {
      window.clearTimeout(localTimer);
      subscription.unsubscribe();
    };
  }, []);

  const isBookmarked = useCallback(
    (slug: string) => bookmarks.includes(slug),
    [bookmarks],
  );

  const toggleBookmark = useCallback(
    async (slug: string): Promise<{ ok: boolean; needsLogin?: boolean }> => {
      if (!user) {
        return { ok: false, needsLogin: true };
      }
      const next = bookmarks.includes(slug)
        ? bookmarks.filter((s) => s !== slug)
        : [slug, ...bookmarks].slice(0, 100);

      setBookmarks(next);

      const supabase = createClient();
      if (supabase) {
        await supabase.auth.updateUser({
          data: { bookmarks: next },
        });
      }
      return { ok: true };
    },
    [bookmarks, user],
  );

  const recordRead = useCallback(
    (slug: string) => {
      if (!slug) return;
      setRecentSlugs((prev) => {
        const next = [slug, ...prev.filter((s) => s !== slug)].slice(0, 12);
        try {
          window.localStorage.setItem(LOCAL_RECENT_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [],
  );

  const refreshUser = useCallback(async () => {
    const supabase = createClient();
    if (!supabase) return;
    const { data } = await supabase.auth.getUser();
    setUser(data.user ?? null);
  }, []);

  const signOut = useCallback(async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setBookmarks([]);
  }, []);

  const avatarUrl = useMemo(() => {
    const raw = user?.user_metadata?.avatar_url;
    return typeof raw === "string" ? raw.trim() : "";
  }, [user]);

  const value = useMemo<ReaderAuthContextValue>(
    () => ({
      user,
      role: resolveAccountRole(user),
      isAdmin: isAdminUser(user),
      displayName: getUserDisplayName(user),
      avatarUrl,
      bookmarks,
      recentSlugs,
      loading,
      isBookmarked,
      toggleBookmark,
      recordRead,
      refreshUser,
      signOut,
    }),
    [
      user,
      avatarUrl,
      bookmarks,
      recentSlugs,
      loading,
      isBookmarked,
      toggleBookmark,
      recordRead,
      refreshUser,
      signOut,
    ],
  );

  return <ReaderAuthContext.Provider value={value}>{children}</ReaderAuthContext.Provider>;
}

export function useReaderAuth() {
  const ctx = useContext(ReaderAuthContext);
  if (!ctx) {
    throw new Error("useReaderAuth must be used inside <ReaderAuthProvider>");
  }
  return ctx;
}
