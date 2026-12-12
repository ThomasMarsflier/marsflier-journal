"use client";

import { useReducedMotion, type MotionValue } from "framer-motion";
import { useEffect, useRef, type RefObject } from "react";
import { useTheme } from "@/components/providers/ThemeProvider";

interface Particle {
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  size: number;
  tStart: number;
  tSpan: number;
  freq: number;
  amp: number;
  phase: number;
  color: string;
}

interface HeroDissolveParticlesProps {
  sectionRef: RefObject<HTMLElement | null>;
  progress: MotionValue<number>;
  portraitSrc: string;
  displayName: string;
  /** 开场入场动画完成后触发重新采样，确保拿到文字与肖像的精确落位坐标 */
  ready: boolean;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 将一段文字按实际容器宽度自动换行绘制到离屏 Canvas，精确采样每个字的像素点 */
function sampleTextElement(
  el: Element,
  secRect: DOMRect,
  text: string,
  step: number,
  maxParticles: number,
  rand: () => number,
  colorFn: (normX: number, normY: number) => string,
  out: Particle[],
) {
  const r = el.getBoundingClientRect();
  if (r.width < 12 || r.height < 10) return;

  const style = window.getComputedStyle(el);
  const fontSize = Math.max(12, parseFloat(style.fontSize) || 16);
  const lineHeight = parseFloat(style.lineHeight) || fontSize * 1.45;

  const off = document.createElement("canvas");
  const ow = Math.ceil(r.width + 8);
  const oh = Math.ceil(r.height + 8);
  off.width = ow;
  off.height = oh;
  const octx = off.getContext("2d", { willReadFrequently: true });
  if (!octx) return;

  octx.fillStyle = "#ffffff";
  octx.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
  octx.textBaseline = "top";

  // 简易中英文自动换行，贴合 DOM 实际排版
  const lines: string[] = [];
  let current = "";
  for (const ch of Array.from(text.trim())) {
    if (ch === "\n") {
      lines.push(current);
      current = "";
      continue;
    }
    const test = current + ch;
    if (octx.measureText(test).width > r.width + 2 && current.length > 0) {
      lines.push(current);
      current = ch;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const verticalPad = Math.max(0, (lineHeight - fontSize) * 0.45);
  lines.forEach((line, idx) => {
    octx.fillText(line, 0, verticalPad + idx * lineHeight);
  });

  const imgData = octx.getImageData(0, 0, ow, oh).data;
  const hits: { x: number; y: number }[] = [];
  for (let y = 0; y < oh; y += step) {
    for (let x = 0; x < ow; x += step) {
      if (imgData[(y * ow + x) * 4 + 3] > 75) {
        hits.push({ x, y });
      }
    }
  }

  const keepRatio = hits.length > maxParticles ? maxParticles / hits.length : 1;
  const left = r.left - secRect.left;
  const top = r.top - secRect.top;

  for (let i = 0; i < hits.length; i++) {
    if (keepRatio < 1 && rand() > keepRatio) continue;
    const { x, y } = hits[i];
    const normX = x / Math.max(1, ow);
    const normY = y / Math.max(1, oh);

    out.push({
      ox: left + x,
      oy: top + y,
      // 向右上与外侧随风飘散，回滚时严格沿原轨聚合回字形
      vx: 38 + rand() * 195 + normX * 95,
      vy: -55 - rand() * 175 + (normY - 0.5) * 45,
      size: step <= 2 ? 1.15 + rand() * 0.95 : 1.25 + rand() * 1.15,
      // 从右向左错峰剥离，形成肉眼可见的“字化作烟尘消散”波浪
      tStart: 0.06 + (1 - normX) * 0.22 + rand() * 0.08,
      tSpan: 0.46 + rand() * 0.22,
      freq: 3.5 + rand() * 4.5,
      amp: 9 + rand() * 18,
      phase: rand() * Math.PI * 2,
      color: colorFn(normX, normY),
    });
  }
}

export function HeroDissolveParticles({
  sectionRef,
  progress,
  portraitSrc,
  displayName,
  ready,
}: HeroDissolveParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number | null>(null);
  const { theme } = useTheme();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;

    const isDark = theme === "dark";
    let cancelled = false;

    const drawFrame = (rawP: number) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // 静止在首页顶部或完全滚动离开时不绘制，保持原生 DOM 100% 锐利
      if (rawP <= 0.012 || rawP >= 0.992) return;

      // 0.012 → 0.10：无缝接管刚淡出的 DOM 字形（粒子先稳稳停在原字像素位置，再逐字剥离飘散）
      const handover = Math.min(1, (rawP - 0.012) / 0.085);

      const list = particlesRef.current;
      for (let i = 0; i < list.length; i++) {
        const pt = list[i];

        if (rawP <= pt.tStart) {
          // 尚未被风剥离：精准停留在原字形/照片像素点上，实现“文字变成粒子”的无缝接管
          ctx.globalAlpha = handover * (isDark ? 0.96 : 0.9);
          ctx.fillStyle = pt.color;
          ctx.fillRect(pt.ox - pt.size * 0.5, pt.oy - pt.size * 0.5, pt.size * 1.1, pt.size * 1.1);
          continue;
        }

        const local = (rawP - pt.tStart) / pt.tSpan;
        if (local >= 1) continue;

        // 缓出飘散 + 轻柔旋涡漂移（向上滚动时自动逆向聚合回原字形）
        const ease = 1 - Math.pow(1 - local, 2.15);
        const swirl = Math.sin(local * pt.freq + pt.phase) * pt.amp * local;

        const px = pt.ox + pt.vx * ease + swirl;
        const py = pt.oy + pt.vy * ease - local * local * 46;

        const alpha = handover * Math.pow(1 - local, 1.35);
        const radius = pt.size * (1 - local * 0.42);
        if (radius <= 0.25 || alpha <= 0.02) continue;

        ctx.globalAlpha = Math.min(1, alpha * (isDark ? 0.95 : 0.88));
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const buildParticles = async () => {
      const secRect = section.getBoundingClientRect();
      if (secRect.width === 0 || secRect.height === 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(secRect.width * dpr);
      canvas.height = Math.round(secRect.height * dpr);

      const rand = mulberry32(20261211);
      const next: Particle[] = [];

      const textPalette = isDark
        ? ["#F7F5F0", "#F7F5F0", "#F7F5F0", "#D8C5A8", "#E8DCC8"]
        : ["#1C1917", "#1C1917", "#1C1917", "#8F7A5E", "#57534E"];

      const accentColor = isDark ? "#D8C5A8" : "#8F7A5E";

      const fallbackPhotoPalette = isDark
        ? ["#D8C5A8", "#E8DCC8", "#9A9690", "#B8A890", "#F7F5F0"]
        : ["#1C1917", "#78716C", "#8F7A5E", "#A68A72", "#3A322C"];

      /* 1. 高精度采样花体大标题（Marsflier.）真实笔画像素 */
      const titleEl = section.querySelector('[data-dissolve="title"]');
      if (titleEl) {
        sampleTextElement(
          titleEl,
          secRect,
          `${displayName}.`,
          3,
          1350,
          rand,
          (normX) =>
            normX > 0.88
              ? accentColor
              : textPalette[Math.floor(rand() * textPalette.length)],
          next,
        );
      }

      /* 2. 精确采样主 Slogan 真实汉字笔画 */
      const sloganEl = section.querySelector('[data-dissolve="slogan"]');
      if (sloganEl && sloganEl.textContent) {
        sampleTextElement(
          sloganEl,
          secRect,
          sloganEl.textContent,
          2,
          720,
          rand,
          () => textPalette[Math.floor(rand() * textPalette.length)],
          next,
        );
      }

      /* 3. 精确采样三行扉页自述的每一行文字 */
      const bioParas = section.querySelectorAll('[data-dissolve="bio"] p');
      bioParas.forEach((pEl) => {
        if (!pEl.textContent) return;
        sampleTextElement(
          pEl,
          secRect,
          pEl.textContent,
          2,
          300,
          rand,
          () => (isDark ? "#B4AFA6" : "#57534E"),
          next,
        );
      });

      /* 4. 采样右侧高清肖像真实像素颜色 */
      const portraitEl = section.querySelector('[data-dissolve="portrait"]');
      if (portraitEl) {
        const pr = portraitEl.getBoundingClientRect();
        const r = {
          left: pr.left - secRect.left,
          top: pr.top - secRect.top,
          width: pr.width,
          height: pr.height,
        };
        if (r.width > 10 && r.height > 10) {
          let sampledPixels: Uint8ClampedArray | null = null;
          const cols = 30;
          const rows = 40;

          try {
            const img = new Image();
            img.crossOrigin = "anonymous";
            await new Promise<void>((resolve, reject) => {
              img.onload = () => resolve();
              img.onerror = () => reject(new Error("img load failed"));
              img.src = portraitSrc;
            });
            if (cancelled) return;

            const off = document.createElement("canvas");
            off.width = cols;
            off.height = rows;
            const octx = off.getContext("2d", { willReadFrequently: true });
            if (octx) {
              octx.drawImage(img, 0, 0, cols, rows);
              sampledPixels = octx.getImageData(0, 0, cols, rows).data;
            }
          } catch {
            sampledPixels = null;
          }

          if (cancelled) return;

          for (let py = 0; py < rows; py++) {
            for (let px = 0; px < cols; px++) {
              if (rand() > 0.62) continue;
              const normX = px / cols;
              const normY = py / rows;
              let color =
                fallbackPhotoPalette[Math.floor(rand() * fallbackPhotoPalette.length)];

              if (sampledPixels) {
                const idx = (py * cols + px) * 4;
                const cr = sampledPixels[idx];
                const cg = sampledPixels[idx + 1];
                const cb = sampledPixels[idx + 2];
                const boost = isDark && cr + cg + cb < 110 ? 50 : 0;
                color = `rgb(${Math.min(255, cr + boost)}, ${Math.min(255, cg + boost)}, ${Math.min(255, cb + boost)})`;
              }

              next.push({
                ox: r.left + normX * r.width,
                oy: r.top + normY * r.height,
                vx: 45 + rand() * 185 + normX * 75,
                vy: -65 - rand() * 165 + (normY - 0.5) * 40,
                size: 1.4 + rand() * 1.9,
                tStart: 0.05 + (1 - normX) * 0.2 + rand() * 0.1,
                tSpan: 0.48 + rand() * 0.24,
                freq: 4 + rand() * 5,
                amp: 10 + rand() * 20,
                phase: rand() * Math.PI * 2,
                color,
              });
            }
          }
        }
      }

      if (!cancelled) {
        particlesRef.current = next;
        drawFrame(progress.get());
      }
    };

    const scheduleRebuild = () => {
      void buildParticles();
    };

    // 等待字体加载完毕 + 入场位移动画完全落定后再精准采样像素坐标
    let settleTimer: number | null = null;
    const triggerAfterFonts = () => {
      scheduleRebuild();
      settleTimer = window.setTimeout(scheduleRebuild, 950);
    };

    if (document.fonts?.ready) {
      document.fonts.ready.then(triggerAfterFonts);
    } else {
      triggerAfterFonts();
    }

    const ro = new ResizeObserver(() => scheduleRebuild());
    ro.observe(section);

    const unsubscribe = progress.on("change", (val) => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        drawFrame(val);
      });
    });

    return () => {
      cancelled = true;
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      ro.disconnect();
      unsubscribe();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [sectionRef, progress, portraitSrc, displayName, theme, reduceMotion, ready]);

  if (reduceMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 z-20 size-full"
    />
  );
}
