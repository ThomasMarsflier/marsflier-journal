"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Compass, ChevronDown } from "lucide-react";
import { discover, matchesTopic } from "@/lib/discovery";
import type { Entry, GalleryFilter } from "@/lib/types";
import { EditionStrip } from "@/components/site/Edition";
import s from "./discovery.module.css";

export const modes = ["浏览", "报刊", "极简", "速览"] as const;
export type Mode = (typeof modes)[number];
export function useMode() {
  const [mode, set] = useState<Mode>("浏览");
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const value = localStorage.getItem("marsflier:display");
        set(modes.find((m) => m === value) ?? "浏览");
      } catch {}
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  function select(m: Mode) {
    set(m);
    try {
      localStorage.setItem("marsflier:display", m);
    } catch {}
  }
  return { mode, select };
}

export function Density({ mode, select }: { mode: Mode; select: (m: Mode) => void }) {
  return (
    <div className={s.density} role="group" aria-label="阅读布局">
      {modes.map((m) => (
        <button key={m} aria-pressed={mode === m} onClick={() => select(m)}>
          {m}
        </button>
      ))}
    </div>
  );
}

const colors: Record<string, string> = {
  数学: "indigo",
  计算机: "teal",
  阅读: "ochre",
  人文: "plum",
  摄影: "vermilion",
  生活: "sage",
  学习: "indigo",
};

type Props = {
  initialTopic?: string;
  entries: Entry[];
  mode: Mode;
  select: (m: Mode) => void;
  onSelectEntry?: (e: Entry) => void;
  onOpenSearch: () => void;
  onJumpSection?: (f: GalleryFilter) => void;
  onEnterCommunity: () => void;
};

function day(e: Entry) {
  return e.created_at.slice(0, 10).replaceAll("-", ".");
}

function ink(t: string) {
  return "var(--ink-" + (colors[t] ?? "vermilion") + ")";
}

/** 防止未命名闪念的长首句撑爆头条或列表标题 */
function formatHeadline(title: string, max = 38): string {
  const clean = title.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).trimEnd()}…`;
}

export function Discovery({
  initialTopic = "",
  entries,
  mode,
  select,
  onSelectEntry,
  onJumpSection,
  onEnterCommunity,
}: Props) {
  const { rows, topics } = useMemo(() => discover(entries), [entries]);
  const [topic, pick] = useState(initialTopic);
  const [offset, move] = useState(0);
  const [solo, toggle] = useState(false);
  const [count, limit] = useState(5);
  const section = useRef<HTMLDivElement>(null);
  const active = topic;
  const labels = active && !topics.includes(active) ? [active, ...topics] : topics;
  const matches = active ? rows.filter((r) => matchesTopic(r, active)) : rows;
  const pos = offset % Math.max(1, matches.length);
  const lead = matches[pos];
  const list = mode === "极简" && !solo ? matches : matches.filter((r) => r !== lead);

  function change(t: string) {
    pick(t);
    move(0);
    limit(5);
  }
  function step(n: number) {
    move((pos + n + matches.length) % matches.length);
  }

  return (
    <div
      className={s.page}
      ref={section}
      onKeyDown={(e) => {
        if (!solo || !lead) return;
        if (e.key === "Escape") toggle(false);
        if (e.key === "ArrowLeft") step(-1);
        if (e.key === "ArrowRight") step(1);
      }}
    >
      <nav id="journal-topics" className={s.toolbar} aria-label="兴趣导航">
        <div className={s.topics}>
          {["", ...labels].map((t) => (
            <button key={t} aria-pressed={active === t} onClick={() => change(t)}>
              {t && <i style={{ background: ink(t) }} />}
              {t || "全部"}
            </button>
          ))}
        </div>
        <div className={s.tools}>
          <button disabled={!lead} aria-pressed={solo} onClick={() => toggle(!solo)}>
            <Compass size={15} />
            {solo ? "退出聚焦" : "聚焦"}
          </button>
          <div className={s.desktopOnly}>
            <Density
              mode={mode}
              select={(m) => {
                toggle(false);
                select(m);
              }}
            />
          </div>
        </div>
      </nav>

      {!lead ? (
        <p className={s.empty}>这个版面还没有公开文章，可以先逛逛读者副刊。</p>
      ) : (
        (mode === "浏览" || solo) && (
          <section className={s.feature} aria-label="今日选读">
            <button
              className={s.picture}
              onClick={() => onSelectEntry?.(lead.entry)}
              aria-label={"阅读" + lead.entry.title}
            >
              <img
                key={lead.entry.id}
                src={lead.entry.cover_url || "/images/lakeside.svg"}
                alt=""
                referrerPolicy="no-referrer"
              />
            </button>
            <div className={s.copy} aria-live="polite">
              <small style={{ color: ink(active || lead.topics[0]) }}>
                {solo ? "聚焦阅读" : "本期头条"}　/　{active || lead.topics[0]}
              </small>
              <button
                key={lead.entry.id}
                className={s.title}
                onClick={() => onSelectEntry?.(lead.entry)}
              >
                {formatHeadline(lead.entry.title, 44)}
              </button>
              {lead.entry.excerpt && lead.entry.excerpt !== lead.entry.title && (
                <p>{lead.entry.excerpt}</p>
              )}
              <div className={s.baseline}>
                <button onClick={() => onSelectEntry?.(lead.entry)}>
                  阅读文章 <ArrowUpRight size={16} />
                </button>
                {matches.length > 1 && (
                  <div className={s.step}>
                    <button aria-label="上一篇" onClick={() => step(-1)}>
                      <ArrowLeft size={15} />
                    </button>
                    <span>
                      {pos + 1} / {matches.length}
                    </span>
                    <button aria-label="下一篇" onClick={() => step(1)}>
                      <ArrowRight size={15} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>
        )
      )}

      {!solo && (
        <>
          {!!list.length && (
            <section className={s.index}>
              <h2>
                {active || "本期"}
                {mode === "极简" ? "索引" : "选读"} <span>共 {matches.length} 篇</span>
              </h2>
              {list.slice(0, count).map(({ entry: e, topics: rowLabels }) => (
                <div key={e.id} className={s.line}>
                  <button onClick={() => onSelectEntry?.(e)}>
                    <span style={{ color: ink(active || rowLabels[0]) }}>
                      {active || rowLabels[0]}
                    </span>
                    <strong>{formatHeadline(e.title, 38)}</strong>
                    <time>{day(e)}</time>
                    <ArrowUpRight size={15} />
                  </button>
                  {mode !== "极简" && e.excerpt && e.title !== e.excerpt && (
                    <details>
                      <summary>
                        摘要 <ChevronDown size={13} />
                      </summary>
                      <p>{e.excerpt}</p>
                    </details>
                  )}
                </div>
              ))}
              {count < list.length && (
                <div className={s.moreRow}>
                  <button className={s.more} onClick={() => limit(count + 8)}>
                    展开更多选读 ↓
                  </button>
                  <button className={s.moreGhost} onClick={() => onJumpSection?.("all")}>
                    直达作品画廊 →
                  </button>
                </div>
              )}
            </section>
          )}
          <EditionStrip />
        </>
      )}

      <div className={s.links}>
        <button onClick={() => onJumpSection?.("all")}>全部画廊</button>
        <button onClick={() => onJumpSection?.("bookshelf")}>私家藏书</button>
        <button onClick={() => onJumpSection?.("music")}>私藏黑胶</button>
        <button onClick={() => onJumpSection?.("graph")}>知识星图</button>
        <button onClick={onEnterCommunity}>访客广场 ↗</button>
      </div>
    </div>
  );
}
