"use client";

import {
  ArrowRight,
  BookOpen,
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useState } from "react";
import { CollectionIcon } from "@/components/common/CollectionIcon";
import { COLLECTION_MAP } from "@/lib/collections";
import type { AspectRatio, ContentCollection, DbCardType } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface ImportedWikiDraft {
  collection: ContentCollection;
  cardType: DbCardType;
  aspectRatio: AspectRatio;
  title: string;
  excerpt: string;
  coverUrl: string;
  contentMd: string;
  tags: string[];
  meta: Record<string, unknown>;
  sourceUrl: string;
}

interface WikiSearchHit {
  title: string;
  description: string;
  thumbnail?: string;
  url: string;
  lang: "zh" | "en";
}

const SUITABLE_COLLECTIONS: {
  key: ContentCollection;
  sample: string;
}[] = [
  { key: "figures", sample: "理查德·费曼" },
  { key: "study", sample: "黎曼猜想" },
  { key: "politics", sample: "威斯特伐利亚和约" },
  { key: "tech", sample: "Transformer模型" },
  { key: "media", sample: "百年孤独" },
  { key: "essay", sample: "存在主义" },
];

export function WikiImportModal({
  open,
  defaultCollection = "figures",
  onClose,
  onImport,
  confirmLabel = "一键填入工作台",
}: {
  open: boolean;
  defaultCollection?: ContentCollection;
  onClose: () => void;
  onImport: (draft: ImportedWikiDraft) => void;
  confirmLabel?: string;
}) {
  const safeDefault: ContentCollection = SUITABLE_COLLECTIONS.some(
    (c) => c.key === defaultCollection,
  )
    ? defaultCollection
    : "figures";

  const [targetCollection, setTargetCollection] = useState<ContentCollection>(safeDefault);
  const [lang, setLang] = useState<"zh" | "en">("zh");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [importingTitle, setImportingTitle] = useState<string | null>(null);
  const [results, setResults] = useState<WikiSearchHit[]>([]);
  const [previewDraft, setPreviewDraft] = useState<ImportedWikiDraft | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const activeColDef = COLLECTION_MAP[targetCollection];
  const sampleWord =
    SUITABLE_COLLECTIONS.find((c) => c.key === targetCollection)?.sample ?? "理查德·费曼";

  const runSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (!q) return;
    setError(null);
    setPreviewDraft(null);
    setSearching(true);
    try {
      // 如果直接贴了维基链接，一步到位解析成草稿预览
      if (/wikipedia\.org\/wiki\//i.test(q)) {
        await fetchDraft(q, lang);
        return;
      }

      const res = await fetch(
        `/api/admin/wiki-import?q=${encodeURIComponent(q)}&lang=${lang}`,
      );
      const data = (await res.json()) as { results?: WikiSearchHit[]; error?: string };
      if (!res.ok || data.error) {
        setError(data.error || "搜索失败，请稍后重试");
        setResults([]);
        return;
      }
      setResults(data.results ?? []);
      if ((data.results ?? []).length === 0) {
        setError("没有找到相关词条，可以换个关键词或切换中/英文维基。");
      }
    } catch {
      setError("网络异常，无法连接站内维基导入接口。");
    } finally {
      setSearching(false);
    }
  };

  const fetchDraft = async (input: string, useLang: "zh" | "en") => {
    setError(null);
    setImportingTitle(input);
    try {
      const res = await fetch("/api/admin/wiki-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input,
          lang: useLang,
          collection: targetCollection,
        }),
      });
      const data = (await res.json()) as { draft?: ImportedWikiDraft; error?: string };
      if (!res.ok || !data.draft) {
        setError(data.error || "解析词条失败");
        return;
      }
      setPreviewDraft(data.draft);
    } catch {
      setError("网络异常，词条解析失败。");
    } finally {
      setImportingTitle(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="维基百科一键导入"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-[760px] flex-col overflow-hidden rounded-[26px] border border-subtle bg-card text-ink shadow-2xl"
      >
        {/* 顶栏 */}
        <header className="flex items-center justify-between gap-3 border-b border-subtle px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-full border border-accent/40 bg-accent/12 text-accent">
              <Globe className="size-4" strokeWidth={1.7} />
            </span>
            <div>
              <h2 className="font-serif text-[17px] font-bold tracking-wide">
                WIKIPEDIA IMPORT · 维基百科一键导入
              </h2>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                Auto-extract cover, structured notes & collection metadata
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭维基导入弹窗"
            className="grid size-8 place-items-center rounded-full border border-subtle text-muted hover:border-accent/45 hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </header>

        {/* 主内容区 */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* 1. 选择目标内容集锦 */}
          <div>
            <label className="mb-2 block font-mono text-[10.5px] uppercase tracking-[0.22em] text-muted">
              1. TARGET COLLECTION · 导入到哪个集锦（自动匹配专属字段）
            </label>
            <div className="flex flex-wrap gap-1.5">
              {SUITABLE_COLLECTIONS.map(({ key }) => {
                const def = COLLECTION_MAP[key];
                const active = targetCollection === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setTargetCollection(key);
                      setPreviewDraft(null);
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] transition-colors",
                      active
                        ? "border-accent bg-accent font-medium text-[#171412]"
                        : "border-subtle bg-canvas text-muted hover:border-accent/40 hover:text-ink",
                    )}
                  >
                    <CollectionIcon collection={key} className="size-3.5" />
                    <span>{def.title}</span>
                    <span className="font-sans text-[10.5px] normal-case opacity-75">
                      {def.zhHint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. 语言切换 + 词条搜索 / URL 粘贴 */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-muted">
                2. SEARCH OR PASTE URL · 输入词条名或直接粘贴维基链接
              </label>
              <div className="inline-flex rounded-full border border-subtle bg-canvas p-0.5 font-mono text-[10.5px]">
                <button
                  type="button"
                  onClick={() => setLang("zh")}
                  className={cn(
                    "rounded-full px-2.5 py-0.5 transition-colors",
                    lang === "zh" ? "bg-ink text-canvas" : "text-muted hover:text-ink",
                  )}
                >
                  中文维基
                </button>
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={cn(
                    "rounded-full px-2.5 py-0.5 transition-colors",
                    lang === "en" ? "bg-ink text-canvas" : "text-muted hover:text-ink",
                  )}
                >
                  English
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch();
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`例如：${sampleWord}，或粘贴 https://zh.wikipedia.org/wiki/...`}
                  className="w-full rounded-full border border-subtle bg-canvas py-2.5 pl-10 pr-4 text-[13.5px] text-ink placeholder:text-muted/60 focus:border-accent/55 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={searching || !query.trim()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#171412] disabled:opacity-50"
              >
                {searching ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Sparkles className="size-3.5" />
                )}
                <span>搜索 / 解析</span>
              </button>
            </form>

            {/* 快捷示例词 */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted">
              <span>试试：</span>
              {SUITABLE_COLLECTIONS.map(({ key, sample }) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setTargetCollection(key);
                    setQuery(sample);
                    void runSearch(sample);
                  }}
                  className="rounded-full border border-subtle bg-canvas px-2.5 py-0.5 text-[11px] text-muted transition-colors hover:border-accent/45 hover:text-ink"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {/* 错误提示 */}
          {error && (
            <div className="rounded-[14px] border border-red-500/35 bg-red-500/10 px-4 py-3 text-[12.5px] text-red-500 dark:text-red-300">
              {error}
            </div>
          )}

          {/* 3. 解析预览卡片 */}
          {previewDraft && (
            <div className="rounded-[20px] border border-accent/40 bg-accent/[0.06] p-5">
              <div className="flex flex-col gap-4 sm:flex-row">
                {previewDraft.coverUrl ? (
                  <div className="aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-[12px] border border-subtle bg-canvas">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewDraft.coverUrl}
                      alt={previewDraft.title}
                      className="size-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="grid aspect-[3/4] w-24 shrink-0 place-items-center rounded-[12px] border border-subtle bg-canvas text-accent/60">
                    <BookOpen className="size-6" strokeWidth={1.4} />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-accent/40 bg-accent/15 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
                      {activeColDef.title}
                    </span>
                    <span className="font-mono text-[10.5px] text-muted">
                      约 {previewDraft.contentMd.length} 字 · {previewDraft.tags.length} 个标签
                    </span>
                    <a
                      href={previewDraft.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[10.5px] text-muted hover:text-accent"
                    >
                      <span>原词条</span>
                      <ExternalLink className="size-3" />
                    </a>
                  </div>

                  <h3 className="font-serif text-xl font-bold text-ink">{previewDraft.title}</h3>
                  <p className="line-clamp-3 text-[13px] leading-6 text-muted">
                    {previewDraft.excerpt}
                  </p>

                  {/* 自动提取的专属元数据预览 */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {Object.entries(previewDraft.meta)
                      .filter(([k, v]) => k !== "collection" && typeof v === "string" && v.trim())
                      .slice(0, 4)
                      .map(([k, v]) => (
                        <span
                          key={k}
                          className="rounded-full border border-subtle bg-card px-2.5 py-0.5 font-mono text-[10.5px] text-muted"
                        >
                          {String(v).slice(0, 36)}
                        </span>
                      ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-accent/20 pt-3.5">
                <button
                  type="button"
                  onClick={() => setPreviewDraft(null)}
                  className="rounded-full border border-subtle bg-card px-4 py-1.5 text-[12.5px] text-muted hover:text-ink"
                >
                  重新选择
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onImport(previewDraft);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-1.5 text-[13px] font-medium text-[#171412] transition-opacity hover:opacity-90"
                >
                  <Check className="size-3.5" strokeWidth={2} />
                  <span>{confirmLabel}</span>
                </button>
              </div>
            </div>
          )}

          {/* 4. 候选搜索列表 */}
          {!previewDraft && results.length > 0 && (
            <div className="space-y-2">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                CANDIDATES · 点击词条立即提取为 {activeColDef.title} 草稿
              </p>
              <ul className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[18px] border border-subtle bg-canvas/60">
                {results.map((hit) => {
                  const busy = importingTitle === hit.title;
                  return (
                    <li key={`${hit.lang}-${hit.title}`}>
                      <button
                        type="button"
                        disabled={Boolean(importingTitle)}
                        onClick={() => void fetchDraft(hit.title, hit.lang)}
                        className="group flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-card disabled:opacity-60"
                      >
                        {hit.thumbnail ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={hit.thumbnail}
                            alt=""
                            className="size-11 shrink-0 rounded-[10px] border border-subtle object-cover"
                          />
                        ) : (
                          <span className="grid size-11 shrink-0 place-items-center rounded-[10px] border border-subtle bg-card text-muted">
                            <Globe className="size-4" strokeWidth={1.5} />
                          </span>
                        )}

                        <div className="min-w-0 flex-1">
                          <p className="truncate font-serif text-[15px] font-semibold text-ink group-hover:text-accent">
                            {hit.title}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-[12px] text-muted">
                            {hit.description || hit.url}
                          </p>
                        </div>

                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-subtle bg-card px-3 py-1 font-mono text-[10.5px] text-muted transition-colors group-hover:border-accent/50 group-hover:text-accent">
                          {busy ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <>
                              <span>解析</span>
                              <ArrowRight className="size-3" />
                            </>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
