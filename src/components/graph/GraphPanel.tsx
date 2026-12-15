"use client";
/* eslint-disable @next/next/no-img-element -- Uses existing same-origin image proxy. */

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
  image?: string;
  cluster?: string;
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
  const [through, setThrough] = useState(100);
  const [visited, setVisited] = useState<string[]>([]);
  const [touring, setTouring] = useState(false);
  const [zoom, scale] = useState(1);
  const [pan, move] = useState<Point>({ x: 0, y: 0 });
  const [offset, shift] = useState<Record<string, Point>>({});
  const [size, resize] = useState({ w: 960, h: 520 });

  const fieldLayer = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<DOMRect | null>(null);
  const reduceMotionRef = useRef(false);
  const tiltTargetRef = useRef<Point>({ x: 0, y: 0 });
  const tiltCurrentRef = useRef<Point>({ x: 0, y: 0 });
  const tiltRafRef = useRef<number | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const pendingDragUpdateRef = useRef<(() => void) | null>(null);
  const drag = useRef<{ id: string; start: Point; base: Point; moved: boolean; latest?: Point } | null>(null);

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
        image: "cover_url" in e ? e.cover_url || undefined : undefined,
        cluster: e.tags[0] || e.type,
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
        image: t.cover_url || undefined,
        cluster: "music",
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
        image: b.cover,
        cluster: "books",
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

  // Transform a single non-inherited layer during pointer parallax.
  const startTiltLoop = () => {
    if (tiltRafRef.current !== null) return;
    const step = () => {
      const cur = tiltCurrentRef.current, tgt = tiltTargetRef.current;
      cur.x += (tgt.x - cur.x) * 0.14; cur.y += (tgt.y - cur.y) * 0.14;
      if (fieldLayer.current) fieldLayer.current.style.transform = `translate3d(${cur.x.toFixed(2)}px,${cur.y.toFixed(2)}px,0)`;
      if (Math.abs(tgt.x-cur.x)+Math.abs(tgt.y-cur.y)>0.1) tiltRafRef.current=requestAnimationFrame(step);
      else tiltRafRef.current=null;
    };
    tiltRafRef.current=requestAnimationFrame(step);
  };

  useEffect(() => {
    const id = setTimeout(() => { try { setVisited(JSON.parse(localStorage.getItem("marsflier:atlas-visited") || "[]")); } catch {} }, 0);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!focus || focus.startsWith("#")) return;
    try { const list: string[] = JSON.parse(localStorage.getItem("marsflier:atlas-visited") || "[]"); if (!list.includes(focus)) { list.push(focus); localStorage.setItem("marsflier:atlas-visited", JSON.stringify(list.slice(-500))); const id=setTimeout(()=>setVisited(list),0);return ()=>clearTimeout(id); } } catch {}
  }, [focus]);
  const dated = useMemo(() => stars.filter(s=>s.date).map(s=>s.date!).sort(),[stars]);
  const cutoff = dated[Math.max(0,Math.ceil(dated.length*through/100)-1)];
  const journey = useMemo(() => stars.filter(s=>s.kind!=="标签"&&(!filter||s.kind===filter)&&(!s.date||s.date<=cutoff)),[stars,filter,cutoff]);
  useEffect(() => {
    if(!touring || !journey.length) return;
    const timer=setInterval(()=>{select(id=>journey[(journey.findIndex(s=>s.id===id)+1)%journey.length].id)},4500);
    return ()=>clearInterval(timer);
  },[touring,journey]);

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
    () => stars.filter((s) => (!s.date || s.date <= cutoff) && (!filter || s.kind === filter || s.id === focus || neighbors.has(s.id))),
    [stars, filter, focus, neighbors, cutoff],
  );

  // Spread the complete layout once per size change. A star's center must remain tappable.
  const baseLocations = useMemo(() => {
    const {w,h}=size;
    const points=stars.map((s,i)=>{
      const name=s.cluster||s.name;
      const hash=[...name].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0);
      const anchor=(hash%7)*Math.PI*2/7;
      const angle=i*2.39996;
      const radius=Math.sqrt((i+.5)/Math.max(1,stars.length));
      return {x:w/2+w*(.24*Math.cos(anchor)+.18*radius*Math.cos(angle)),y:h/2+h*(.24*Math.sin(anchor)+.18*radius*Math.sin(angle))};
    });
    const gap=Math.min(46,Math.sqrt(Math.max(1,(w-40)*(h-40))/Math.max(1,points.length)));
    for(let pass=0;pass<48;pass++){
      for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
        const a=points[i],b=points[j];let dx=b.x-a.x,dy=b.y-a.y;
        if(Math.abs(dx)>gap||Math.abs(dy)>gap)continue;
        const distance=Math.hypot(dx,dy)||.01;
        if(distance>=gap)continue;
        if(distance===.01){dx=.01;dy=.01}
        const push=(gap-distance)/distance*.52;
        a.x-=dx*push;a.y-=dy*push;b.x+=dx*push;b.y+=dy*push;
      }
      for(const p of points){p.x=Math.max(24,Math.min(w-24,p.x));p.y=Math.max(24,Math.min(h-24,p.y))}
    }
    return new Map(stars.map((s,i)=>[s.id,points[i]]));
  },[stars,size]);

  // 仅在布局、缩放、拖拽或焦点变化时重新计算星点坐标与标签避让（鼠标悬停视差不再触发此处计算）
  const { positionedStars, spots } = useMemo(() => {
    const spotsMap = new Map<string, Point>();
    const seats: Point[] = [];
    const { w, h } = size;
    const list = visible.map((s, i) => {
      const base=baseLocations.get(s.id)||{x:size.w/2,y:size.h/2};
      const depth = 1 + 0.14 * Math.sin(i * 4.73);
      const pos = {
        x: w / 2 + (base.x-w/2+(offset[s.id]?.x||0))*zoom+pan.x,
        y: h / 2 + (base.y-h/2+(offset[s.id]?.y||0))*zoom+pan.y,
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
  }, [baseLocations, visible, size, offset, zoom, pan, neighbors, active]);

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
      <div className="sky-time">
        <button onClick={()=>setTouring(!touring)} aria-pressed={touring}>{touring ? "暂停漫游" : "记忆漫游"}</button>
        <label>时间旅行 <input aria-label="星空时间旅行" type="range" min="1" max="100" value={through} onChange={e=>{setThrough(Number(e.target.value));select("")}} /></label>
        <small>{cutoff?.slice(0,10)}</small>
      </div>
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
              x: 20 * ((e.clientX - box.left) / Math.max(1, box.width) - 0.5),
              y: 16 * ((e.clientY - box.top) / Math.max(1, box.height) - 0.5),
            };
            startTiltLoop();
          }
          const d = drag.current;
          if (!d || !e.buttons || !e.isPrimary) return;
          const dx = e.clientX - d.start.x;
          const dy = e.clientY - d.start.y;
          if (Math.hypot(dx, dy) < 4) return;
          d.moved = true;

          d.latest = {x: dx, y: dy};
          pendingDragUpdateRef.current = () => {
            if (d.id) {
              const node=sky.current?.querySelector<HTMLElement>(`[data-star="${CSS.escape(d.id)}"]`);
              const point=spots.get(d.id);
              if(node&&point) node.style.transform=`translate3d(${point.x+dx}px,${point.y+dy}px,0) translate(-50%,-50%)`;
              sky.current?.querySelectorAll<SVGLineElement>("line[data-a]").forEach(line=>{
                if(point&&line.dataset.a===d.id){line.setAttribute("x1",String(point.x+dx));line.setAttribute("y1",String(point.y+dy))}
                if(point&&line.dataset.b===d.id){line.setAttribute("x2",String(point.x+dx));line.setAttribute("y2",String(point.y+dy))}
              });
            } else if(fieldLayer.current) fieldLayer.current.style.transform=`translate3d(${dx}px,${dy}px,0)`;
          };
          if (dragRafRef.current === null) {
            dragRafRef.current = requestAnimationFrame(() => {
              dragRafRef.current = null;
              pendingDragUpdateRef.current?.();
              pendingDragUpdateRef.current = null;
            });
          }
        }}
        onPointerUp={() => {
          const d=drag.current;
          if(dragRafRef.current!==null){cancelAnimationFrame(dragRafRef.current);dragRafRef.current=null}
          pendingDragUpdateRef.current=null;
          if(!d?.latest)return;
          const {x:dx,y:dy}=d.latest;
          if(d.id){shift(o=>({...o,[d.id]:{x:d.base.x+dx/zoom,y:d.base.y+dy/zoom}}));const node=sky.current?.querySelector<HTMLElement>(`[data-star="${CSS.escape(d.id)}"]`);if(node)node.style.transform=""}
          else {move({x:d.base.x+dx,y:d.base.y+dy});if(fieldLayer.current)fieldLayer.current.style.transform=""}
        }}
        onPointerCancel={() => {
          if(dragRafRef.current!==null){cancelAnimationFrame(dragRafRef.current);dragRafRef.current=null}
          pendingDragUpdateRef.current=null;
          resize(value=>({...value}));
          const d=drag.current;
          if(d?.id){const node=sky.current?.querySelector<HTMLElement>(`[data-star="${CSS.escape(d.id)}"]`);if(node)node.style.transform=""}
          if(fieldLayer.current)fieldLayer.current.style.transform="";
          drag.current = null;
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget && !drag.current?.moved) select("");
        }}
      >
        <div ref={fieldLayer} className="sky-layer">
        <svg width="100%" height="100%" aria-hidden>
          {links.map(([a, b], i) => {
            const p = spots.get(a);
            const q = spots.get(b);
            if (!p || !q) return null;
            const hot = active === a || active === b;
            return (
              <line
                key={i}
                data-a={a} data-b={b}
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
            className={"star" + (visited.includes(s.id) ? " visited" : "")}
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
              setTouring(false); select(focus === s.id ? "" : s.id);
            }}
          >
            <i
              style={{
                transform: `scale(${lit ? 1.65 : depth}) rotate(45deg)`,
                borderRadius: s.kind === "标签" ? "1px" : "100%",
              }}
            />
            {(lit || (nearby && zoom>1.2)) && s.image && <img className="star-photo" src={s.image} alt="" loading="lazy" />}
            {label && <span>{s.name}</span>}
          </button>
        ))}
        </div>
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
      <footer>{visible.filter(s=>s.kind!=="标签").length} 件作品 · {visible.filter(s=>s.kind==="标签").length} 个标签 · 已探索 {visited.length} 件</footer>
      {current && (
        <aside>
          <button aria-label="收起预览" onClick={() => select("")}>
            <X size={16} />
          </button>
          <small>
            {current.kind}　{current.date?.slice(0, 10)}
          </small>
          {current.image && <img className="sky-preview-image" src={current.image} alt={current.name} />}
          <h3>{current.name}</h3>
          {current.kind === "标签" ? (
            <div>
              {stars
                .filter((s) => neighbors.has(s.id))
                .map((s) => (
                  <button key={s.id} onClick={() => {setTouring(false); choose(null); select(s.id)}}>
                    {s.image && <img className="sky-related-image" src={s.image} alt="" loading="lazy"/>}{s.name} ↗
                  </button>
                ))}
            </div>
          ) : (
            <p>{current.caption}</p>
          )}
          {current.open && (
            <button
              onClick={() => {
                setTouring(false); expand(false);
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
