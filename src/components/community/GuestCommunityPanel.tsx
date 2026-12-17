"use client";

import Link from "next/link";
import {EditionStrip} from "@/components/site/Edition";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Camera,
  Check,
  CloudRain,
  Columns2,
  Disc3,
  Eye,
  ImagePlus,
  KeyRound,
  Loader2,
  Maximize2,
  MessageSquare,
  Minimize2,
  PenLine,
  Send,
  Sparkles,
  Trash2,
  UserRound,
  VolumeX,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GuestPostRow } from "@/app/api/community/posts/route";
import type { GuestProfileDto } from "@/app/api/community/profile/route";
import { MarkdownViewer } from "@/components/common/MarkdownViewer";
import {
  ObsidianToolbar,
  handleObsidianKeyDown,
} from "@/components/editor/ObsidianEditorKit";
import { ClipButton } from "@/components/site/ClippingControls";
import { EntryEngagement } from "@/components/entry/EntryEngagement";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { AmbientSoundEngine, type AmbientSoundMode } from "@/lib/ambient-sound";
import { COLLECTION_MAP, resolveEntryCollection } from "@/lib/collections";
import { EASE, formatDate } from "@/lib/motion";
import { createClient } from "@/lib/supabase/client";
import type { Entry } from "@/lib/types";
import { cn } from "@/lib/utils";

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

const POST_CATEGORIES = ["随想", "摄影", "笔记", "书影音", "灵感"] as const;

const PRESET_BANNERS = [
  {
    id: "obsidian",
    label: "曜石暮光",
    value: "linear-gradient(125deg, #11131C 0%, #24192C 48%, #3B1E2B 100%)",
  },
  {
    id: "persimmon",
    label: "月雾柿红",
    value: "linear-gradient(125deg, #1D2E4A 0%, #364B68 48%, #C85524 100%)",
  },
  {
    id: "aurora",
    label: "极光松石",
    value: "linear-gradient(125deg, #131B26 0%, #1F3B4D 50%, #38B2AC 100%)",
  },
  {
    id: "champagne",
    label: "香槟流金",
    value: "linear-gradient(125deg, #1E1916 0%, #4A3828 52%, #B58B55 100%)",
  },
];

interface GuestCommunityPanelProps {
  allEntries: Entry[];
  onSelectEntry: (entry: Entry) => void;
  onOpenReaderPass: () => void;
}

function isGradientBanner(value?: string) {
  return Boolean(value && value.startsWith("linear-gradient("));
}

export function GuestCommunityPanel({
  allEntries,
  onSelectEntry,
  onOpenReaderPass,
}: GuestCommunityPanelProps) {
  const { user, isAdmin, displayName, bookmarks, refreshUser } = useReaderAuth();
  const [myProfile, setMyProfile] = useState<GuestProfileDto | null>(null);
  const [profilesMap, setProfilesMap] = useState<Record<string, GuestProfileDto>>({});
  const [posts, setPosts] = useState<GuestPostRow[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [missingTable, setMissingTable] = useState(false);

  const [tab, setTab] = useState<"feed" | "posts" | "saved">("feed");
  const [viewingUserId, setViewingUserId] = useState<string | null>(null);
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);

  // 编辑个人资料弹窗状态
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editHandle, setEditHandle] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editAvatar, setEditAvatar] = useState("");
  const [editBanner, setEditBanner] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingField, setUploadingField] = useState<"avatar" | "banner" | "post" | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // 发帖编辑器状态
  const [postTitle, setPostTitle] = useState("");
  const [postContent, setPostContent] = useState("");
  const [postCategory, setPostCategory] = useState<(typeof POST_CATEGORIES)[number]>("随想");
  const [postCoverUrl, setPostCoverUrl] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [composerTab, setComposerTab] = useState<"write" | "split" | "preview">("write");
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [guestZenOpen, setGuestZenOpen] = useState(false);
  const [guestZenPreview, setGuestZenPreview] = useState(false);
  const [guestAmbient, setGuestAmbient] = useState<AmbientSoundMode>("off");

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const postImageInputRef = useRef<HTMLInputElement>(null);
  const postTextareaRef = useRef<HTMLTextAreaElement>(null);
  const guestZenTextareaRef = useRef<HTMLTextAreaElement>(null);
  const guestAmbientEngineRef = useRef<AmbientSoundEngine | null>(null);

  const switchGuestAmbient = useCallback((mode: AmbientSoundMode) => {
    setGuestAmbient(mode);
    if (!guestAmbientEngineRef.current) {
      guestAmbientEngineRef.current = new AmbientSoundEngine();
    }
    if (mode === "off") {
      guestAmbientEngineRef.current.stop();
    } else {
      guestAmbientEngineRef.current.start(mode);
    }
  }, []);

  useEffect(() => {
    if (!guestZenOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setGuestZenOpen(false);
        switchGuestAmbient("off");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [guestZenOpen, switchGuestAmbient]);

  useEffect(() => {
    return () => {
      guestAmbientEngineRef.current?.stop();
    };
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const loadFeed = useCallback(async () => {
    try {
      const res = await fetch("/api/community/posts");
      const data = await res.json();
      if (Array.isArray(data.posts)) {
        setPosts(data.posts);
      }
      if (data.profiles && typeof data.profiles === "object") {
        setProfilesMap(data.profiles);
      }
      setMissingTable(Boolean(data.missingTable));
    } catch {
      /* ignore */
    } finally {
      setLoadingPosts(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/community/posts")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.posts)) setPosts(data.posts);
        if (data.profiles && typeof data.profiles === "object") setProfilesMap(data.profiles);
        setMissingTable(Boolean(data.missingTable));
      })
      .catch(() => {
        /* ignore */
      })
      .finally(() => {
        if (active) setLoadingPosts(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!user) {
      const clearTimer = window.setTimeout(() => {
        if (active) setMyProfile(null);
      }, 0);
      return () => {
        active = false;
        window.clearTimeout(clearTimer);
      };
    }
    fetch("/api/community/profile")
      .then((res) => res.json())
      .then((data) => {
        if (active && data.profile) setMyProfile(data.profile);
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      active = false;
    };
  }, [user]);

  const activeProfile: GuestProfileDto | null = useMemo(() => {
    if (viewingUserId) {
      if (user && viewingUserId === user.id && myProfile) return myProfile;
      if (profilesMap[viewingUserId]) return profilesMap[viewingUserId];
      const samplePost = posts.find((p) => p.user_id === viewingUserId);
      if (samplePost) {
        return {
          user_id: viewingUserId,
          display_name: samplePost.author_name,
          handle: samplePost.author_handle,
          bio: "",
          avatar_url: samplePost.author_avatar,
          banner_url: "",
        };
      }
      return null;
    }
    return myProfile;
  }, [viewingUserId, user, myProfile, profilesMap, posts]);

  const isViewingOwnSpace = !viewingUserId || (Boolean(user) && viewingUserId === user?.id);

  const visiblePosts = useMemo(() => {
    if (viewingUserId) {
      return posts.filter((p) => p.user_id === viewingUserId);
    }
    if (tab === "posts" && user) {
      return posts.filter((p) => p.user_id === user.id);
    }
    return posts;
  }, [posts, viewingUserId, tab, user]);

  const savedEntries = useMemo(() => {
    const bySlug = new Map(allEntries.map((e) => [e.slug, e]));
    return bookmarks.map((slug) => bySlug.get(slug)).filter((e): e is Entry => Boolean(e));
  }, [bookmarks, allEntries]);

  const openEditProfile = () => {
    const base = myProfile ?? {
      user_id: user?.id ?? "",
      display_name: displayName,
      handle: (user?.email?.split("@")[0] || "reader").toLowerCase().replace(/[^a-z0-9_]/g, ""),
      bio: "",
      avatar_url: "",
      banner_url: PRESET_BANNERS[0].value,
    };
    setEditName(base.display_name);
    setEditHandle(base.handle);
    setEditBio(base.bio);
    setEditAvatar(base.avatar_url);
    setEditBanner(base.banner_url || PRESET_BANNERS[0].value);
    setUploadError(null);
    setEditOpen(true);
  };

  const uploadImage = async (file: File, kind: "avatar" | "banner" | "post"): Promise<string | null> => {
    setUploadingField(kind);
    setUploadError(null);
    try {
      // 1. 优先浏览器直传 Supabase Storage（绕开云函数 4MB 请求体上限，原图直传不丢色域）
      const supabase = createClient();
      if (supabase && user) {
        const ext =
          (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
        const path = `guests/${user.id}/${kind}-${Date.now()}.${ext}`;
        const { error: directErr } = await supabase.storage.from("media").upload(path, file, {
          contentType: file.type || "image/jpeg",
          upsert: true,
          cacheControl: "31536000",
        });
        if (!directErr) {
          const { data: pub } = supabase.storage.from("media").getPublicUrl(path);
          if (pub?.publicUrl) {
            return `/api/media-proxy/${toBase64Url(pub.publicUrl)}`;
          }
        }
      }

      // 2. 兜底走服务端中转（适合 4MB 以内图片或国内网络直连 Supabase 受限时）
      if (file.size > 4 * 1024 * 1024) {
        const msg = "图片较大（超过 4MB）且直传失败，请换一张小一点的图片或稍后重试。";
        setUploadError(msg);
        notify(msg);
        return null;
      }

      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      const res = await fetch("/api/community/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        const msg = data.error || `图片上传失败 (${res.status})，请重试`;
        setUploadError(msg);
        notify(msg);
        return null;
      }
      return data.url as string;
    } catch {
      const msg = "图片上传中断（可能是文件过大或网络波动），请重试";
      setUploadError(msg);
      notify(msg);
      return null;
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    try {
      const res = await fetch("/api/community/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: editName,
          handle: editHandle,
          bio: editBio,
          avatar_url: editAvatar,
          banner_url: editBanner,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "保存失败");
        return;
      }
      setMyProfile(data.profile);
      setProfilesMap((prev) => ({ ...prev, [data.profile.user_id]: data.profile }));
      setEditOpen(false);
      await refreshUser();
      await loadFeed();
      notify(data.warning || "个人主页已更新");
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postContent.trim() || publishing) return;
    setPublishing(true);
    try {
      const res = await fetch("/api/community/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: postTitle.trim(),
          content: postContent.trim(),
          cover_url: postCoverUrl.trim(),
          category: postCategory,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.post) {
        notify(data.error || "发布失败，请稍后重试");
        return;
      }
      setPosts((prev) => [data.post as GuestPostRow, ...prev]);
      setPostTitle("");
      setPostContent("");
      setPostCoverUrl("");
      notify("已发布到访客广场");
    } finally {
      setPublishing(false);
    }
  };

  const handleDeletePost = async (id: string) => {
    const res = await fetch(`/api/community/posts/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      notify(data.error || "删除失败");
      return;
    }
    setPosts((prev) => prev.filter((p) => p.id !== id));
    notify("访客作品已删除");
  };

  const bannerStyle = activeProfile?.banner_url
    ? isGradientBanner(activeProfile.banner_url)
      ? { backgroundImage: activeProfile.banner_url }
      : undefined
    : { backgroundImage: PRESET_BANNERS[0].value };

  const bannerImgUrl =
    activeProfile?.banner_url && !isGradientBanner(activeProfile.banner_url)
      ? activeProfile.banner_url
      : null;

  const displayInitial = (activeProfile?.display_name || displayName || "G")
    .trim()
    .slice(0, 1)
    .toUpperCase();

  return (
    <div className="mx-auto max-w-[780px] space-y-6 pb-20">
      {!viewingUserId&&<EditionStrip/>}
      {/* 顶部返回条（查看他人主页时） */}
      {viewingUserId && (
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setViewingUserId(null);
              setTab("feed");
            }}
            className="inline-flex items-center gap-2 rounded-full border border-subtle bg-card px-4 py-1.5 text-[12.5px] text-muted transition-colors hover:border-accent/45 hover:text-ink"
          >
            <ArrowLeft className="size-3.5" />
            <span>返回访客广场</span>
          </button>
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            GUEST PROFILE
          </span>
        </div>
      )}

      {/* X 风格个人主页头卡 */}
      <section className="overflow-hidden rounded-[26px] border border-subtle bg-card/90 shadow-card backdrop-blur-xl">
        {/* 主页背景横幅 */}
        <div
          style={bannerStyle}
          className="relative h-36 w-full overflow-hidden bg-cover bg-center sm:h-48"
        >
          {bannerImgUrl && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={bannerImgUrl} alt="主页背景" className="size-full object-cover" />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/15" />

          <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/45 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.22em] text-white/90 backdrop-blur-md">
            <Sparkles className="size-3 text-accent" />
            <span>VISITOR SPACE · 访客独立社区</span>
          </span>

          {user && isViewingOwnSpace && (
            <button
              type="button"
              onClick={openEditProfile}
              className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/45 px-3 py-1 text-[11.5px] text-white/90 backdrop-blur-md transition-colors hover:bg-black/70"
            >
              <Camera className="size-3.5" />
              <span>更换背景 / 资料</span>
            </button>
          )}
        </div>

        {/* 头像与信息体 */}
        <div className="px-5 pb-6 sm:px-7">
          <div className="flex items-end justify-between gap-3">
            {/* 跨界圆形大头像（X 经典叠层） */}
            <div className="-mt-12 relative sm:-mt-14">
              {activeProfile?.avatar_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={activeProfile.avatar_url}
                  alt={activeProfile.display_name}
                  className="size-24 rounded-full border-4 border-card bg-canvas object-cover shadow-lg sm:size-28"
                />
              ) : (
                <div className="grid size-24 place-items-center rounded-full border-4 border-card bg-accent/15 font-serif text-3xl font-bold text-accent shadow-lg sm:size-28">
                  {user || viewingUserId ? displayInitial : <UserRound className="size-10" />}
                </div>
              )}
            </div>

            {/* 右侧主操作按钮 */}
            <div className="pt-3">
              {!user && isViewingOwnSpace ? (
                <button
                  type="button"
                  onClick={onOpenReaderPass}
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[12.5px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#171412]"
                >
                  <KeyRound className="size-3.5" />
                  <span>登录定制我的主页</span>
                </button>
              ) : user && isViewingOwnSpace ? (
                <button
                  type="button"
                  onClick={openEditProfile}
                  className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-canvas px-4 py-2 text-[12.5px] font-medium text-ink transition-colors hover:border-accent/55 hover:text-accent"
                >
                  <PenLine className="size-3.5" />
                  <span>编辑主页资料</span>
                </button>
              ) : null}
            </div>
          </div>


          {/* 名称、@handle、个性签名与统计 */}
          <div className="mt-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-2xl font-bold tracking-wide text-ink">
                {activeProfile?.display_name || (user ? displayName : "Marsflier 访客广场")}
              </h2>
              <span className="rounded-full border border-accent/35 bg-accent/10 px-2.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.2em] text-accent">
                {isViewingOwnSpace && isAdmin ? "CREATOR" : "GUEST PASS"}
              </span>
            </div>

            {activeProfile?.handle && (
              <p className="mt-0.5 font-mono text-[12px] text-muted">@{activeProfile.handle}</p>
            )}

            <p className="mt-3 max-w-2xl text-[14px] leading-6 text-ink/85">
              {activeProfile?.bio ||
                (user
                  ? "还没有填写个性签名。点击右上角「编辑主页资料」，换上你喜欢的头像、主页背景和一句话签名。"
                  : "这里是所有来访读者的独立创作与交流空间——与创作者 Marsflier 的策展画廊彼此独立，登录后即可定制你的 X 风格主页并发表作品。")}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-5 font-mono text-[12px] text-muted">
              <span>
                <strong className="text-ink">
                  {viewingUserId
                    ? posts.filter((p) => p.user_id === viewingUserId).length
                    : user
                      ? posts.filter((p) => p.user_id === user.id).length
                      : posts.length}
                </strong>{" "}
                篇访客作品
              </span>
              {isViewingOwnSpace && user && (
                <span>
                  <strong className="text-ink">{savedEntries.length}</strong> 篇收藏
                </span>
              )}
              <span className="text-[11px] text-muted/80">
                · 访客作品独立展示，所有评论由创作者精选审核后公开
              </span>
            </div>
          </div>
        </div>

        {/* X 风格底部 Tab 栏 */}
        {!viewingUserId && (
          <div className="grid grid-cols-3 border-t border-subtle text-[13px]">
            {(
              [
                { key: "feed", label: "访客广场", count: posts.length },
                {
                  key: "posts",
                  label: "我的作品",
                  count: user ? posts.filter((p) => p.user_id === user.id).length : 0,
                },
                { key: "saved", label: "我的收藏", count: savedEntries.length },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={cn(
                  "relative py-3.5 text-center font-medium transition-colors",
                  tab === item.key ? "text-ink" : "text-muted hover:bg-canvas/50 hover:text-ink",
                )}
              >
                <span>{item.label}</span>
                <span className="ml-1.5 font-mono text-[11px] text-muted">{item.count}</span>
                {tab === item.key && (
                  <motion.span
                    layoutId="community-tab-underline"
                    className="absolute inset-x-8 bottom-0 h-[2.5px] rounded-full bg-accent"
                  />
                )}
              </button>
            ))}
          </div>
        )}
      </section>

      {!viewingUserId && <Link href="/topics?view=square" className="block border-y border-subtle py-3 text-sm font-medium text-ink hover:text-accent">每周议题 · 浏览问答或提出你的问题 ↗</Link>}

      {/* 访客独立作品编辑器（清晰可见的输入区 + Markdown 工具栏 + 实时预览） */}
      {user && isViewingOwnSpace && tab !== "saved" && (
        <form
          onSubmit={handlePublishPost}
          className="overflow-hidden rounded-[24px] border border-accent/25 bg-card/95 p-5 shadow-card backdrop-blur-xl sm:p-6"
        >
          {/* 编辑器顶栏 */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {myProfile?.avatar_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={myProfile.avatar_url}
                  alt={displayName}
                  className="size-8 rounded-full border border-subtle object-cover"
                />
              ) : (
                <div className="grid size-8 place-items-center rounded-full border border-accent/35 bg-accent/12 font-serif text-xs font-bold text-accent">
                  {displayInitial}
                </div>
              )}
              <div>
                <p className="font-serif text-[14px] font-bold text-ink">
                  创作访客作品
                </p>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                  GUEST COMPOSER · 独立发布于访客广场
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="inline-flex rounded-full border border-subtle bg-canvas p-0.5 text-[11.5px]">
                <button
                  type="button"
                  onClick={() => setComposerTab("write")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-3 py-1 transition-colors",
                    composerTab === "write" ? "bg-ink text-canvas" : "text-muted hover:text-ink",
                  )}
                >
                  <PenLine className="size-3" />
                  <span>编辑</span>
                </button>
                <button
                  type="button"
                  onClick={() => setComposerTab("split")}
                  className={cn(
                    "hidden items-center gap-1 rounded-full px-3 py-1 transition-colors sm:inline-flex",
                    composerTab === "split" ? "bg-ink text-canvas" : "text-muted hover:text-ink",
                  )}
                >
                  <Columns2 className="size-3" />
                  <span>分屏</span>
                </button>
                <button
                  type="button"
                  onClick={() => setComposerTab("preview")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-3 py-1 transition-colors",
                    composerTab === "preview" ? "bg-ink text-canvas" : "text-muted hover:text-ink",
                  )}
                >
                  <Eye className="size-3" />
                  <span>预览</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setComposerExpanded((v) => !v)}
                title={composerExpanded ? "收起编辑框" : "展开大编辑框"}
                className="grid size-7 place-items-center rounded-full border border-subtle bg-canvas text-muted transition-colors hover:border-accent/45 hover:text-ink"
              >
                {composerExpanded ? (
                  <Minimize2 className="size-3.5" />
                ) : (
                  <Maximize2 className="size-3.5" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {/* 清晰边框的标题输入框 */}
            <input
              type="text"
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="输入作品标题（选填）"
              maxLength={80}
              className="w-full rounded-[14px] border border-subtle bg-canvas/85 px-4 py-2.5 font-serif text-[16px] font-bold text-ink placeholder:text-muted/55 transition-colors focus:border-accent focus:outline-none"
            />

            {/* 带 Obsidian 工具栏的正文编辑盒 */}
            <div className="overflow-visible rounded-[16px] border border-subtle bg-canvas/85 transition-colors focus-within:border-accent">
              <ObsidianToolbar
                value={postContent}
                setValue={setPostContent}
                textareaRef={postTextareaRef}
                onOpenZen={() => setGuestZenOpen(true)}
                compact
                extraRight={
                  <span className="font-mono text-[10.5px] text-muted/75">
                    {postContent.length} / 4000
                  </span>
                }
              />

              {composerTab === "write" ? (
                <textarea
                  ref={postTextareaRef}
                  rows={composerExpanded ? 11 : 5}
                  required
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  onKeyDown={(e) =>
                    handleObsidianKeyDown(e, postContent, setPostContent, postTextareaRef)
                  }
                  placeholder="在这里写下你的随想、摘录、摄影日记或长文…（支持 Obsidian 语法、==高亮==、Callout 与局部 $ 公式）"
                  maxLength={4000}
                  className="w-full resize-y bg-transparent px-4 py-3 text-[14.5px] leading-7 text-ink placeholder:text-muted/60 focus:outline-none"
                />
              ) : composerTab === "split" ? (
                <div className="grid divide-y divide-subtle/70 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                  <textarea
                    ref={postTextareaRef}
                    rows={composerExpanded ? 12 : 7}
                    required
                    value={postContent}
                    onChange={(e) => setPostContent(e.target.value)}
                    onKeyDown={(e) =>
                      handleObsidianKeyDown(e, postContent, setPostContent, postTextareaRef)
                    }
                    placeholder="左侧书写，右侧实时 Obsidian 渲染预览…"
                    maxLength={4000}
                    className="w-full resize-y bg-transparent px-4 py-3 font-mono text-[13.5px] leading-7 text-ink placeholder:text-muted/60 focus:outline-none"
                  />
                  <div className="max-h-[360px] overflow-y-auto px-4 py-3">
                    {postContent.trim() ? (
                      <MarkdownViewer content={postContent} dropCap={false} allEntries={allEntries} />
                    ) : (
                      <p className="text-[13px] text-muted">实时预览区…</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="min-h-[140px] px-4 py-3">
                  {postContent.trim() ? (
                    <MarkdownViewer content={postContent} dropCap={false} allEntries={allEntries} />
                  ) : (
                    <p className="text-[13.5px] text-muted">暂无可预览的正文内容。</p>
                  )}
                </div>
              )}
            </div>

            {postCoverUrl && (
              <div className="relative overflow-hidden rounded-[16px] border border-subtle bg-canvas">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={postCoverUrl}
                  alt="配图预览"
                  className="max-h-72 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPostCoverUrl("")}
                  aria-label="移除配图"
                  className="absolute right-2.5 top-2.5 grid size-7 place-items-center rounded-full bg-black/65 text-white hover:bg-black"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  ref={postImageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    const url = await uploadImage(f, "post");
                    if (url) setPostCoverUrl(url);
                  }}
                />
                <button
                  type="button"
                  onClick={() => postImageInputRef.current?.click()}
                  disabled={uploadingField === "post"}
                  className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-canvas px-3 py-1.5 text-[12px] text-muted transition-colors hover:border-accent/45 hover:text-accent disabled:opacity-50"
                >
                  {uploadingField === "post" ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="size-3.5" />
                  )}
                  <span>添加配图</span>
                </button>

                {POST_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setPostCategory(cat)}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[11.5px] transition-colors",
                      postCategory === cat
                        ? "bg-accent/18 font-medium text-accent"
                        : "text-muted hover:text-ink",
                    )}
                  >
                    #{cat}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={publishing || !postContent.trim()}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2 text-[12.5px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#171412] disabled:opacity-50"
              >
                {publishing ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Send className="size-3.5" />
                )}
                <span>发布到访客广场</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 数据库建表提醒（仅当尚未执行迁移 SQL 时友好提示） */}
      {missingTable && (
        <div className="rounded-[18px] border border-amber-500/35 bg-amber-500/10 px-5 py-4 text-[13px] leading-6 text-amber-700 dark:text-amber-300">
          访客社区数据表尚未在 Supabase 初始化。请先在 Supabase SQL Editor 运行建表 SQL 后刷新即可使用完整发帖与主页定制功能。
        </div>
      )}

      {/* Tab 内容区：收藏 vs 访客作品流 */}
      {tab === "saved" && !viewingUserId ? (
        <section className="space-y-3">
          {!user ? (
            <div className="rounded-[22px] border border-dashed border-subtle bg-card/50 px-6 py-12 text-center">
              <p className="text-[14px] text-muted">登录后即可查看你跨设备同步的收藏作品。</p>
              <button
                type="button"
                onClick={onOpenReaderPass}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2 text-[13px] text-canvas hover:bg-accent hover:text-[#171412]"
              >
                <KeyRound className="size-3.5" />
                <span>立即登录</span>
              </button>
            </div>
          ) : savedEntries.length === 0 ? (
            <div className="rounded-[22px] border border-dashed border-subtle bg-card/50 px-6 py-12 text-center text-[13.5px] text-muted">
              还没有收藏任何作品。打开任意文章点击右上角「收藏」即可收录在这里。
            </div>
          ) : (
            savedEntries.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectEntry(item)}
                className="group flex w-full items-center justify-between gap-4 rounded-[20px] border border-subtle bg-card/85 px-5 py-4 text-left shadow-card transition-colors hover:border-accent/45"
              >
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-accent">
                    <Bookmark className="size-3 fill-accent/30" />
                    {COLLECTION_MAP[resolveEntryCollection(item)].title}
                  </span>
                  <h3 className="mt-1 truncate font-serif text-[17px] font-bold text-ink group-hover:text-accent">
                    {item.title}
                  </h3>
                  <p className="mt-1 line-clamp-1 text-[13px] text-muted">{item.excerpt}</p>
                </div>
                <ArrowUpRight className="size-4 shrink-0 text-muted group-hover:text-accent" />
              </button>
            ))
          )}
        </section>
      ) : (
        <section className="space-y-4">
          {loadingPosts ? (
            <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-muted">
              <Loader2 className="size-4 animate-spin text-accent" />
              <span>正在加载访客广场…</span>
            </div>
          ) : visiblePosts.length === 0 ? (
            <div className="rounded-[22px] border border-dashed border-subtle bg-card/50 px-6 py-14 text-center">
              <p className="font-serif text-[16px] text-ink">
                {tab === "posts" ? "你还没有发布过访客作品" : "访客广场正等待第一篇灵感"}
              </p>
              <p className="mt-1.5 text-[13px] text-muted">
                {user
                  ? "在上方输入框写下第一篇随想或上传一张照片吧。"
                  : "登录后即可发布你的第一篇访客作品。"}
              </p>
            </div>
          ) : (
            visiblePosts.map((post) => {
              const prof = profilesMap[post.user_id];
              const authorName = prof?.display_name || post.author_name;
              const authorHandle = prof?.handle || post.author_handle;
              const authorAvatar = prof?.avatar_url || post.author_avatar;
              const canDelete = Boolean(user && (user.id === post.user_id || isAdmin));
              const commentsOpen = openCommentsId === post.id;

              return (
                <article
                  key={post.id}
                  className="rounded-[22px] border border-subtle bg-card/90 p-5 shadow-card backdrop-blur-xl transition-colors hover:border-accent/30"
                >
                  {/* 作者栏（带清晰 GUEST 访客标识，与创作者作品区分） */}
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setViewingUserId(post.user_id)}
                      className="group flex items-center gap-3 text-left"
                    >
                      {authorAvatar ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={authorAvatar}
                          alt={authorName}
                          className="size-10 rounded-full border border-subtle object-cover"
                        />
                      ) : (
                        <div className="grid size-10 place-items-center rounded-full border border-accent/30 bg-accent/10 font-serif text-sm font-bold text-accent">
                          {(authorName || "G").slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-serif text-[15px] font-bold text-ink group-hover:text-accent">
                            {authorName}
                          </span>
                          <span className="rounded-full border border-subtle bg-canvas px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                            GUEST · 访客
                          </span>
                          <span className="rounded-full bg-accent/12 px-2 py-0.5 text-[10.5px] text-accent">
                            #{post.category}
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-muted">
                          {authorHandle ? `@${authorHandle} · ` : ""}
                          {formatDate(post.created_at)}
                        </p>
                      </div>
                    </button>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => {
                          void handleDeletePost(post.id);
                        }}
                        title="删除作品"
                        className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-red-500/10 hover:text-red-500"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>

                  {/* 正文内容 */}
                  <div className="mt-3.5 space-y-3 pl-0 sm:pl-[52px]">
                    {post.title && (
                      <h3 className="font-serif text-[18px] font-bold leading-snug text-ink">
                        {post.title}
                      </h3>
                    )}
                    <MarkdownViewer content={post.content} />

                    {post.cover_url && (
                      <div className="overflow-hidden rounded-[16px] border border-subtle bg-canvas">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={post.cover_url}
                          alt={post.title || authorName}
                          loading="lazy"
                          className="max-h-[460px] w-full object-cover"
                        />
                      </div>
                    )}

                    {/* 底部评论触发条 */}
                    <div className="flex items-center gap-4 pt-1">
                      {user?.id!==post.user_id&&<ClipButton kind="guest" id={post.id} onLogin={onOpenReaderPass}/>}
                      <button
                        type="button"
                        onClick={() => setOpenCommentsId(commentsOpen ? null : post.id)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] transition-colors",
                          commentsOpen
                            ? "border-accent/45 bg-accent/10 text-accent"
                            : "border-subtle bg-canvas/70 text-muted hover:border-accent/35 hover:text-ink",
                        )}
                      >
                        <MessageSquare className="size-3.5" />
                        <span>{commentsOpen ? "收起精选评论" : "精选评论 / 写评论"}</span>
                      </button>
                    </div>

                    {/* 展开的精选评论模块（提交后由创作者在 /admin/interactions 审核精选） */}
                    {commentsOpen && (
                      <EntryEngagement slug={`guest-post:${post.id}`} compact />
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* 编辑个人资料弹窗（头像、主页背景、昵称、@handle、个性签名） */}
      <AnimatePresence>
        {editOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="编辑访客主页资料"
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.24, ease: EASE }}
              onSubmit={handleSaveProfile}
              data-lenis-prevent
              className="relative z-10 max-h-[88dvh] w-full max-w-[500px] overflow-y-auto rounded-[24px] border border-subtle bg-card p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-subtle pb-4">
                <h3 className="font-serif text-xl font-bold text-ink">定制你的访客主页</h3>
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="grid size-8 place-items-center rounded-full border border-subtle text-muted hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="mt-5 space-y-5">
                {/* 主页背景自定义 + 预设 */}
                <div>
                  <span className="mb-2 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                    主页背景（Banner）
                  </span>
                  <div
                    style={
                      isGradientBanner(editBanner)
                        ? { backgroundImage: editBanner }
                        : undefined
                    }
                    className="relative h-28 overflow-hidden rounded-[16px] border border-subtle bg-canvas bg-cover bg-center"
                  >
                    {editBanner && !isGradientBanner(editBanner) && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={editBanner} alt="背景预览" className="size-full object-cover" />
                    )}
                    <input
                      ref={bannerInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (!f) return;
                        const url = await uploadImage(f, "banner");
                        if (url) setEditBanner(url);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => bannerInputRef.current?.click()}
                      disabled={uploadingField === "banner"}
                      className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/35 text-[12.5px] font-medium text-white transition-colors hover:bg-black/50"
                    >
                      {uploadingField === "banner" ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Camera className="size-4" />
                      )}
                      <span>上传自定义背景图</span>
                    </button>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {PRESET_BANNERS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setEditBanner(p.value)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px]",
                          editBanner === p.value
                            ? "border-accent text-accent"
                            : "border-subtle text-muted hover:text-ink",
                        )}
                      >
                        <span
                          className="size-3 rounded-full"
                          style={{ backgroundImage: p.value }}
                        />
                        <span>{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 头像自定义 */}
                <div className="flex items-center gap-4">
                  <div className="relative">
                    {editAvatar ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={editAvatar}
                        alt="头像预览"
                        className="size-16 rounded-full border border-subtle object-cover"
                      />
                    ) : (
                      <div className="grid size-16 place-items-center rounded-full border border-accent/35 bg-accent/12 font-serif text-xl font-bold text-accent">
                        {(editName || "G").slice(0, 1).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (!f) return;
                        const url = await uploadImage(f, "avatar");
                        if (url) setEditAvatar(url);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={uploadingField === "avatar"}
                      className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-canvas px-3.5 py-1.5 text-[12px] text-ink hover:border-accent/50"
                    >
                      {uploadingField === "avatar" ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Camera className="size-3.5" />
                      )}
                      <span>上传新头像</span>
                    </button>
                    <p className="mt-1 text-[11px] text-muted">
                      支持 JPG / PNG / WebP，实时同步到侧边栏与作品卡片
                    </p>
                  </div>
                </div>

                {/* 昵称 & @handle */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                      昵称
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={32}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 text-[13.5px] text-ink focus:border-accent focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                      个性 ID (@handle)
                    </span>
                    <input
                      type="text"
                      maxLength={24}
                      value={editHandle}
                      onChange={(e) => setEditHandle(e.target.value)}
                      placeholder="your_handle"
                      className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 font-mono text-[13px] text-ink focus:border-accent focus:outline-none"
                    />
                  </label>
                </div>

                {/* 个性签名 */}
                <label className="block">
                  <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                    个性签名（Bio）
                  </span>
                  <textarea
                    rows={3}
                    maxLength={180}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder="用一句话介绍你自己…"
                    className="w-full resize-none rounded-[12px] border border-subtle bg-canvas p-3 text-[13.5px] leading-6 text-ink focus:border-accent focus:outline-none"
                  />
                </label>
              </div>

              {uploadError && (
                <p className="mt-4 rounded-[12px] border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-[12px] text-red-500">
                  {uploadError}
                </p>
              )}

              <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-subtle pt-4">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-full border border-subtle px-4 py-2 text-[12.5px] text-muted hover:text-ink"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2 text-[12.5px] font-medium text-canvas hover:bg-accent hover:text-[#171412] disabled:opacity-60"
                >
                  {savingProfile ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Check className="size-3.5" />
                  )}
                  <span>保存主页资料</span>
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* 访客全屏禅意专注写作模式（Zen Mode） */}
      {guestZenOpen && user && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="访客禅意专注写作模式"
          className="fixed inset-0 z-[80] flex flex-col bg-canvas text-ink"
        >
          {/* 极简顶栏 */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-subtle/60 px-5 py-3 sm:px-10">
            <div className="flex items-center gap-2.5 font-mono text-[11px] text-muted">
              <span className="uppercase tracking-[0.22em] text-accent">Guest Zen Mode</span>
              <span>·</span>
              <span>{postContent.replace(/\s+/g, "").length} 字</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* 环境白噪音（静谧 / 雨声 / 黑胶） */}
              <div className="liquid-glass-surface flex items-center gap-0.5 rounded-full p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => switchGuestAmbient("off")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-colors",
                    guestAmbient === "off"
                      ? "bg-accent text-[#171412]"
                      : "text-muted hover:text-ink",
                  )}
                >
                  <VolumeX className="size-3" />
                  <span className="hidden sm:inline">静谧</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchGuestAmbient("rain")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-colors",
                    guestAmbient === "rain"
                      ? "bg-accent text-[#171412]"
                      : "text-muted hover:text-ink",
                  )}
                >
                  <CloudRain className="size-3" />
                  <span className="hidden sm:inline">雨声</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchGuestAmbient("vinyl")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-colors",
                    guestAmbient === "vinyl"
                      ? "bg-accent text-[#171412]"
                      : "text-muted hover:text-ink",
                  )}
                >
                  <Disc3 className="size-3" />
                  <span className="hidden sm:inline">黑胶</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setGuestZenPreview((v) => !v)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11.5px] transition-colors",
                  guestZenPreview
                    ? "border-accent bg-accent/15 text-accent"
                    : "border-subtle bg-card text-muted hover:text-ink",
                )}
              >
                <Eye className="size-3.5" />
                <span>{guestZenPreview ? "返回编辑" : "预览效果"}</span>
              </button>

              <button
                type="button"
                disabled={publishing || !postContent.trim()}
                onClick={(e) => {
                  void handlePublishPost(e).then(() => {
                    setGuestZenOpen(false);
                    switchGuestAmbient("off");
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-[12px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#171412] disabled:opacity-45"
              >
                {publishing ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Send className="size-3.5" />
                )}
                <span>发布作品</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setGuestZenOpen(false);
                  switchGuestAmbient("off");
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-3 py-1.5 text-[12px] text-muted hover:border-accent/45 hover:text-ink"
              >
                <Minimize2 className="size-3.5" />
                <span>退出</span>
                <kbd className="hidden font-mono text-[10px] opacity-65 sm:inline">ESC</kbd>
              </button>
            </div>
          </div>

          {/* 居中沉浸纸面写作区 */}
          <div data-lenis-prevent className="flex-1 overflow-y-auto px-5 py-8 sm:px-10 sm:py-12">
            <div className="mx-auto flex h-full max-w-[740px] flex-col">
              <input
                type="text"
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder="输入作品标题（选填）…"
                maxLength={80}
                className="w-full border-0 bg-transparent font-serif text-2xl font-bold tracking-wide text-ink placeholder:text-muted/45 focus:outline-none sm:text-4xl"
              />

              <div className="mt-4 overflow-visible rounded-[14px] border border-subtle/60 bg-card/50">
                <ObsidianToolbar
                  value={postContent}
                  setValue={setPostContent}
                  textareaRef={guestZenTextareaRef}
                  compact
                />
              </div>

              {guestZenPreview ? (
                <div className="mt-6 flex-1 pb-12">
                  {postContent.trim() ? (
                    <MarkdownViewer content={postContent} dropCap={false} allEntries={allEntries} />
                  ) : (
                    <p className="text-sm text-muted">暂无内容可预览。</p>
                  )}
                </div>
              ) : (
                <textarea
                  ref={guestZenTextareaRef}
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  onKeyDown={(e) =>
                    handleObsidianKeyDown(e, postContent, setPostContent, guestZenTextareaRef)
                  }
                  maxLength={4000}
                  placeholder="此刻只有纸与墨… 支持 Obsidian 快捷键（⌘B/I/⇧H/⇧M）、Callout 标注框、==高亮== 与局部 $ 公式渲染。"
                  className="mt-6 min-h-[60vh] w-full flex-1 resize-none border-0 bg-transparent font-serif text-[17px] leading-[2.05] tracking-[0.015em] text-ink placeholder:text-muted/45 focus:outline-none"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* 轻量 Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full border border-accent/40 bg-card/95 px-5 py-2 text-[13px] text-ink shadow-xl backdrop-blur-xl"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
