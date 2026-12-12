import { useId } from "react";
import type { CoverTemplate } from "@/lib/types";
import { formatDate } from "@/lib/motion";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------
 * 无图自动杂志封面引擎
 * 使用容器查询单位（cqw），同一封面在卡片与阅读浮层中都能等比缩放。
 * ------------------------------------------------------------------ */

export interface AutoEditorialCoverProps {
  template: CoverTemplate;
  title: string;
  excerpt?: string;
  date: string;
  tags?: string[];
  issue?: number;
  readingMinutes?: number;
  className?: string;
}

/** 精装书脊高光 + 纸面内描边 */
function BindingSheen() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.05)]"
      style={{
        background:
          "linear-gradient(90deg, rgba(0,0,0,0.10) 0%, rgba(0,0,0,0) 3.5%, rgba(255,255,255,0.08) 4.5%, rgba(255,255,255,0) 8%)",
      }}
    />
  );
}

export function AutoEditorialCover(props: AutoEditorialCoverProps) {
  const { template, className } = props;
  return (
    <div className={cn("@container relative size-full select-none overflow-hidden", className)}>
      {template === "editorial-classic" && <Classic {...props} />}
      {template === "editorial-minimal" && <Minimal {...props} />}
      {template === "editorial-accent" && <Accent {...props} />}
      <BindingSheen />
    </div>
  );
}

const pad = (n = 1) => String(n).padStart(2, "0");

/* ---------------- 1. editorial-classic：衬线居中 ---------------- */
function Classic({ title, excerpt, date, tags, issue, readingMinutes }: AutoEditorialCoverProps) {
  return (
    <div className="absolute inset-0 bg-[#EEE7DB] text-[#1C1917] dark:bg-[#24201C] dark:text-[#EDE6DA]">
      {/* 双线边框 */}
      <div className="absolute inset-[5cqw] border-[0.6cqw] border-double border-current opacity-25" />

      <div className="absolute inset-[9cqw] flex flex-col items-center text-center">
        <div className="flex w-full items-center gap-[2.5cqw] font-mono text-[2.6cqw] uppercase tracking-[0.4em] opacity-70">
          <span className="h-px flex-1 bg-current opacity-40" />
          Ink Journal
          <span className="h-px flex-1 bg-current opacity-40" />
        </div>
        <div className="mt-[2cqw] font-mono text-[2.4cqw] tracking-[0.3em] opacity-50">
          VOL.{pad(issue)} · {date.slice(0, 4)}
        </div>

        <div className="flex flex-1 flex-col items-center justify-center">
          {tags?.[0] && (
            <span className="mb-[4cqw] font-serif text-[3cqw] tracking-[0.5em] text-[#C2593F] dark:text-[#E07A5F]">
              {tags[0]}
            </span>
          )}
          <h3 className="font-serif text-[11cqw] font-bold leading-[1.22] tracking-[0.06em] [text-wrap:balance]">
            {title}
          </h3>
          <div className="my-[5cqw] font-serif text-[3.4cqw] tracking-[0.6em] text-[#C2593F] dark:text-[#E07A5F]">
            — ❦ —
          </div>
          {excerpt && (
            <p className="line-clamp-3 max-w-[85%] font-serif text-[3.5cqw] leading-[1.75] opacity-65">
              {excerpt}
            </p>
          )}
        </div>

        <div className="flex w-full justify-between font-mono text-[2.4cqw] uppercase tracking-[0.2em] opacity-55">
          <span>{formatDate(date)}</span>
          {readingMinutes && <span>{readingMinutes} min read</span>}
        </div>
      </div>
    </div>
  );
}

/* ---------------- 2. editorial-minimal：极简左对齐大字报 ---------------- */
function Minimal({ title, date, tags, issue }: AutoEditorialCoverProps) {
  return (
    <div className="absolute inset-0 bg-[#1C1917] text-[#F4EFE6] dark:bg-[#EAE4DA] dark:text-[#1C1917]">
      <div className="absolute inset-[8cqw] flex flex-col">
        <div className="flex items-start justify-between">
          <div className="font-mono text-[2.6cqw] uppercase leading-[1.7] tracking-[0.25em] opacity-60">
            Ink Journal
            <br />
            Issue {pad(issue)}
          </div>
          <span
            className="font-mono text-[22cqw] font-bold leading-[0.8] tracking-tighter text-transparent"
            style={{ WebkitTextStroke: "0.35cqw currentColor", opacity: 0.35 }}
          >
            {pad(issue)}
          </span>
        </div>

        <div className="mt-auto">
          <span className="mb-[5cqw] block h-[1.2cqw] w-[14cqw] bg-[#C2593F] dark:bg-[#C2593F]" />
          <h3 className="font-serif text-[15cqw] font-black leading-[1.08] tracking-[0.02em] [text-wrap:balance]">
            {title}
          </h3>
          <div className="mt-[6cqw] flex items-center justify-between border-t border-current/20 pt-[3.5cqw] font-mono text-[2.5cqw] uppercase tracking-[0.22em] opacity-60">
            <span>{tags?.slice(0, 2).join(" / ")}</span>
            <span>{formatDate(date)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 3. editorial-accent：陶土红丝带印章 ---------------- */
function Accent({ title, excerpt, date, issue }: AutoEditorialCoverProps) {
  const pathId = useId().replace(/:/g, "");
  return (
    <div className="absolute inset-0 bg-[#C2593F] text-[#FBF3EA] dark:bg-[#A9503A]">
      {/* 竖向丝带 */}
      <div className="absolute inset-y-0 left-[9cqw] flex w-[10cqw] flex-col items-center bg-[#8F3B29]/70 pt-[7cqw] shadow-[0_0_3cqw_rgba(0,0,0,0.15)]">
        <span className="font-serif text-[3.2cqw] tracking-[0.6em] [writing-mode:vertical-rl]">特辑 · 刊</span>
        {/* 燕尾 */}
        <div
          className="absolute -bottom-px left-0 h-[7cqw] w-full bg-[#C2593F] dark:bg-[#A9503A]"
          style={{ clipPath: "polygon(0 100%, 50% 0, 100% 100%)" }}
        />
      </div>

      {/* 圆形印章 */}
      <div className="absolute right-[8cqw] top-[8cqw] size-[26cqw] -rotate-12 opacity-90">
        <svg viewBox="0 0 100 100" className="size-full">
          <defs>
            <path id={pathId} d="M50,50 m-37,0 a37,37 0 1,1 74,0 a37,37 0 1,1 -74,0" />
          </defs>
          <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="50" cy="50" r="28" fill="none" stroke="currentColor" strokeWidth="0.8" />
          <text fontSize="8.6" letterSpacing="3.2" fill="currentColor" style={{ fontFamily: "var(--font-mono)" }}>
            <textPath href={`#${pathId}`}>INK JOURNAL · SPECIAL · {pad(issue)} ·</textPath>
          </text>
          <text
            x="50"
            y="50"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="26"
            fontWeight="700"
            fill="currentColor"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            墨
          </text>
        </svg>
      </div>

      <div className="absolute inset-y-[8cqw] left-[25cqw] right-[8cqw] flex flex-col justify-end">
        <span className="mb-[4cqw] font-mono text-[2.5cqw] uppercase tracking-[0.3em] opacity-75">
          Special Issue · No.{pad(issue)}
        </span>
        <h3 className="font-serif text-[12cqw] font-bold leading-[1.2] tracking-[0.04em] [text-wrap:balance]">
          {title}
        </h3>
        {excerpt && (
          <p className="mt-[4cqw] line-clamp-3 font-serif text-[3.4cqw] leading-[1.8] opacity-80">{excerpt}</p>
        )}
        <div className="mt-[6cqw] border-t border-current/30 pt-[3cqw] font-mono text-[2.5cqw] tracking-[0.2em] opacity-75">
          {formatDate(date)}
        </div>
      </div>
    </div>
  );
}
