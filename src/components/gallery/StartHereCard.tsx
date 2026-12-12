"use client";

import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import type { Entry } from "@/lib/types";
import { EASE } from "@/lib/motion";

interface StartHereCardProps {
  intro: string;
  featuredEntries: Entry[];
  onSelectEntry: (entry: Entry) => void;
}

export function StartHereCard({ intro, featuredEntries, onSelectEntry }: StartHereCardProps) {
  return (
    <motion.article
      layout="position"
      onPointerMove={handleGlowPointerMove}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="glow-card group relative flex aspect-square flex-col justify-between overflow-hidden rounded-[20px] bg-ink p-6 text-canvas shadow-card sm:p-7"
    >
      <GlowBorder variant="inverted" />
      {/* 极淡的陶土红角标晕染 */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-accent/20 blur-2xl transition-opacity duration-500 group-hover:opacity-90"
      />

      {/* 顶部标识行 */}
      <div className="relative flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-accent" />
          <span className="font-mono text-[10.5px] uppercase tracking-[0.26em] opacity-75">
            Start Here
          </span>
        </div>
        <span className="font-mono text-[10px] tracking-[0.2em] opacity-45">00 / 导览</span>
      </div>

      {/* 主标题与引导语 */}
      <div className="relative my-auto py-2">
        <h3 className="font-serif text-[26px] font-bold leading-tight tracking-wide sm:text-[28px]">
          认识我<span className="text-accent">.</span>
        </h3>
        <p className="mt-2.5 line-clamp-3 text-[13.5px] leading-6 opacity-75">{intro}</p>
      </div>

      {/* 3 篇精选代表作直达 */}
      <div className="relative border-t border-current/15 pt-3.5">
        {featuredEntries.length > 0 ? (
          <ul className="space-y-1.5">
            {featuredEntries.slice(0, 3).map((item, idx) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelectEntry(item)}
                  className="group/link flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-current/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <span className="flex min-w-0 items-baseline gap-2.5">
                    <span className="font-mono text-[11px] text-accent">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="truncate font-serif text-[13.5px] tracking-wide">
                      {item.title}
                    </span>
                  </span>
                  <ArrowUpRight
                    className="size-3.5 shrink-0 opacity-50 transition-transform duration-300 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 group-hover/link:opacity-100"
                    strokeWidth={1.6}
                  />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="font-mono text-[11px] tracking-wider opacity-60">
            精选代表作正在落笔中 · Coming Soon
          </p>
        )}
      </div>
    </motion.article>
  );
}
