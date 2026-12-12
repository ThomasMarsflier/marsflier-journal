"use client";

import { AnimatePresence, motion } from "framer-motion";
import { toBlob, toPng } from "html-to-image";
import { Check, Copy, Download, Loader2, Sparkles, X } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BrandEmblem } from "@/components/common/BrandEmblem";
import { EASE, formatDate } from "@/lib/motion";
import { cn } from "@/lib/utils";

type PosterRatio = "3:4" | "1:1";
type PosterPaper = "warm" | "charcoal";
type PosterLayout = "editorial-quote" | "minimal-margin";

export interface PosterExportModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  quote: string;
  slug: string;
  author?: string;
  date: string;
  category?: string;
}

export function PosterExportModal({
  open,
  onClose,
  title,
  quote,
  slug,
  author = "Marsflier",
  date,
  category = "随笔",
}: PosterExportModalProps) {
  const posterRef = useRef<HTMLDivElement>(null);

  const [ratio, setRatio] = useState<PosterRatio>("3:4");
  const [paper, setPaper] = useState<PosterPaper>("warm");
  const [layout, setLayout] = useState<PosterLayout>("editorial-quote");
  const [quoteDraft, setQuoteDraft] = useState<{ base: string; value: string } | null>(null);
  const [qrState, setQrState] = useState<{ url: string; domain: string }>({
    url: "",
    domain: "marsflier.site",
  });
  const [busy, setBusy] = useState<"download" | "copy" | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const editableQuote = quoteDraft && quoteDraft.base === quote ? quoteDraft.value : quote;
  const qrDataUrl = qrState.url;
  const shareDomain = qrState.domain;

  // 生成真实可扫描的二维码
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://marsflier.site";
    const fullUrl = `${origin}/entry/${slug}`;
    const domain = origin.replace(/^https?:\/\//, "");

    const darkColor = paper === "warm" ? "#1C1917" : "#F2EFE9";
    QRCode.toDataURL(fullUrl, {
      width: 144,
      margin: 1,
      color: {
        dark: darkColor,
        light: "#00000000",
      },
    })
      .then((url) => {
        if (!cancelled) setQrState({ url, domain });
      })
      .catch(() => {
        if (!cancelled) setQrState({ url: "", domain });
      });

    return () => {
      cancelled = true;
    };
  }, [open, slug, paper]);

  // ESC 关闭
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback((cur) => (cur === msg ? null : cur)), 2400);
  };

  const handleDownloadPng = async () => {
    if (!posterRef.current) return;
    setBusy("download");
    try {
      const dataUrl = await toPng(posterRef.current, {
        pixelRatio: 3,
        cacheBust: true,
      });
      const link = document.createElement("a");
      link.download = `${slug}-${ratio.replace(":", "x")}-${paper}.png`;
      link.href = dataUrl;
      link.click();
      showFeedback("高清 3× PNG 已保存到本地");
    } catch {
      showFeedback("导出失败，请稍后重试");
    } finally {
      setBusy(null);
    }
  };

  const handleCopyImage = async () => {
    if (!posterRef.current) return;
    setBusy("copy");
    try {
      const blob = await toBlob(posterRef.current, {
        pixelRatio: 3,
        cacheBust: true,
      });
      if (!blob) throw new Error("empty blob");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      showFeedback("高清海报已复制到剪贴板");
    } catch {
      showFeedback("当前浏览器不支持直接复制图片，请点击「保存高清 PNG」");
    } finally {
      setBusy(null);
    }
  };

  const isWarm = paper === "warm";
  const bgHex = isWarm ? "#F6F4EF" : "#121110";
  const fgHex = isWarm ? "#1C1917" : "#F2EFE9";
  const mutedHex = isWarm ? "#78716C" : "#9C948A";
  const accentHex = isWarm ? "#C2593F" : "#E07A5F";
  const borderHex = isWarm ? "rgba(28, 25, 23, 0.12)" : "rgba(255, 248, 240, 0.12)";

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          key="poster-export-modal"
          role="dialog"
          aria-modal="true"
          aria-label="金句与随笔海报生成器"
          className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.32, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            data-lenis-prevent
            className="relative z-10 flex max-h-[92dvh] w-full max-w-[880px] flex-col overflow-hidden rounded-[26px] border border-subtle bg-glass shadow-2xl backdrop-blur-2xl"
          >
            {/* 顶栏：标题 + 3 组切换器 */}
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle bg-card/75 px-5 py-3.5 backdrop-blur-xl">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-accent" strokeWidth={1.7} />
                <span className="font-serif text-[15px] font-semibold tracking-wide">
                  金句海报工坊
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* 1. 画幅比例 */}
                <div className="flex items-center rounded-full border border-subtle bg-canvas p-0.5 text-[11.5px]">
                  {(
                    [
                      ["3:4", "3:4 竖图"],
                      ["1:1", "1:1 方图"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setRatio(val)}
                      className={cn(
                        "rounded-full px-2.5 py-1 transition-colors",
                        ratio === val ? "bg-ink text-canvas" : "text-muted hover:text-ink",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* 2. 纸张底色 */}
                <div className="flex items-center rounded-full border border-subtle bg-canvas p-0.5 text-[11.5px]">
                  {(
                    [
                      ["warm", "暖棉纸"],
                      ["charcoal", "炭墨黑"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPaper(val)}
                      className={cn(
                        "rounded-full px-2.5 py-1 transition-colors",
                        paper === val ? "bg-accent text-[#FBF3EA]" : "text-muted hover:text-ink",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* 3. 排版版式 */}
                <div className="flex items-center rounded-full border border-subtle bg-canvas p-0.5 text-[11.5px]">
                  {(
                    [
                      ["editorial-quote", "杂志引用"],
                      ["minimal-margin", "极简留白"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setLayout(val)}
                      className={cn(
                        "rounded-full px-2.5 py-1 transition-colors",
                        layout === val ? "bg-ink text-canvas" : "text-muted hover:text-ink",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭海报工坊"
                  className="grid size-8 place-items-center rounded-full border border-subtle bg-card text-muted transition-colors hover:text-ink"
                >
                  <X className="size-4" strokeWidth={1.6} />
                </button>
              </div>
            </header>

            {/* 主体：左侧海报预览 + 右侧微调与导出 */}
            <div className="grid flex-1 gap-6 overflow-y-auto p-5 sm:p-7 md:grid-cols-[1fr_260px]">
              {/* 海报画布居中预览 */}
              <div className="flex items-center justify-center rounded-[20px] border border-subtle bg-canvas/70 p-4 sm:p-6">
                <div
                  ref={posterRef}
                  style={{
                    backgroundColor: bgHex,
                    color: fgHex,
                    borderColor: borderHex,
                  }}
                  className={cn(
                    "relative flex w-full max-w-[360px] flex-col justify-between overflow-hidden rounded-[6px] border p-8 shadow-2xl transition-all duration-300",
                    ratio === "3:4" ? "aspect-[3/4]" : "aspect-square",
                  )}
                >
                  {/* 内嵌 SVG 细噪点纸张纹理（导出时一并渲染到 PNG） */}
                  <svg
                    aria-hidden
                    className="pointer-events-none absolute inset-0 size-full"
                    style={{ opacity: isWarm ? 0.045 : 0.06 }}
                  >
                    <filter id="poster-paper-grain">
                      <feTurbulence
                        type="fractalNoise"
                        baseFrequency="0.85"
                        numOctaves="3"
                        stitchTiles="stitch"
                      />
                      <feColorMatrix type="saturate" values="0" />
                    </filter>
                    <rect width="100%" height="100%" filter="url(#poster-paper-grain)" />
                  </svg>

                  {/* 柔和环境光斑 */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -left-16 -top-16 size-52 rounded-full blur-3xl"
                    style={{
                      backgroundColor: isWarm ? "#F2B48C" : "#C8642E",
                      opacity: isWarm ? 0.14 : 0.16,
                    }}
                  />

                  {layout === "editorial-quote" ? (
                    /* 版式 A：杂志引用风 */
                    <>
                      <div className="relative flex items-center justify-between">
                        <span
                          className="font-mono text-[10px] uppercase tracking-[0.28em]"
                          style={{ color: mutedHex }}
                        >
                          {category} · EXCERPT
                        </span>
                        <span
                          className="font-mono text-[10px] tracking-[0.18em]"
                          style={{ color: mutedHex }}
                        >
                          {formatDate(date)}
                        </span>
                      </div>

                      <div className="relative my-auto flex flex-col items-center py-4 text-center">
                        <span
                          aria-hidden
                          className="mb-2 font-serif text-[52px] leading-[0.7]"
                          style={{ color: accentHex, opacity: 0.65 }}
                        >
                          “
                        </span>
                        <p className="whitespace-pre-line font-serif text-[19px] leading-[1.85] tracking-[0.04em] [text-wrap:balance]">
                          {editableQuote || title}
                        </p>
                        <div
                          className="mt-5 h-[1.5px] w-8"
                          style={{ backgroundColor: accentHex }}
                        />
                      </div>

                      <div
                        className="relative flex items-end justify-between gap-3 border-t pt-4"
                        style={{ borderColor: borderHex }}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-serif text-[13px] font-semibold tracking-wide">
                            《{title}》
                          </div>
                          <div
                            className="mt-1 font-mono text-[10px] tracking-[0.12em]"
                            style={{ color: mutedHex }}
                          >
                            {author} · {shareDomain}
                          </div>
                        </div>

                        {qrDataUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={qrDataUrl}
                            alt="文章二维码"
                            className="size-11 shrink-0 rounded-[4px]"
                          />
                        )}
                      </div>
                    </>
                  ) : (
                    /* 版式 B：极简留白风 */
                    <>
                      <div className="relative flex items-center gap-2">
                        <span
                          className="inline-block h-[1.5px] w-5"
                          style={{ backgroundColor: accentHex }}
                        />
                        <span
                          className="font-mono text-[10px] uppercase tracking-[0.24em]"
                          style={{ color: mutedHex }}
                        >
                          {author}
                        </span>
                      </div>

                      <div className="relative my-auto py-5 text-left">
                        <p className="whitespace-pre-line font-serif text-[18px] leading-[1.9] tracking-[0.03em]">
                          {editableQuote || title}
                        </p>
                        <p
                          className="mt-4 font-serif text-[12.5px]"
                          style={{ color: mutedHex }}
                        >
                          ——《{title}》
                        </p>
                      </div>

                      <div className="relative flex items-end justify-between gap-3 pt-3">
                        <div className="flex items-center gap-2.5">
                          {qrDataUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={qrDataUrl}
                              alt="文章二维码"
                              className="size-10 shrink-0"
                            />
                          )}
                          <div
                            className="font-mono text-[9.5px] leading-4 tracking-wider"
                            style={{ color: mutedHex }}
                          >
                            <div>{shareDomain}</div>
                            <div>{formatDate(date)}</div>
                          </div>
                        </div>

                        <div style={{ color: accentHex }}>
                          <BrandEmblem className="size-9" />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* 右侧文案微调与高清导出操作 */}
              <div className="flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <label className="block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                    海报文案（可随时微调）
                  </label>
                  <textarea
                    rows={6}
                    value={editableQuote}
                    onChange={(e) => setQuoteDraft({ base: quote, value: e.target.value })}
                    placeholder="输入想印在海报上的金句…"
                    className="w-full resize-none rounded-[14px] border border-subtle bg-card p-3.5 font-serif text-[13.5px] leading-6 text-ink focus:border-accent/50 focus:outline-none"
                  />
                  <p className="text-[11.5px] leading-5 text-muted">
                    导出分辨率为 3× 视网膜高清 PNG，适配小红书、抖音图文与朋友圈直发。
                  </p>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={handleDownloadPng}
                    className="flex w-full items-center justify-center gap-2 rounded-[14px] bg-ink px-4 py-3 text-[13.5px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#FBF3EA] disabled:opacity-60"
                  >
                    {busy === "download" ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Download className="size-4" strokeWidth={1.7} />
                    )}
                    <span>保存高清 PNG</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={handleCopyImage}
                    className="flex w-full items-center justify-center gap-2 rounded-[14px] border border-subtle bg-card px-4 py-2.5 text-[13px] text-ink transition-colors hover:border-accent/40 disabled:opacity-60"
                  >
                    {busy === "copy" ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Copy className="size-3.5" strokeWidth={1.6} />
                    )}
                    <span>复制图片到剪贴板</span>
                  </button>

                  {feedback && (
                    <div className="flex items-center justify-center gap-1.5 pt-1 text-[12px] text-accent">
                      <Check className="size-3.5" strokeWidth={2} />
                      <span>{feedback}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
