"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Maximize2, Minimize2, Minus, Plus, RotateCcw, X, ArrowUpRight } from "lucide-react";
import { extractLinkedSlugs } from "@/lib/wikilinks";
import type { Entry, FavoriteTrack, WeReadShelfBook } from "@/lib/types";
import "./sky.css";

const colors = {
  随笔: "#ffd38b",
  闪念: "#fffaf1",
  影像: "#82d9ff",
  书影音: "#ffada1",
  音乐: "#c4a2ff",
  书架: "#8be1bd",
  标签: "#ccbdab",
};
type Kind = keyof typeof colors;
type Star = {
  id: string;
  name: string;
  kind: Kind;
  caption: string;
  open?: () => void;
  url?: string;
  date?: string;
};
type Point = { x: number; y: number };

function drawStarfield(canvas: HTMLCanvasElement, cssW: number, cssH: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = Math.max(320, Math.round(cssW * dpr));
  const h = Math.max(240, Math.round(cssH * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.clearRect(0, 0, w, h);

  let seed = 703;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // 4200 颗星尘 + 银河带，兼顾细腻度与 60/120fps 合成流畅度
  for (let i = 0; i < 4200; i++) {
    const dust = i < 3300;
    const x = rand() * w;
    const y = dust
      ? h * (0.87 - (0.76 * x) / w + (rand() + rand() + rand() - 1.5) * 0.245)
      : rand() * h;
    const r = (dust ? rand() * 0.95 : rand() ** 5 * 1.85 + 0.48) * dpr;
    ctx.fillStyle = rand() < 0.24 ? "#ffdcab" : "#dfedff";
    ctx.globalAlpha = dust ? 0.08 + rand() * 0.34 : rand() * 0.78 + 0.14;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r > 2 * dpr) {
      const arm = 6 * dpr;
      ctx.fillRect(x - arm, y - 0.35 * dpr, arm * 2, 0.7 * dpr);
      ctx.fillRect(x - 0.35 * dpr, y - arm, 0.7 * dpr, arm * 2);
    }
  }
  ctx.globalAlpha = 1;
}

export function GraphPanel({
  entries,
  tracks,
  books,
  onSelectEntry,
  onTrack,
}: {
  entries: Entry[];
  tracks: FavoriteTrack[];
  books: WeReadShelfBook[];
  onSelectEntry: (e: Entry) => void;
  onTrack: (t: FavoriteTrack) => void;
}) {
  const [full, expand] = useState(false);
  const [filter, choose] = useState<Kind | null>(null);
  const [focus, select] = useState("");
  const [hover, highlight] = useState("");
  const [zoom, scale] = useState(1);
  const [pan, move] = useState<Point>({ x: 0, y: 0 });
  const [offset, shift] = useState<Record<string, Point>>({});
  const [size, resize] = useState({ w: 960, h: 520 });

  const sky = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<DOMRect | null>(null);
  const reduceMotionRef = useRef(false);
  const tiltTargetRef = useRef<Point>({ x: 0, y: 0 });
  const tiltCurrentRef = useRef<Point>({ x: 0, y: 0 });
  const tiltRafRef = useRef<number | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const pendingDragUpdateRef = useRef<(() => void) | null>(null);
  const drag = useRef<{ id: string; start: Point; base: Point; moved: boolean } | null>(null);

  const { stars, links } = useMemo(() => {
    const starsList: Star[] = [];
    const tags = new Set<string>();
    const linksList: [string, string][] = [];
    const notes = [...entries].sort((a, b) => b.created_at.localeCompare(a.created_at));
    for (const e of notes) {
      const id = "e" + e.slug;
      starsList.push({
        id,
        name: e.title,
        kind: ({ essay: "随笔", thought: "闪念", photo: "影像", media: "书影音" } as const)[e.type],
        caption: e.excerpt,
        date: e.created_at,
        open: () => onSelectEntry(e),
      });
      for (const tag of e.tags.map((t) => t.trim()).filter(Boolean)) {
        tags.add(tag);
        linksList.push([id, "#" + tag]);
      }
      for (const s of extractLinkedSlugs(e, entries)) {
        linksList.push([id, "e" + s]);
      }
    }
    for (const tag of tags) {
      starsList.push({ id: "#" + tag, name: "#" + tag, kind: "标签", caption: "" });
    }
    for (const t of tracks) {
      starsList.push({
        id: "m" + t.id,
        name: t.title,
        caption: t.artist,
        kind: "音乐",
        date: t.created_at,
        open: t.audio_url ? () => onTrack(t) : undefined,
        url: t.audio_url ? undefined : t.external_url || undefined,
      });
    }
    for (const b of books) {
      starsList.push({
        id: "b" + b.bookId,
        name: b.title,
        caption: b.author,
        kind: "书架",
        url: b.readerLink,
      });
    }
    return { stars: starsList, links: linksList };
  }, [entries, tracks, books, onSelectEntry, onTrack]);

  // 缓存 prefers-reduced-motion，避免在 pointermove 中反复查询
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduceMotionRef.current = mq.matches;
    const onChange = (ev: MediaQueryListEvent) => {
      reduceMotionRef.current = ev.matches;
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // 根据真实容器尺寸绘制背景星空，避免过度光栅化超大画布
  useEffect(() => {
    const el = sky.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      boxRef.current = rect;
      const w = Math.max(320, Math.round(el.clientWidth));
      const h = Math.max(240, Math.round(el.clientHeight));
      resize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      if (canvas.current) {
        drawStarfield(canvas.current, el.parentElement?.clientWidth || w, el.parentElement?.clientHeight || h);
      }
    };
    updateSize();
    const ob = new ResizeObserver(updateSize);
    ob.observe(el);
    return () => ob.disconnect();
  }, [full]);

  useEffect(() => {
    const old = document.body.style.overflow;
    if (full) document.body.style.overflow = "hidden";
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (focus) select("");
        else expand(false);
      }
    }
    window.addEventListener("keydown", key);
    return () => {
      if (full) document.body.style.overflow = old;
      window.removeEventListener("keydown", key);
    };
  }, [full, focus]);

  // 清理 rAF
  useEffect(() => {
    return () => {
      if (tiltRafRef.current !== null) cancelAnimationFrame(tiltRafRef.current);
      if (dragRafRef.current !== null) cancelAnimationFrame(dragRafRef.current);
    };
  }, []);

  // 零 React 重渲染的阻尼视差循环：直接写入 CSS 变量，由 GPU 合成每颗星的 translate3d
  const startTiltLoop = () => {
    if (tiltRafRef.current !== null) return;
    const step = () => {
      const cur = tiltCurrentRef.current;
      const tgt = tiltTargetRef.current;
      cur.x += (tgt.x - cur.x) * 0.14;
      cur.y += (tgt.y - cur.y) * 0.14;
      const el = sky.current;
      if (el) {
        el.style.setProperty("--tilt-x", `${cur.x.toFixed(2)}px`);
        el.style.setProperty("--tilt-y", `${cur.y.toFixed(2)}px`);
      }
      if (Math.abs(tgt.x - cur.x) > 0.08 || Math.abs(tgt.y - cur.y) > 0.08) {
        tiltRafRef.current = requestAnimationFrame(step);
      } else {
        cur.x = tgt.x;
        cur.y = tgt.y;
        if (el) {
          el.style.setProperty("--tilt-x", `${cur.x.toFixed(2)}px`);
          el.style.setProperty("--tilt-y", `${cur.y.toFixed(2)}px`);
        }
        tiltRafRef.current = null;
      }
    };
    tiltRafRef.current = requestAnimationFrame(step);
  };

  const current = useMemo(() => stars.find((s) => s.id === focus), [stars, focus]);
  const active = focus || hover;

  const neighbors = useMemo(() => {
    if (!active) return new Set<string>();
    const set = new Set<string>();
    for (const [a, b] of links) {
      if (a === active) set.add(b);
      else if (b === active) set.add(a);
    }
    return set;
  }, [links, active]);

  const visible = useMemo(
    () => stars.filter((s) => !filter || s.kind === filter),
    [stars, filter],
  );

  // 仅在布局、缩放、拖拽或焦点变化时重新计算星点坐标与标签避让（鼠标悬停视差不再触发此处计算）
  const { positionedStars, spots } = useMemo(() => {
    const spotsMap = new Map<string, Point>();
    const seats: Point[] = [];
    const { w, h } = size;
    const list = visible.map((s, i) => {
      const angle = i * 2.39996;
      const radius = Math.sqrt((i + 0.5) / Math.max(1, visible.length));
      const baseX = w * 0.445 * radius * Math.cos(angle);
      const baseY = h * 0.425 * radius * Math.sin(angle);
      const depth = 1 + 0.14 * Math.sin(i * 4.73);
      const pos = {
        x: w / 2 + (baseX + (offset[s.id]?.x || 0)) * zoom + pan.x,
        y: h / 2 + (baseY + (offset[s.id]?.y || 0)) * zoom + pan.y,
      };
      spotsMap.set(s.id, pos);
      const nearby = neighbors.has(s.id);
      const lit = s.id === active;
      const label =
        (lit || nearby || (!active && s.kind !== "标签" && i < (w < 600 ? 7 : 19))) &&
        pos.x > 52 &&
        pos.x < w - 52 &&
        pos.y > 16 &&
        pos.y < h - 32 &&
        !seats.some((p) => Math.abs(p.x - pos.x) < 126 && Math.abs(p.y - pos.y) < 42);
      if (label) seats.push(pos);
      return { star: s, pos, depth, nearby, lit, label };
    });
    return { positionedStars: list, spots: spotsMap };
  }, [visible, size, offset, zoom, pan, neighbors, active]);

  function reset() {
    move({ x: 0, y: 0 });
    scale(1);
    shift({});
    select("");
    highlight("");
  }

  function magnify(k: number) {
    const next = Math.max(0.6, Math.min(3, zoom * k));
    move({ x: (pan.x * next) / zoom, y: (pan.y * next) / zoom });
    scale(next);
  }

  const content = (
    <section
      className={"memory-sky" + (full ? " expanded" : "")}
      aria-label="记忆星空"
      data-lenis-prevent={full ? true : undefined}
    >
      <canvas ref={canvas} aria-hidden />
      <header>
        <div>
          <small>MARSFLIER　 /　 STAR ATLAS</small>
          <h2>记忆星空</h2>
        </div>
        <nav>
          {(
            [
              [Minus, "缩小", () => magnify(0.8)],
              [Plus, "放大", () => magnify(1.25)],
              [RotateCcw, "复位", reset],
              [full ? Minimize2 : Maximize2, full ? "退出全屏" : "全屏", () => expand(!full)],
            ] as const
          ).map(([Icon, title, fn]) => (
            <button key={String(title)} aria-label={String(title)} title={String(title)} onClick={fn}>
              <Icon size={16} />
            </button>
          ))}
        </nav>
      </header>
      <div
        className="sky-field"
        ref={sky}
        onPointerEnter={(e) => {
          boxRef.current = e.currentTarget.getBoundingClientRect();
        }}
        onPointerDown={(e) => {
          if (!e.isPrimary) return;
          boxRef.current = e.currentTarget.getBoundingClientRect();
          const target = (e.target as HTMLElement).closest<HTMLElement>("[data-star]");
          const id = target?.dataset.star || "";
          (target || e.currentTarget).setPointerCapture(e.pointerId);
          drag.current = {
            id,
            start: { x: e.clientX, y: e.clientY },
            base: id ? offset[id] || { x: 0, y: 0 } : pan,
            moved: false,
          };
        }}
        onPointerLeave={() => {
          tiltTargetRef.current = { x: 0, y: 0 };
          startTiltLoop();
        }}
        onPointerMove={(e) => {
          if (!e.buttons && e.pointerType === "mouse" && !reduceMotionRef.current) {
            const box = boxRef.current || e.currentTarget.getBoundingClientRect();
            tiltTargetRef.current = {
              x: 80 * ((e.clientX - box.left) / Math.max(1, box.width) - 0.5),
              y: 68 * ((e.clientY - box.top) / Math.max(1, box.height) - 0.5),
            };
            startTiltLoop();
          }
          const d = drag.current;
          if (!d || !e.buttons || !e.isPrimary) return;
          const dx = e.clientX - d.start.x;
          const dy = e.clientY - d.start.y;
          if (Math.hypot(dx, dy) < 4) return;
          d.moved = true;

          pendingDragUpdateRef.current = () => {
            if (d.id) {
              shift((o) => ({ ...o, [d.id]: { x: d.base.x + dx / zoom, y: d.base.y + dy / zoom } }));
            } else {
              move({ x: d.base.x + dx, y: d.base.y + dy });
            }
          };
          if (dragRafRef.current === null) {
            dragRafRef.current = requestAnimationFrame(() => {
              dragRafRef.current = null;
              pendingDragUpdateRef.current?.();
              pendingDragUpdateRef.current = null;
            });
          }
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget && !drag.current?.moved) select("");
        }}
      >
        <svg width="100%" height="100%" aria-hidden>
          {links.map(([a, b], i) => {
            const p = spots.get(a);
            const q = spots.get(b);
            if (!p || !q) return null;
            const hot = active === a || active === b;
            return (
              <line
                key={i}
                x1={p.x}
                y1={p.y}
                x2={q.x}
                y2={q.y}
                stroke={hot ? "#ffdda3" : "#aecff3"}
                opacity={hot ? 0.88 : active ? 0.06 : 0.28}
                strokeWidth={hot ? 1.2 : 0.7}
                strokeDasharray={b.startsWith("#") ? "3 4" : undefined}
              />
            );
          })}
        </svg>
        {positionedStars.map(({ star: s, pos, depth, nearby, lit, label }) => (
          <button
            key={s.id}
            data-star={s.id}
            className="star"
            aria-label={s.kind + " · " + s.name}
            aria-pressed={focus === s.id}
            style={
              {
                ["--sx" as string]: `${pos.x.toFixed(1)}px`,
                ["--sy" as string]: `${pos.y.toFixed(1)}px`,
                ["--depth" as string]: (depth - 1).toFixed(3),
                color: colors[s.kind],
                opacity: active && !lit && !nearby ? 0.28 : 1,
              } as React.CSSProperties
            }
            onMouseEnter={() => highlight(s.id)}
            onMouseLeave={() => highlight("")}
            onClick={(e) => {
              if (e.detail && drag.current?.moved) return;
              select(focus === s.id ? "" : s.id);
            }}
          >
            <i
              style={{
                transform: `scale(${lit ? 1.65 : depth}) rotate(45deg)`,
                borderRadius: s.kind === "标签" ? "1px" : "100%",
              }}
            />
            {label && <span>{s.name}</span>}
          </button>
        ))}
      </div>
      <div className="sky-index">
        {([null, ...Object.keys(colors)] as (Kind | null)[]).map((k) => (
          <button
            key={k || "all"}
            aria-pressed={filter === k}
            onClick={() => {
              reset();
              choose(k);
            }}
          >
            {k && <i style={{ background: colors[k] }} />}
            {k || "全部"}
          </button>
        ))}
      </div>
      <footer>{visible.length} 颗星　 ·　拖动星图或星点，轻点查看</footer>
      {current && (
        <aside>
          <button aria-label="收起预览" onClick={() => select("")}>
            <X size={16} />
          </button>
          <small>
            {current.kind}　{current.date?.slice(0, 10)}
          </small>
          <h3>{current.name}</h3>
          {current.kind === "标签" ? (
            <div>
              {stars
                .filter((s) => neighbors.has(s.id))
                .map((s) => (
                  <button key={s.id} onClick={() => select(s.id)}>
                    {s.name} ↗
                  </button>
                ))}
            </div>
          ) : (
            <p>{current.caption}</p>
          )}
          {current.open && (
            <button
              onClick={() => {
                expand(false);
                current.open?.();
              }}
            >
              {current.kind === "音乐" ? "播放曲目" : "打开作品"} <ArrowUpRight size={15} />
            </button>
          )}
          {current.url && (
            <a href={current.url} target="_blank" rel="noreferrer">
              {current.kind === "音乐" ? "在 Apple Music 打开" : "在微信读书打开"} ↗
            </a>
          )}
        </aside>
      )}
    </section>
  );

  return full ? createPortal(content, document.body) : content;
}
