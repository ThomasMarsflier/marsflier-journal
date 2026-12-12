"use client";

import { motion } from "framer-motion";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { TYPE_LABEL } from "@/lib/mock-data";
import { EASE } from "@/lib/motion";
import type { Entry } from "@/lib/types";
import { extractLinkedSlugs } from "@/lib/wikilinks";

interface GraphNode {
  id: string;
  kind: "entry" | "tag";
  label: string;
  entry?: Entry;
  x: number;
  y: number;
  vx: number;
  vy: number;
  degree: number;
}

interface GraphEdge {
  source: string;
  target: string;
  kind: "tag" | "wikilink";
}

/**
 * 思想星图（Knowledge Graph）：
 * - 将所有随笔/闪念/影像与标签、[[双向链接]] 编织为可拖拽、可缩放、悬停聚焦的交互星系
 * - 点击任意作品节点直接原地 3D 翻开阅读
 */
export function GraphPanel({
  entries,
  onSelectEntry,
}: {
  entries: Entry[];
  onSelectEntry: (entry: Entry) => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState(1);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const width = 960;
  const height = 560;

  // 构建节点与连线
  const { initialNodes, edges } = useMemo(() => {
    const nodeMap = new Map<string, GraphNode>();
    const edgeList: GraphEdge[] = [];
    const tagSet = new Set<string>();

    const total = Math.max(1, entries.length);
    entries.forEach((entry, idx) => {
      const angle = (idx / total) * Math.PI * 2;
      const r = 155 + (idx % 3) * 42;
      nodeMap.set(`e:${entry.slug}`, {
        id: `e:${entry.slug}`,
        kind: "entry",
        label: entry.title,
        entry,
        x: width / 2 + Math.cos(angle) * r,
        y: height / 2 + Math.sin(angle) * r * 0.72,
        vx: 0,
        vy: 0,
        degree: 0,
      });

      for (const t of entry.tags.slice(0, 4)) {
        const clean = t.trim();
        if (!clean) continue;
        tagSet.add(clean);
      }
    });

    const tagArr = Array.from(tagSet);
    tagArr.forEach((tag, idx) => {
      const angle = (idx / Math.max(1, tagArr.length)) * Math.PI * 2 + 0.4;
      const r = 75 + (idx % 2) * 35;
      nodeMap.set(`t:${tag}`, {
        id: `t:${tag}`,
        kind: "tag",
        label: `#${tag}`,
        x: width / 2 + Math.cos(angle) * r,
        y: height / 2 + Math.sin(angle) * r * 0.75,
        vx: 0,
        vy: 0,
        degree: 0,
      });
    });

    for (const entry of entries) {
      const srcId = `e:${entry.slug}`;
      for (const t of entry.tags.slice(0, 4)) {
        const clean = t.trim();
        const tid = `t:${clean}`;
        if (nodeMap.has(tid)) {
          edgeList.push({ source: srcId, target: tid, kind: "tag" });
          nodeMap.get(srcId)!.degree += 1;
          nodeMap.get(tid)!.degree += 1;
        }
      }
      for (const targetSlug of extractLinkedSlugs(entry, entries)) {
        const tgtId = `e:${targetSlug}`;
        if (nodeMap.has(tgtId)) {
          edgeList.push({ source: srcId, target: tgtId, kind: "wikilink" });
          nodeMap.get(srcId)!.degree += 2;
          nodeMap.get(tgtId)!.degree += 2;
        }
      }
    }

    return { initialNodes: Array.from(nodeMap.values()), edges: edgeList };
  }, [entries]);

  const [nodes, setNodes] = useState<GraphNode[]>(initialNodes);

  // 轻量力导向模拟（约 120 步收敛，顺滑且不占 CPU）
  useEffect(() => {
    const sim: GraphNode[] = initialNodes.map((n) => ({ ...n }));
    const byId = new Map(sim.map((n) => [n.id, n]));
    let frame = 0;
    let rafId = 0;

    const tick = () => {
      frame += 1;
      // 1. 节点间斥力
      for (let i = 0; i < sim.length; i++) {
        for (let j = i + 1; j < sim.length; j++) {
          const a = sim[i];
          const b = sim[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distSq = dx * dx + dy * dy + 120;
          const force = 2600 / distSq;
          const dist = Math.sqrt(distSq);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      }

      // 2. 连线弹簧引力
      for (const e of edges) {
        const a = byId.get(e.source);
        const b = byId.get(e.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const targetDist = e.kind === "wikilink" ? 110 : 125;
        const diff = (dist - targetDist) * 0.025;
        const fx = (dx / dist) * diff;
        const fy = (dy / dist) * diff;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }

      // 3. 温和向心力 + 阻尼
      for (const n of sim) {
        n.vx += (width / 2 - n.x) * 0.0045;
        n.vy += (height / 2 - n.y) * 0.0055;
        n.vx *= 0.84;
        n.vy *= 0.84;
        n.x = Math.max(54, Math.min(width - 54, n.x + n.vx));
        n.y = Math.max(46, Math.min(height - 46, n.y + n.vy));
      }

      setNodes(sim.map((n) => ({ ...n })));

      if (frame < 110) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [initialNodes, edges]);

  // 计算与当前悬停节点相连的所有邻居（悬停聚焦脉络）
  const connectedIds = useMemo(() => {
    if (!hoveredId) return null;
    const set = new Set<string>([hoveredId]);
    for (const e of edges) {
      if (e.source === hoveredId) set.add(e.target);
      if (e.target === hoveredId) set.add(e.source);
    }
    return set;
  }, [hoveredId, edges]);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const hoveredNode = hoveredId ? nodeMap.get(hoveredId) ?? null : null;

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * width;
    const cy = ((e.clientY - rect.top) / rect.height) * height;
    const nx = width / 2 + (cx - width / 2) / zoom;
    const ny = height / 2 + (cy - height / 2) / zoom;

    setNodes((prev) =>
      prev.map((n) =>
        n.id === draggingId
          ? {
              ...n,
              x: Math.max(40, Math.min(width - 40, nx)),
              y: Math.max(40, Math.min(height - 40, ny)),
            }
          : n,
      ),
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
      onPointerMove={handleGlowPointerMove}
      className="glow-card relative overflow-hidden rounded-[24px] bg-card shadow-card"
    >
      <GlowBorder />

      {/* 顶部微工具条 */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle px-5 py-3.5">
        <div className="flex items-center gap-4 font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-ink" />
            作品 ({entries.length})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rotate-45 bg-accent" />
            标签 ({nodes.length - entries.length})
          </span>
          <span className="hidden sm:inline">悬停聚焦脉络 · 拖拽节点 · 点击作品阅读</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
            aria-label="缩小星图"
            className="grid size-7 place-items-center rounded-full border border-subtle bg-canvas text-muted hover:border-accent/50 hover:text-ink"
          >
            <ZoomOut className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
            aria-label="放大星图"
            className="grid size-7 place-items-center rounded-full border border-subtle bg-canvas text-muted hover:border-accent/50 hover:text-ink"
          >
            <ZoomIn className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setNodes(initialNodes.map((n) => ({ ...n })));
            }}
            aria-label="重置视图"
            className="grid size-7 place-items-center rounded-full border border-subtle bg-canvas text-muted hover:border-accent/50 hover:text-ink"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>
      </div>

      {/* 星图画布 */}
      <div className="relative h-[520px] w-full overflow-hidden bg-[radial-gradient(ellipse_at_50%_45%,color-mix(in_srgb,var(--accent)_8%,transparent)_0%,transparent_72%)] sm:h-[580px]">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          onPointerMove={handlePointerMove}
          onPointerUp={() => setDraggingId(null)}
          onPointerLeave={() => {
            setDraggingId(null);
            setHoveredId(null);
          }}
          className="size-full cursor-grab select-none active:cursor-grabbing"
        >
          <g
            transform={`translate(${width / 2} ${height / 2}) scale(${zoom}) translate(${-width / 2} ${-height / 2})`}
          >
            {/* 连线层 */}
            {edges.map((e, i) => {
              const a = nodeMap.get(e.source);
              const b = nodeMap.get(e.target);
              if (!a || !b) return null;
              const isLit =
                !connectedIds ||
                (connectedIds.has(e.source) && connectedIds.has(e.target));
              return (
                <line
                  key={`${e.source}-${e.target}-${i}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={
                    e.kind === "wikilink"
                      ? "var(--accent)"
                      : "currentColor"
                  }
                  strokeOpacity={
                    !isLit ? 0.05 : e.kind === "wikilink" ? 0.72 : 0.16
                  }
                  strokeWidth={e.kind === "wikilink" ? 1.6 : 0.9}
                  strokeDasharray={e.kind === "wikilink" ? undefined : "3 3"}
                  className="text-ink transition-opacity duration-300"
                />
              );
            })}

            {/* 节点层 */}
            {nodes.map((node) => {
              const isLit = !connectedIds || connectedIds.has(node.id);
              const isHovered = hoveredId === node.id;
              const radius =
                node.kind === "entry"
                  ? Math.min(10, 5.5 + node.degree * 0.7)
                  : Math.min(7, 4 + node.degree * 0.45);

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x} ${node.y})`}
                  opacity={isLit ? 1 : 0.16}
                  className="cursor-pointer transition-opacity duration-300"
                  onPointerEnter={() => setHoveredId(node.id)}
                  onPointerDown={(ev) => {
                    ev.stopPropagation();
                    setDraggingId(node.id);
                  }}
                  onClick={() => {
                    if (node.kind === "entry" && node.entry) {
                      onSelectEntry(node.entry);
                    }
                  }}
                >
                  {isHovered && (
                    <circle
                      r={radius + 9}
                      fill="var(--accent)"
                      fillOpacity={0.18}
                    />
                  )}

                  {node.kind === "entry" ? (
                    <circle
                      r={isHovered ? radius + 2 : radius}
                      fill={isHovered ? "var(--accent)" : "var(--text-primary)"}
                      stroke="var(--bg-card)"
                      strokeWidth={1.6}
                    />
                  ) : (
                    <rect
                      x={-radius}
                      y={-radius}
                      width={radius * 2}
                      height={radius * 2}
                      transform="rotate(45)"
                      fill="var(--accent)"
                      fillOpacity={isHovered ? 1 : 0.78}
                    />
                  )}

                  <text
                    y={radius + 14}
                    textAnchor="middle"
                    fill="var(--text-primary)"
                    fillOpacity={isHovered ? 1 : node.kind === "entry" ? 0.78 : 0.62}
                    fontSize={node.kind === "entry" ? 11 : 10}
                    fontWeight={isHovered ? 700 : 500}
                    className="pointer-events-none"
                  >
                    {node.label.length > 14 ? `${node.label.slice(0, 14)}…` : node.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* 左下角悬停预览小卡片 */}
        {hoveredNode && hoveredNode.kind === "entry" && hoveredNode.entry && (
          <div className="liquid-glass-surface pointer-events-none absolute bottom-4 left-4 max-w-[300px] rounded-[16px] p-3.5 shadow-xl">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-accent">
              {TYPE_LABEL[hoveredNode.entry.type]} · 点击翻开阅读
            </p>
            <p className="mt-1 font-serif text-[14.5px] font-bold text-ink">
              {hoveredNode.entry.title}
            </p>
            {hoveredNode.entry.excerpt && (
              <p className="mt-1 line-clamp-2 text-[11.5px] text-muted">
                {hoveredNode.entry.excerpt}
              </p>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
