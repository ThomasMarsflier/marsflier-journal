"use client";

import { ArrowUpRight, Check, Copy, Terminal } from "lucide-react";
import { useState } from "react";
import { COLLECTION_MAP } from "@/lib/collections";
import type { ContentCollection } from "@/lib/types";

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/**
 * 为不同内容集锦（LUMINAIRES / DISCOURSE / VIBE PROMPTS / ENGINEERING / STUDY NOTES）
 * 渲染专属的杂志铭牌与交互块（同时用于编辑器实时预览与前台阅读页）。
 */
export function CollectionMetaPlaque({
  collection,
  meta,
}: {
  collection: ContentCollection;
  meta?: Record<string, unknown>;
}) {
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  if (!meta) return null;

  const colDef = COLLECTION_MAP[collection];

  if (collection === "figures") {
    const name = str(meta.figure_name);
    const era = str(meta.figure_era);
    const role = str(meta.figure_role);
    const quote = str(meta.figure_quote);
    if (!name && !era && !role && !quote) return null;

    return (
      <div className="mb-7 rounded-[20px] border border-accent/30 bg-accent/[0.06] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-accent">
          <span>{colDef.title} · DOSSIER</span>
          {era && <span>{era}</span>}
        </div>
        {(name || role) && (
          <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            {name && <h4 className="font-serif text-xl font-bold text-ink">{name}</h4>}
            {role && <span className="font-mono text-[11.5px] text-muted">{role}</span>}
          </div>
        )}
        {quote && (
          <blockquote className="mt-3.5 border-l-2 border-accent/60 pl-4 font-serif text-[15px] italic leading-7 text-ink/90">
            “{quote}”
          </blockquote>
        )}
      </div>
    );
  }

  if (collection === "politics") {
    const stance = str(meta.stance);
    const region = str(meta.region);
    const contextEvent = str(meta.context_event);
    if (!stance && !region && !contextEvent) return null;

    return (
      <div className="mb-7 rounded-[20px] border border-subtle bg-canvas/80 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
          <span className="text-accent">{colDef.title} · OP-ED BRIEF</span>
          {region && <span>{region}</span>}
        </div>
        {stance && (
          <p className="mt-3 font-serif text-[16px] font-semibold leading-relaxed text-ink">
            {stance}
          </p>
        )}
        {contextEvent && (
          <p className="mt-2 font-mono text-[11.5px] text-muted">
            Context · {contextEvent}
          </p>
        )}
      </div>
    );
  }

  if (collection === "prompts") {
    const model = str(meta.prompt_model);
    const category = str(meta.prompt_category);
    const useCase = str(meta.prompt_use_case);
    const body = str(meta.prompt_body);
    if (!model && !category && !useCase && !body) return null;

    const handleCopy = async () => {
      if (!body) return;
      try {
        await navigator.clipboard.writeText(body);
        setCopiedPrompt(true);
        window.setTimeout(() => setCopiedPrompt(false), 1800);
      } catch {
        /* ignore */
      }
    };

    return (
      <div className="mb-7 overflow-hidden rounded-[20px] border border-accent/35 bg-[#121110] text-[#F2EFE9] shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.2em]">
            <Terminal className="size-3.5 text-accent" strokeWidth={1.8} />
            <span className="text-accent">{colDef.title}</span>
            {model && (
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] text-white/80">
                {model}
              </span>
            )}
            {category && (
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] text-white/65">
                {category}
              </span>
            )}
          </div>

          {body && (
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-white transition-colors hover:border-accent hover:bg-accent hover:text-[#171412]"
            >
              {copiedPrompt ? (
                <>
                  <Check className="size-3" strokeWidth={2} />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="size-3" strokeWidth={1.8} />
                  <span>Copy Prompt</span>
                </>
              )}
            </button>
          )}
        </div>

        {useCase && (
          <div className="border-b border-white/8 px-5 py-2.5 text-[12px] text-white/70">
            Use Case · {useCase}
          </div>
        )}

        {body && (
          <pre className="max-h-[340px] overflow-auto whitespace-pre-wrap break-words p-5 font-mono text-[12.5px] leading-6 text-[#EDE6DA]">
            {body}
          </pre>
        )}
      </div>
    );
  }

  if (collection === "tech") {
    const stack = str(meta.tech_stack);
    const repo = str(meta.repo_url);
    const level = str(meta.tech_level);
    if (!stack && !repo && !level) return null;

    const stackItems = stack
      .split(/[,，·/|]/)
      .map((s) => s.trim())
      .filter(Boolean);

    return (
      <div className="mb-7 rounded-[20px] border border-subtle bg-canvas/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.24em]">
          <span className="text-accent">{colDef.title} · SPEC</span>
          {level && <span className="text-muted">{level}</span>}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {stackItems.map((item) => (
              <span
                key={item}
                className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 font-mono text-[11px] text-accent"
              >
                {item}
              </span>
            ))}
          </div>
          {repo && (
            <a
              href={repo}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-subtle bg-card px-3 py-1 font-mono text-[11px] text-ink transition-colors hover:border-accent/50 hover:text-accent"
            >
              <span>Repository / Demo</span>
              <ArrowUpRight className="size-3.5" />
            </a>
          )}
        </div>
      </div>
    );
  }

  if (collection === "study") {
    const subject = str(meta.study_subject);
    const source = str(meta.study_source);
    const mastery = str(meta.study_status);
    if (!subject && !source && !mastery) return null;

    return (
      <div className="mb-7 rounded-[20px] border border-subtle bg-canvas/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.24em]">
          <span className="text-accent">{colDef.title} · INDEX</span>
          {mastery && (
            <span className="rounded-full border border-accent/35 bg-accent/10 px-2.5 py-0.5 text-accent">
              {mastery}
            </span>
          )}
        </div>
        <div className="mt-2.5 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[13px]">
          {subject && (
            <span className="font-serif text-[16px] font-semibold text-ink">{subject}</span>
          )}
          {source && <span className="font-mono text-[11.5px] text-muted">Source · {source}</span>}
        </div>
      </div>
    );
  }

  return null;
}
