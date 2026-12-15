"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import {
  Check,
  Code2,
  Film,
  Globe,
  Mail,
  Pause,
  Play,
  Rss,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { useLenis } from "lenis/react";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { FILTERS } from "@/components/gallery/FloatingSidebar";
import { PortalRotaryDial } from "@/components/portal/PortalRotaryDial";
import type { GalleryFilter, Profile } from "@/lib/types";

interface InterludePortalProps {
  portalRef: RefObject<HTMLElement | null>;
  galleryRef: RefObject<HTMLElement | null>;
  profile: Profile;
  onEnterSection: (filter: GalleryFilter) => void;
}

function getSocialIcon(label: string, href: string) {
  const lower = label.toLowerCase();
  if (lower.includes("github")) return Code2;
  if (lower.includes("rss") || href.includes("feed.xml")) return Rss;
  if (lower.includes("mail") || href.startsWith("mailto:")) return Mail;
  return Globe;
}

export function InterludePortal({
  portalRef,
  galleryRef,
  profile,
  onEnterSection,
}: InterludePortalProps) {
  const lenis = useLenis();
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  // 绑定第 3 屏画廊从底部升起时的滚动进度（0 = 刚触底，1 = 完全覆盖第 2 屏）
  const { scrollYProgress: exitProgress } = useScroll({
    target: galleryRef,
    offset: ["start end", "start start"],
  });

  // 电影景深退场：纯 GPU 合成缩放与透明度渐隐，手机端 120Hz 零掉帧
  const bgScale = useTransform(exitProgress, [0, 1], [1, 0.93]);
  const bgOpacity = useTransform(exitProgress, [0, 0.85, 1], [1, 0.45, 0.18]);
  const uiOpacity = useTransform(exitProgress, [0, 0.45], [1, 0]);
  const uiY = useTransform(exitProgress, [0, 0.45], [0, -36]);
  const uiScale = useTransform(exitProgress, [0, 0.45], [1, 0.94]);
  const curtainScrimOpacity = useTransform(exitProgress, [0, 1], [0, 0.65]);

  // 按 URL 去重汇总所有已配置的循环视频，避免相同视频重复解码
  const uniqueVideos = useMemo(() => {
    const urls = new Set<string>();
    if (profile.portal_video_url?.trim()) {
      urls.add(profile.portal_video_url.trim());
    }
    const sectionMap = profile.portal_section_videos ?? {};
    for (const { key } of FILTERS) {
      const url = sectionMap[key]?.trim();
      if (url) urls.add(url);
    }
    return Array.from(urls);
  }, [profile.portal_video_url, profile.portal_section_videos]);

  const hasAnyVideo = uniqueVideos.length > 0;

  const [activeFilter, setActiveFilter] = useState<GalleryFilter>("all");
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [isPortalNear, setIsPortalNear] = useState(false);
  const [isPortalVisible, setIsPortalVisible] = useState(false);
  // 根据当前激活视频上方区域的实时亮度，动态切换花体字色（亮背景深墨 / 暮色象牙白 / 暗夜暖珠光）
  const [headlineTone, setHeadlineTone] = useState<"dark-ink" | "ivory" | "pearl">("pearl");
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // 视口可见性监听：只有滑动接近第 2 屏时才加载/播放背景视频，离开第 2 屏后自动暂停，显著加快手机端首屏打开速度
  useEffect(() => {
    const el = portalRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const fallback = window.setTimeout(() => {
        setIsPortalNear(true);
        setIsPortalVisible(true);
      }, 0);
      return () => window.clearTimeout(fallback);
    }
    const nearObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsPortalNear(true);
      },
      { rootMargin: "240px 0px" },
    );
    const visibleObserver = new IntersectionObserver(
      ([entry]) => {
        setIsPortalVisible(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    nearObserver.observe(el);
    visibleObserver.observe(el);
    return () => {
      nearObserver.disconnect();
      visibleObserver.disconnect();
    };
  }, [portalRef]);

  // 根据当前转盘指向的分区决定激活的视频 URL；若未单独配置，平滑回退到默认视频
  const activeVideoUrl: string | null = useMemo(() => {
    if (!hasAnyVideo) return null;
    const specific = profile.portal_section_videos?.[activeFilter]?.trim();
    if (specific) return specific;
    if (profile.portal_video_url?.trim()) return profile.portal_video_url.trim();
    return uniqueVideos[0] ?? null;
  }, [
    hasAnyVideo,
    activeFilter,
    profile.portal_section_videos,
    profile.portal_video_url,
    uniqueVideos,
  ]);

  // 同步当前激活视频的播放/暂停与静音状态（离开第 2 屏自动暂停，释放手机 GPU 与解码器）
  useEffect(() => {
    for (const url of uniqueVideos) {
      const el = videoRefs.current[url];
      if (!el) continue;
      const isActive = url === activeVideoUrl;
      el.muted = isMuted || !isActive;
      if (isPlaying && isPortalVisible && isActive) {
        if (el.paused) {
          el.play().catch(() => {
            /* 忽略浏览器自动播放策略拦截 */
          });
        }
      } else if (!el.paused) {
        el.pause();
      }
    }
  }, [activeVideoUrl, isMuted, isPlaying, isPortalVisible, uniqueVideos]);

  // 仅当第 2 屏在视口内时采样视频顶部亮度（节流至 750ms），避免后台空转阻塞手机滑动
  useEffect(() => {
    if (!activeVideoUrl || !isPortalVisible) return;
    if (!sampleCanvasRef.current) {
      const c = document.createElement("canvas");
      c.width = 16;
      c.height = 6;
      sampleCanvasRef.current = c;
    }
    const canvas = sampleCanvasRef.current;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const sampleOnce = () => {
      const video = videoRefs.current[activeVideoUrl];
      if (!video || video.readyState < 2 || video.videoWidth === 0) return;
      try {
        // 采样视频顶部中央 60% 宽 × 32% 高区域（即花体标语背后的精确像素）
        const sx = Math.floor(video.videoWidth * 0.2);
        const sy = Math.floor(video.videoHeight * 0.04);
        const sw = Math.floor(video.videoWidth * 0.6);
        const sh = Math.floor(video.videoHeight * 0.32);
        ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let lumSum = 0;
        const count = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          // Rec. 709 相对亮度
          lumSum += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
        }
        const avgLum = lumSum / count;
        if (avgLum > 0.48) {
          setHeadlineTone("dark-ink");
        } else if (avgLum > 0.22) {
          setHeadlineTone("ivory");
        } else {
          setHeadlineTone("pearl");
        }
      } catch {
        // 跨域视频无 CORS 头时优雅保持象牙白
        setHeadlineTone("ivory");
      }
    };

    sampleOnce();
    const timer = window.setInterval(sampleOnce, 750);
    return () => window.clearInterval(timer);
  }, [activeVideoUrl, isPlaying, isPortalVisible]);

  const portalHeadline = profile.portal_headline?.trim() || "Embrace your own life";
  const headlineStyle =
    headlineTone === "dark-ink"
      ? {
          color: "#171412",
          textShadow: "0 2px 26px rgba(255, 252, 245, 0.55), 0 1px 2px rgba(255, 255, 255, 0.35)",
        }
      : headlineTone === "ivory"
        ? {
            color: "#FBF8F3",
            textShadow: "0 4px 28px rgba(0, 0, 0, 0.48), 0 1px 6px rgba(0, 0, 0, 0.32)",
          }
        : {
            color: "#F5EFE6",
            textShadow:
              "0 0 38px rgba(242, 226, 204, 0.34), 0 4px 26px rgba(0, 0, 0, 0.58)",
          };

  const emailLink = profile.socials.find((s) => s.href.startsWith("mailto:"));
  const emailAddress = emailLink ? emailLink.href.replace(/^mailto:/i, "") : null;
  const externalSocials = profile.socials.filter((s) => !s.href.startsWith("mailto:"));

  const enterSection = (target: GalleryFilter) => {
    onEnterSection(target);
    const el = galleryRef.current;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { duration: 1.35, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else el.scrollIntoView({ behavior: "smooth" });
  };

  const handleCopyEmail = async () => {
    if (!emailAddress) return;
    try {
      await navigator.clipboard.writeText(emailAddress);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <section
      ref={portalRef}
      id="portal"
      aria-label="入口门厅"
      className="relative top-0 z-10 flex h-[78svh] min-h-[520px] md:sticky md:h-[100svh] md:min-h-[600px] flex-col justify-between overflow-hidden rounded-t-[32px] border-t border-white/10 bg-[#08080C] text-[#F7F5F0] shadow-[0_-28px_90px_rgba(0,0,0,0.65)]"
    >
      {/* 顶部微光细线 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-16 top-0 z-20 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
      />

      {/* 全幅多通道自动循环视频背景层（纯 GPU 合成缩放与渐隐，手机端零掉帧） */}
      <motion.div
        aria-hidden
        style={{ scale: bgScale, opacity: bgOpacity }}
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden will-change-transform"
      >
        {/* 底层高清静态兜底图 */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={profile.gallery_banner_url}
          alt=""
          className={`size-full object-cover object-center transition-opacity duration-700 ${
            hasAnyVideo ? "opacity-35" : "opacity-78"
          }`}
        />

        {/* 按需加载当前激活视频：接近第 2 屏时才挂载，避免首屏抢占手机带宽 */}
        {isPortalNear && activeVideoUrl && (
          <video
            key={activeVideoUrl}
            ref={(node) => {
              videoRefs.current[activeVideoUrl] = node;
            }}
            src={activeVideoUrl}
            poster={profile.gallery_banner_url}
            autoPlay
            loop
            muted={isMuted}
            playsInline
            preload="metadata"
            className="absolute inset-0 size-full object-cover object-center opacity-92 transition-opacity duration-500"
          />
        )}

        {/* 极轻边缘暗角，保留画面通透感 */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/55" />
      </motion.div>

      {/* 第 3 屏升起时的柔和暗幕压深，增强层次纵深 */}
      <motion.div
        aria-hidden
        style={{ opacity: curtainScrimOpacity }}
        className="pointer-events-none absolute inset-0 z-[5] bg-[#06060A]"
      />

      {/* 顶部栏：右上角极简液态玻璃视频控制图标 + 上方居中的自适应花体英文标语 */}
      <div className="relative z-10 flex flex-col">
        <motion.div
          style={{ opacity: uiOpacity, y: uiY }}
          className="flex justify-end px-6 pt-6 sm:px-8 sm:pt-8"
        >
        <div className="flex items-center gap-2">
          {hasAnyVideo ? (
            <>
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                title={isPlaying ? "暂停视频" : "播放视频"}
                aria-label={isPlaying ? "暂停背景视频" : "播放背景视频"}
                className="liquid-glass-surface--dark liquid-glass-btn grid size-9 place-items-center rounded-full text-white/90 hover:scale-105 hover:text-white"
              >
                {isPlaying ? (
                  <Pause className="size-4" strokeWidth={1.6} />
                ) : (
                  <Play className="size-4 translate-x-[1px]" strokeWidth={1.6} />
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsMuted((prev) => !prev)}
                title={isMuted ? "开启声音" : "静音"}
                aria-label={isMuted ? "开启声音" : "静音"}
                className="liquid-glass-surface--dark liquid-glass-btn grid size-9 place-items-center rounded-full text-white/90 hover:scale-105 hover:text-white"
              >
                {isMuted ? (
                  <VolumeX className="size-4" strokeWidth={1.6} />
                ) : (
                  <Volume2 className="size-4" strokeWidth={1.6} />
                )}
              </button>
            </>
          ) : (
            <Link
              href="/admin/profile"
              title="前往后台上传各分区悬停视频"
              aria-label="前往后台上传各分区悬停视频"
              className="liquid-glass-surface--dark liquid-glass-btn grid size-9 place-items-center rounded-full text-white/85 hover:scale-105 hover:text-white"
            >
              <Film className="size-4" strokeWidth={1.6} />
            </Link>
          )}
        </div>
        </motion.div>

        {/* 上方自适应花体标语（随背景视频明暗实时变色） */}
        <motion.div
          style={{ opacity: uiOpacity, y: uiY, scale: uiScale }}
          className="pointer-events-none mx-auto mt-2 max-w-[90vw] px-6 text-center sm:mt-4"
        >
          <h2
            data-headline-tone={headlineTone}
            className="font-script select-none text-[2.85rem] font-normal leading-[1.12] tracking-[0.02em] transition-[color,text-shadow] duration-700 ease-out sm:text-[4.25rem] md:text-[5.25rem]"
            style={{
              fontFamily: 'var(--font-script), "Snell Roundhand", "Apple Chancery", cursive',
              ...headlineStyle,
            }}
          >
            {portalHeadline}
          </h2>
        </motion.div>
      </div>

      {/* 左侧半露出大尺寸光学液态玻璃转盘（滚轮转动切换视频，点击焦点项直接进入分区） */}
      <PortalRotaryDial
        activeFilter={activeFilter}
        onActiveChange={setActiveFilter}
        onEnterSection={enterSection}
        exitOpacity={uiOpacity}
        exitScale={uiScale}
      />

      {/* 右下角极简联系方式胶囊 */}
      <motion.div
        style={{ opacity: uiOpacity, y: uiY, scale: uiScale }}
        className="relative z-10 flex justify-end px-6 pb-7 sm:px-8 sm:pb-8"
      >
        <div className="liquid-glass-surface--dark flex items-center gap-0.5 rounded-full p-1">
          {emailAddress && (
            <button
              type="button"
              onClick={handleCopyEmail}
              title={copiedEmail ? `已复制 ${emailAddress}` : `复制邮箱 ${emailAddress}`}
              aria-label={`复制邮箱 ${emailAddress}`}
              className="grid size-7 place-items-center rounded-full text-white/65 transition-all duration-200 hover:bg-white/14 hover:text-white"
            >
              {copiedEmail ? (
                <Check className="size-3.5 text-emerald-400" strokeWidth={2} />
              ) : (
                <Mail className="size-3.5" strokeWidth={1.55} />
              )}
            </button>
          )}

          {externalSocials.map((s) => {
            const Icon = getSocialIcon(s.label, s.href);
            return (
              <a
                key={s.label}
                href={s.href}
                target={s.href.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
                title={s.label}
                aria-label={s.label}
                className="grid size-7 place-items-center rounded-full text-white/65 transition-all duration-200 hover:bg-white/14 hover:text-white"
              >
                <Icon className="size-3.5" strokeWidth={1.55} />
              </a>
            );
          })}
        </div>
      </motion.div>
    </section>
  );
}
