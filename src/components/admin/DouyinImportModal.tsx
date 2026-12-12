"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Check,
  ImagePlus,
  Link2,
  Loader2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { parseDouyinText, type ParsedDouyinContent } from "@/lib/douyin-parser";
import { EASE } from "@/lib/motion";
import { uploadToMediaBucket } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";

export interface ImportedDouyinDraft {
  title: string;
  excerpt: string;
  contentMd: string;
  tags: string[];
  coverUrl: string;
}

interface DouyinImportModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (draft: ImportedDouyinDraft) => void;
  confirmLabel?: string;
}

export function DouyinImportModal({
  open,
  onClose,
  onImport,
  confirmLabel = "一键填入编辑器",
}: DouyinImportModalProps) {
  const imagesInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<"link" | "manual">("link");
  const [rawInput, setRawInput] = useState("");
  const [keepCitation, setKeepCitation] = useState(false);

  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ParsedDouyinContent | null>(null);

  // 模式二：长图文 + 批量配图
  const [manualText, setManualText] = useState("");
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);

  const resetAll = () => {
    setRawInput("");
    setResult(null);
    setError(null);
    setManualText("");
    setUploadedUrls([]);
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const handleParseLink = async () => {
    if (!rawInput.trim()) {
      setError("请先粘贴从抖音复制的分享口令或链接。");
      return;
    }
    setParsing(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/admin/import-douyin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw: rawInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "解析失败，请稍后重试。");
        return;
      }
      setResult(data as ParsedDouyinContent);
    } catch {
      setError("网络请求失败，请检查本地服务是否运行。");
    } finally {
      setParsing(false);
    }
  };

  const handleConfirmLinkImport = () => {
    if (!result) return;
    let body = result.contentMd;
    if (keepCitation && result.sourceUrl) {
      body = `${body}\n\n---\n\n> 原载于抖音：[查看原作品](${result.sourceUrl})`;
    }
    onImport({
      title: result.title,
      excerpt: result.excerpt,
      contentMd: body,
      tags: result.tags,
      coverUrl: result.coverUrl,
    });
    handleClose();
  };

  const handleBatchImages = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (list.length === 0) return;

    setUploadingImages(true);
    setError(null);
    const urls: string[] = [];
    for (const file of list) {
      const res = await uploadToMediaBucket(file, "inline");
      if (res.error) {
        setError(res.error);
        break;
      }
      if (res.url) urls.push(res.url);
    }
    setUploadingImages(false);
    if (urls.length > 0) {
      setUploadedUrls((prev) => [...prev, ...urls]);
    }
  };

  const handleConfirmManualImport = () => {
    if (!manualText.trim() && uploadedUrls.length === 0) {
      setError("请至少粘贴随笔文字或上传一张配图。");
      return;
    }
    const parsed = parseDouyinText(manualText);
    const imageMarkdown = uploadedUrls
      .map((url, idx) => `![配图 ${idx + 1}](${url})`)
      .join("\n\n");
    const combinedBody = [parsed.contentMd, imageMarkdown].filter(Boolean).join("\n\n");

    onImport({
      title: parsed.title,
      excerpt: parsed.excerpt,
      contentMd: combinedBody,
      tags: parsed.tags,
      coverUrl: uploadedUrls[0] || "",
    });
    handleClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          key="douyin-import-modal"
          role="dialog"
          aria-modal="true"
          aria-label="一键导入抖音随笔"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.28, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            data-lenis-prevent
            className="relative z-10 flex max-h-[88dvh] w-full max-w-[640px] flex-col overflow-hidden rounded-[24px] border border-subtle bg-glass shadow-2xl backdrop-blur-2xl"
          >
            {/* 顶栏 */}
            <header className="flex items-center justify-between border-b border-subtle bg-card/80 px-6 py-4 backdrop-blur-xl">
              <div className="flex items-center gap-2.5">
                <Sparkles className="size-4 text-accent" strokeWidth={1.7} />
                <div>
                  <h2 className="font-serif text-[16px] font-semibold tracking-wide">
                    一键导入抖音随笔
                  </h2>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                    Douyin to Digital Garden
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="关闭导入弹窗"
                className="grid size-8 place-items-center rounded-full border border-subtle bg-card text-muted hover:text-ink"
              >
                <X className="size-4" strokeWidth={1.6} />
              </button>
            </header>

            {/* 双模式切换 */}
            <div className="border-b border-subtle px-6 py-3">
              <div className="inline-flex rounded-full border border-subtle bg-canvas p-1 text-[12.5px]">
                <button
                  type="button"
                  onClick={() => {
                    setTab("link");
                    setError(null);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 transition-colors",
                    tab === "link" ? "bg-ink text-canvas" : "text-muted hover:text-ink",
                  )}
                >
                  <Link2 className="size-3.5" strokeWidth={1.6} />
                  <span>粘贴分享口令 / 链接</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("manual");
                    setError(null);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 transition-colors",
                    tab === "manual" ? "bg-ink text-canvas" : "text-muted hover:text-ink",
                  )}
                >
                  <ImagePlus className="size-3.5" strokeWidth={1.6} />
                  <span>全文 + 批量配图排版</span>
                </button>
              </div>
            </div>

            {/* 内容区 */}
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {tab === "link" ? (
                <>
                  <div>
                    <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                      在抖音 App 点「分享 → 复制链接」，直接粘贴到下方
                    </label>
                    <textarea
                      rows={4}
                      value={rawInput}
                      onChange={(e) => setRawInput(e.target.value)}
                      placeholder={
                        "例如：6.15 复制打开抖音，看看【Marsflier的作品】把生活过成一篇不必迎合算法的随笔 #慢阅读 #随笔 https://v.douyin.com/xxxx/"
                      }
                      className="w-full resize-none rounded-[14px] border border-subtle bg-card p-3.5 text-[13.5px] leading-6 text-ink placeholder:text-muted/60 focus:border-accent/50 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-muted">
                      <input
                        type="checkbox"
                        checked={keepCitation}
                        onChange={(e) => setKeepCitation(e.target.checked)}
                        className="accent-[var(--accent)]"
                      />
                      <span>文末保留「原载于抖音」出处链接</span>
                    </label>

                    <button
                      type="button"
                      disabled={parsing}
                      onClick={handleParseLink}
                      className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#FBF3EA] disabled:opacity-60"
                    >
                      {parsing ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="size-3.5" strokeWidth={1.7} />
                      )}
                      <span>{parsing ? "正在解析…" : "一键解析"}</span>
                    </button>
                  </div>

                  {/* 解析预览卡片 */}
                  {result && (
                    <div className="space-y-3 rounded-[18px] border border-subtle bg-card p-4 shadow-card">
                      {result.warning && (
                        <div className="rounded-[10px] border border-accent/25 bg-accent/8 px-3 py-2 text-[12px] leading-5 text-ink/85">
                          {result.warning}
                        </div>
                      )}

                      <div className="flex items-start gap-3.5">
                        {result.coverUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={result.coverUrl}
                            alt="解析封面"
                            className="aspect-[3/4] w-16 shrink-0 rounded-[10px] border border-subtle object-cover"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">
                            解析结果预览
                          </div>
                          <h3 className="mt-1 font-serif text-[16px] font-bold text-ink">
                            {result.title}
                          </h3>
                          <p className="mt-1 line-clamp-3 whitespace-pre-line text-[13px] leading-6 text-muted">
                            {result.contentMd}
                          </p>
                          {result.tags.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {result.tags.map((t) => (
                                <span
                                  key={t}
                                  className="rounded-full border border-subtle bg-canvas px-2 py-0.5 font-mono text-[10.5px] text-muted"
                                >
                                  #{t}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex justify-end border-t border-subtle pt-3">
                        <button
                          type="button"
                          onClick={handleConfirmLinkImport}
                          className="inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-[13px] font-medium text-[#FBF3EA] transition-opacity hover:opacity-90"
                        >
                          <Check className="size-4" strokeWidth={1.8} />
                          <span>{confirmLabel}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                      粘贴抖音图文完整文字（自动提取首行标题与 #标签）
                    </label>
                    <textarea
                      rows={6}
                      value={manualText}
                      onChange={(e) => setManualText(e.target.value)}
                      placeholder={"第一行会自动识别为标题\n\n这里粘贴你在抖音写好的随笔段落…\n\n#慢阅读 #随笔 #生活记录"}
                      className="w-full resize-none rounded-[14px] border border-subtle bg-card p-3.5 text-[13.5px] leading-7 text-ink placeholder:text-muted/60 focus:border-accent/50 focus:outline-none"
                    />
                  </div>

                  {/* 批量上传多图 */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                        批量上传配图（首张自动作为封面，全部按序插入正文）
                      </label>
                      <input
                        ref={imagesInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files) void handleBatchImages(e.target.files);
                          e.target.value = "";
                        }}
                      />
                      <button
                        type="button"
                        disabled={uploadingImages}
                        onClick={() => imagesInputRef.current?.click()}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-accent hover:underline"
                      >
                        {uploadingImages ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Upload className="size-3" />
                        )}
                        <span>选择多张图片</span>
                      </button>
                    </div>

                    {uploadedUrls.length > 0 && (
                      <div className="grid grid-cols-4 gap-2">
                        {uploadedUrls.map((url, idx) => (
                          <div
                            key={url}
                            className="relative aspect-[3/4] overflow-hidden rounded-[10px] border border-subtle"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={url} alt={`配图 ${idx + 1}`} className="size-full object-cover" />
                            <button
                              type="button"
                              onClick={() =>
                                setUploadedUrls((prev) => prev.filter((u) => u !== url))
                              }
                              className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-black/60 text-white"
                            >
                              <X className="size-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      disabled={uploadingImages}
                      onClick={handleConfirmManualImport}
                      className="inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-[13px] font-medium text-[#FBF3EA] transition-opacity hover:opacity-90 disabled:opacity-60"
                    >
                      <Check className="size-4" strokeWidth={1.8} />
                      <span>{confirmLabel}</span>
                    </button>
                  </div>
                </>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-[12px] border border-red-500/25 bg-red-500/8 px-3.5 py-2.5 text-[12.5px] text-red-700 dark:text-red-300">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
