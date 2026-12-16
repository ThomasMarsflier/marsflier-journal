"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useSensory } from "@/components/providers/SensoryProvider";

export interface OrbitCardItem {
  /** Short uppercase index/kicker, e.g. "01 · ESSAYS" */
  kicker: string;
  /** Flowing calligraphic English word, e.g. "Essays" */
  scriptWord: string;
}

export interface OrbitNavItem {
  label: string;
  active?: boolean;
  onClick?: () => void;
}

export interface OrbitHeroProps {
  brand: string;
  brandSlot?: ReactNode;
  navItems?: OrbitNavItem[];
  rightHeaderSlot?: ReactNode;
  eyebrow?: string;
  titleLine1: string;
  titleLine2: string;
  /** Use "\n" for a line break. */
  subtitle: string;
  primaryCta: string;
  onPrimaryCta?: () => void;
  secondaryCta: string;
  onSecondaryCta?: () => void;
  /** Borderless transparent cutout centerpiece image */
  headImageUrl?: string;
  headImageAlt?: string;
  orbitCards?: OrbitCardItem[];
  leftCardStatus?: string;
  leftCardTitle: string;
  leftCardSubtitle: string;
  leftCardStats?: { label: string; value: number }[];
  rightCardTitle: string;
  rightCardSubtitle: string;
  rightCardAvatar?: string;
  onRightCardClick?: () => void;
  badgeText?: string;
  bottomLeftSlot?: ReactNode;
  bottomRightTitle?: string;
  bottomRightSubtitle?: string;
  onScrollDown?: () => void;
  /** Seconds for one full turn of the text ring. */
  ringSeconds?: number;
  className?: string;
}

const ORBIT_CSS = `
:where(.oh *){box-sizing:border-box}
.oh{
  position:relative;
  width:100%;
  min-height:100svh;
  overflow:hidden;
  background:var(--bg-canvas);
  color:var(--text-primary);
  isolation:isolate;
}
.oh-ambient{
  position:absolute;
  inset:0;
  pointer-events:none;
  z-index:0;
  background:
    radial-gradient(58% 46% at 50% 68%, color-mix(in srgb, var(--accent) 13%, transparent) 0%, transparent 72%),
    radial-gradient(40% 34% at 16% 34%, color-mix(in srgb, var(--accent-2) 9%, transparent) 0%, transparent 70%),
    radial-gradient(40% 34% at 84% 36%, color-mix(in srgb, var(--accent-3) 9%, transparent) 0%, transparent 70%);
}
.dark .oh-ambient{
  background:
    radial-gradient(44% 40% at 50% 70%, color-mix(in srgb, var(--accent) 24%, transparent) 0%, transparent 68%),
    radial-gradient(36% 32% at 50% 72%, rgba(255,255,255,0.08) 0%, transparent 60%),
    radial-gradient(40% 34% at 18% 36%, color-mix(in srgb, var(--accent-2) 11%, transparent) 0%, transparent 70%),
    radial-gradient(40% 34% at 82% 38%, color-mix(in srgb, var(--accent-3) 11%, transparent) 0%, transparent 70%);
}
.oh-stage-wrap{
  position:relative;
  z-index:1;
  width:100%;
  display:flex;
  justify-content:center;
  align-items:center;
  min-height:100svh;
}
.oh-stage-scaler{
  position:relative;
  width:calc(1440px * var(--oh-s, 1));
  height:calc(960px * var(--oh-s, 1));
  flex-shrink:0;
}
.oh .oh-stage{
  position:absolute;
  left:0;
  top:0;
  width:1440px;
  height:960px;
  transform:scale(var(--oh-s, 1));
  transform-origin:0 0;
  color:var(--text-primary);
  -webkit-font-smoothing:antialiased;
  line-height:normal;
  letter-spacing:normal;
  text-align:left;
}
.oh .abs{position:absolute}

/* top header: 3-column grid so left / center / right can NEVER overlap */
.oh .oh-topbar{
  position:absolute;
  left:56px;
  right:56px;
  top:22px;
  z-index:30;
  display:grid;
  grid-template-columns:1fr auto 1fr;
  align-items:center;
  gap:20px;
}
.oh .oh-brand{
  justify-self:start;
  display:flex;
  align-items:center;
  gap:12px;
}
.oh .oh-menu{
  justify-self:center;
  height:40px;
  border-radius:9999px;
  background:var(--bg-glass);
  backdrop-filter:blur(18px);
  -webkit-backdrop-filter:blur(18px);
  box-shadow:inset 0 0 0 1px var(--border-subtle), 0 8px 24px -14px rgba(0,0,0,.22);
  display:flex;
  align-items:center;
  padding:0 5px;
  gap:2px;
}
.oh .oh-menu button{
  height:30px;
  padding:0 16px;
  border-radius:9999px;
  font-size:13px;
  font-weight:500;
  color:var(--text-secondary);
  letter-spacing:0.01em;
  transition:background .25s ease, color .25s ease, box-shadow .25s ease;
  cursor:pointer;
  white-space:nowrap;
}
.oh .oh-menu button:hover{
  color:var(--text-primary);
  background:color-mix(in srgb, var(--text-primary) 6%, transparent);
}
.oh .oh-menu button.on{
  background:var(--bg-card);
  color:var(--text-primary);
  box-shadow:inset 0 0 0 1px var(--border-subtle), 0 4px 12px -4px rgba(0,0,0,.16);
}
.oh .oh-right-header{
  justify-self:end;
  display:flex;
  align-items:center;
  gap:10px;
}

/* headline: grand calligraphic Marsflier + refined italic slogan */
.oh .oh-eyebrow{
  left:0;
  right:0;
  top:90px;
  text-align:center;
  font-family:var(--font-mono), ui-monospace, monospace;
  font-size:11px;
  letter-spacing:0.32em;
  text-transform:uppercase;
  color:var(--text-secondary);
  z-index:10;
}
.oh .h1{
  left:0;
  right:0;
  top:110px;
  text-align:center;
  color:var(--text-primary);
  z-index:10;
}
.oh .h1 .l1{
  display:block;
  font-family:var(--font-script), "Snell Roundhand", "Apple Chancery", cursive;
  font-weight:400;
  font-size:130px;
  line-height:1.05;
  letter-spacing:0.025em;
}
.oh .h1 .l1-dot{
  font-family:var(--font-serif), Georgia, serif;
  font-size:0.6em;
  margin-left:4px;
  color:var(--accent);
}
.oh .h1 .l2{
  display:block;
  margin-top:0px;
  font-family:var(--font-serif), Georgia, serif;
  font-style:italic;
  font-weight:400;
  font-size:36px;
  line-height:1.25;
  letter-spacing:0.04em;
  color:color-mix(in srgb, var(--text-primary) 84%, var(--accent) 16%);
}
.oh .sub{
  left:0;
  right:0;
  top:308px;
  text-align:center;
  font-size:15px;
  line-height:24px;
  color:var(--text-secondary);
  letter-spacing:0.02em;
  z-index:10;
}
.oh .cta-row{
  left:0;
  right:0;
  top:376px;
  display:flex;
  align-items:center;
  justify-content:center;
  gap:14px;
  z-index:15;
}
.oh .h1 .title-annotation{
  position:absolute;
  left:50%;
  top:-28px;
  transform:translate(-50%, 6px) scale(0.96);
  opacity:0;
  pointer-events:none;
  white-space:nowrap;
  padding:5px 14px;
  border-radius:9999px;
  border:1px solid color-mix(in srgb, var(--accent) 35%, var(--border-subtle));
  background:color-mix(in srgb, var(--bg-card) 90%, transparent);
  backdrop-filter:blur(12px);
  -webkit-backdrop-filter:blur(12px);
  font-family:"Xingkai SC", "STXingkai", "FZXingKai-S04S", var(--font-xingkai), "Kaiti SC", "STKaiti", serif;
  font-size:17px;
  font-weight:700;
  letter-spacing:0.12em;
  color:var(--accent);
  box-shadow:0 12px 28px -12px rgba(0,0,0,.25);
  transition:opacity .32s cubic-bezier(.22,1,.36,1), transform .36s cubic-bezier(.22,1,.36,1);
}
.oh .h1:hover .title-annotation{
  opacity:1;
  transform:translate(-50%, 0) scale(1);
}
.oh .btn-primary{
  height:48px;
  padding:0 12px 0 24px;
  border-radius:9999px;
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:10px;
  font-size:14.5px;
  font-weight:500;
  letter-spacing:0.01em;
  cursor:pointer;
  background:#1D2E4A;
  color:#F6F7F4;
  border:1px solid #1D2E4A;
  box-shadow:0 14px 32px -12px rgba(29,46,74,.55);
  transition:transform .28s cubic-bezier(.22,1,.36,1), box-shadow .28s ease, filter .25s ease;
}
.oh .btn-primary:hover{
  transform:translateY(-2px);
  box-shadow:0 18px 38px -12px rgba(29,46,74,.68);
}
.dark .oh .btn-primary{
  background:var(--accent);
  color:#11100E;
  border-color:color-mix(in srgb, var(--accent) 80%, #fff 20%);
  box-shadow:0 14px 34px -10px color-mix(in srgb, var(--accent) 55%, transparent);
}
.dark .oh .btn-primary:hover{
  filter:brightness(1.08);
}
.oh .btn-primary .btn-detach{
  width:28px;
  height:28px;
  border-radius:9999px;
  display:grid;
  place-items:center;
  background:rgba(255,255,255,0.16);
  transition:transform .34s cubic-bezier(.22,1,.36,1), background .25s ease;
}
.dark .oh .btn-primary .btn-detach{
  background:rgba(17,16,14,0.14);
}
.oh .btn-primary:hover .btn-detach{
  transform:translateX(5px) scale(1.06);
}
.oh .btn-primary svg,
.oh .btn-secondary svg{
  width:14px;
  height:14px;
  transition:transform .3s cubic-bezier(.3,1.4,.5,1);
}
.oh .btn-primary:hover svg{transform:translateX(1.5px)}
.oh .btn-secondary{
  height:48px;
  padding:0 22px 0 12px;
  border-radius:9999px;
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:10px;
  font-size:14.5px;
  font-weight:500;
  cursor:pointer;
  background:var(--bg-card);
  color:var(--text-primary);
  box-shadow:inset 0 0 0 1px var(--border-subtle), 0 8px 22px -12px rgba(0,0,0,.22);
  transition:transform .28s cubic-bezier(.22,1,.36,1), border-color .25s ease, box-shadow .25s ease;
}
.oh .btn-secondary:hover{
  transform:translateY(-2px);
  box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--accent) 45%, var(--border-subtle)), 0 12px 26px -12px rgba(0,0,0,.28);
}
.oh .btn-secondary i{
  width:26px;
  height:26px;
  border-radius:50%;
  background:var(--text-primary);
  color:var(--bg-canvas);
  display:grid;
  place-items:center;
  transition:transform .34s cubic-bezier(.22,1,.36,1);
}
.oh .btn-secondary:hover i{transform:translateX(-3px) scale(1.06)}
.oh .btn-secondary:hover svg{transform:translateY(2px)}

/* centre: borderless sculptural monochrome head in pure 3D calligraphic text orbit */
.oh .scene{
  left:0;
  top:0;
  width:1440px;
  height:960px;
  perspective:1980px;
  perspective-origin:907px 730px;
  pointer-events:none;
}
.oh .world{position:absolute;inset:0;transform-style:preserve-3d}
.oh .head-aura{
  position:absolute;
  left:480px;
  top:470px;
  width:480px;
  height:460px;
  border-radius:50%;
  background:radial-gradient(circle, color-mix(in srgb, var(--accent) 20%, transparent) 0%, transparent 68%);
  filter:blur(34px);
  opacity:0.45;
  transform:translateZ(-30px);
}
.dark .oh .head-aura{
  background:radial-gradient(circle, color-mix(in srgb, var(--accent) 34%, rgba(255,255,255,0.22)) 0%, transparent 66%);
  opacity:0.78;
}
.oh .man{
  position:absolute;
  left:360px;
  top:444px;
  width:720px;
  height:537px;
  max-width:none;
  object-fit:contain;
  transform:translateZ(0);
  -webkit-mask-image:linear-gradient(to bottom, #000 84%, transparent 100%);
  mask-image:linear-gradient(to bottom, #000 84%, transparent 100%);
  filter:drop-shadow(0 18px 34px rgba(20,18,16,0.14));
}
.dark .oh .man{
  filter:brightness(1.08) contrast(1.06) drop-shadow(0 0 28px color-mix(in srgb, var(--accent) 26%, rgba(255,255,255,0.12)));
}

.oh .ringwrap{position:absolute;left:729px;top:675px;width:0;height:0;transform-style:preserve-3d}
.oh .orb{position:absolute;left:0;top:0;transform-style:preserve-3d;transform:rotateX(15.7deg) rotateZ(-2.8deg)}
.oh .spin,.oh .pnl{position:absolute;left:0;top:0;transform-style:preserve-3d}
.oh .path{
  position:absolute;
  border-radius:50%;
  box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--text-primary) 16%, transparent);
  clip-path:inset(0 0 50% 0);
}
.oh .st{position:absolute;overflow:hidden;transition:opacity .45s ease}

/* Pure borderless, background-less floating calligraphic text ribbon */
.oh .pn.text-ribbon{
  position:absolute;
  left:0;
  top:0;
  background:transparent;
  border:none;
  box-shadow:none;
  overflow:visible;
}
.oh .pn.text-ribbon .ct{
  position:absolute;
  inset:0;
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  text-align:center;
  padding:0 12px;
  transition:opacity .45s ease;
}
.oh .pn.text-ribbon .kicker{
  font-family:var(--font-mono), ui-monospace, monospace;
  font-size:9.5px;
  font-weight:600;
  letter-spacing:0.3em;
  text-transform:uppercase;
  color:var(--accent);
  line-height:1;
  white-space:nowrap;
  text-shadow:
    0 0 14px color-mix(in srgb, var(--bg-canvas) 95%, transparent),
    0 1px 6px color-mix(in srgb, var(--bg-canvas) 90%, transparent);
}
.oh .pn.text-ribbon .script-word{
  margin-top:4px;
  font-family:var(--font-script), "Snell Roundhand", "Apple Chancery", cursive;
  font-weight:400;
  font-size:62px;
  line-height:1.08;
  letter-spacing:0.03em;
  color:var(--text-primary);
  white-space:nowrap;
  text-shadow:
    0 0 26px color-mix(in srgb, var(--bg-canvas) 96%, transparent),
    0 2px 12px color-mix(in srgb, var(--bg-canvas) 92%, transparent),
    0 0 4px color-mix(in srgb, var(--bg-canvas) 85%, transparent);
}
.dark .oh .pn.text-ribbon .script-word{
  color:color-mix(in srgb, var(--text-primary) 92%, var(--accent) 8%);
  text-shadow:
    0 0 28px color-mix(in srgb, var(--bg-canvas) 95%, transparent),
    0 0 18px color-mix(in srgb, var(--accent) 34%, transparent),
    0 2px 10px rgba(0,0,0,0.85);
}
.oh .bk .st{opacity:0}

/* connector pulse lines */
.oh .lines{left:0;top:0;width:1440px;height:960px;pointer-events:none;overflow:visible}
.oh .lines path{
  fill:none;
  stroke:color-mix(in srgb, var(--text-primary) 20%, transparent);
  stroke-width:1.15;
}
.oh .lines .pulse{
  stroke:var(--accent);
  stroke-width:1.7;
  stroke-linecap:round;
  stroke-dasharray:28 600;
  animation:oh-pulse 5.5s cubic-bezier(.45,0,.3,1) 2.2s infinite both;
}
.oh .lines .pulse.r{animation-delay:4s}

/* floating tilted cards: borderless translucent editorial feel + BOLD XINGKAI calligraphy titles */
.oh .card{
  position:absolute;
  border-radius:26px;
  background:color-mix(in srgb, var(--bg-card) 72%, transparent);
  backdrop-filter:blur(20px);
  -webkit-backdrop-filter:blur(20px);
  border:none;
  box-shadow:0 24px 48px -26px rgba(0,0,0,.22);
  z-index:12;
}
.dark .oh .card{
  background:color-mix(in srgb, var(--bg-card) 68%, transparent);
  box-shadow:0 26px 54px -22px rgba(0,0,0,.68);
}
.oh .cardL{left:84px;top:250px;width:232px;height:218px;transform:rotate(-5.5deg)}
.oh .cardR{left:1120px;top:350px;width:222px;height:204px;transform:rotate(7deg);cursor:pointer;transition:transform .28s ease, box-shadow .28s ease}
.oh .cardR:hover{
  box-shadow:0 28px 54px -22px color-mix(in srgb, var(--accent) 32%, rgba(0,0,0,.28));
}
.oh .cardL .wave{
  position:absolute;
  left:24px;
  top:22px;
  width:34px;
  height:34px;
  border-radius:50%;
  background:color-mix(in srgb, var(--accent) 16%, var(--bg-canvas));
  display:flex;
  align-items:center;
  justify-content:center;
  gap:2.4px;
}
.oh .cardL .status-chip{
  position:absolute;
  right:22px;
  top:28px;
  display:inline-flex;
  align-items:center;
  gap:6px;
  font-family:var(--font-mono), ui-monospace, monospace;
  font-size:10px;
  letter-spacing:0.08em;
  color:var(--text-secondary);
}
.oh .cardL .status-dot{
  width:6px;
  height:6px;
  border-radius:50%;
  background:#10b981;
  box-shadow:0 0 0 3px rgba(16,185,129,0.22);
}
.oh .wave b{width:2px;border-radius:2px;background:var(--accent);animation:oh-eq 1.2s ease-in-out infinite}
.oh .wave b:nth-child(1){height:5px;animation-delay:-.2s}
.oh .wave b:nth-child(2){height:11px;animation-delay:-.5s}
.oh .wave b:nth-child(3){height:16px;animation-delay:-.1s}
.oh .wave b:nth-child(4){height:11px;animation-delay:-.7s}
.oh .wave b:nth-child(5){height:5px;animation-delay:-.35s}
.oh .card h4{
  position:absolute;
  font-family:"Xingkai SC", "STXingkai", "FZXingKai-S04S", var(--font-xingkai), "Kaiti SC", "STKaiti", serif;
  font-size:27px;
  line-height:1.15;
  font-weight:700;
  letter-spacing:0.05em;
  color:var(--text-primary);
  text-shadow:0 1px 0 color-mix(in srgb, var(--text-primary) 18%, transparent);
}
.oh .card p{
  position:absolute;
  font-size:13px;
  line-height:19px;
  color:var(--text-secondary);
}
.oh .cardL h4{left:24px;top:68px;right:18px}
.oh .cardL .mini-stats{
  position:absolute;
  left:24px;
  right:20px;
  bottom:20px;
  display:flex;
  gap:16px;
  padding-top:10px;
  border-top:1px solid color-mix(in srgb, var(--text-primary) 10%, transparent);
}
.oh .cardR h4{left:24px;top:72px;right:18px}
.oh .cardR p{left:24px;top:118px;right:18px}
.oh .stack{position:absolute;left:24px;top:24px;display:flex}
.oh .stack i{
  width:32px;
  height:32px;
  border-radius:50%;
  background:var(--bg-canvas) center/cover;
  box-shadow:0 0 0 2px var(--bg-card);
  margin-right:-8px;
  display:grid;
  place-items:center;
  font-style:normal;
  font-size:12px;
  font-weight:600;
  color:var(--text-primary);
}
.oh .stack i.mono-badge{
  background:color-mix(in srgb, var(--text-primary) 10%, var(--bg-card));
  font-family:var(--font-script), cursive;
  font-size:15px;
}
.oh .stack i.plus{
  background:var(--accent);
  font-size:17px;
  font-weight:600;
  color:#11100E;
  box-shadow:0 4px 12px -4px rgba(0,0,0,.22), 0 0 0 2px var(--bg-card);
}

/* rotating circular badge */
.oh .badge{left:1268px;top:156px;width:96px;height:96px;z-index:10}
.oh .badge .orb{width:96px;height:96px;animation:oh-spin 22s linear infinite}
.oh .badge text{
  font-family:var(--font-mono), ui-monospace, monospace;
  font-size:8.2px;
  font-weight:600;
  letter-spacing:.18em;
  fill:var(--text-secondary);
}
.oh .badge .star{position:absolute;left:33px;top:33px;width:30px;height:30px}

/* corners */
.oh .corner-bl{left:56px;bottom:32px;z-index:20;max-width:380px}
.oh .tl-line{display:block;width:30px;height:2px;background:var(--accent);border-radius:1px;margin-bottom:12px}
.oh .corner-br{right:56px;bottom:32px;z-index:20;text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:10px}
.oh .br-star{width:22px;height:24px}
.oh .br-line{display:block;width:28px;height:2px;background:var(--accent);border-radius:1px}
.oh .calm{font-size:14.5px;line-height:20px;color:var(--text-secondary);letter-spacing:0.01em}

/* motion */
@keyframes oh-rise{from{opacity:0;translate:0 18px;filter:blur(10px)}to{opacity:1;translate:0 0;filter:blur(0)}}
@keyframes oh-drop{from{opacity:0;transform:translateY(-12px)}to{opacity:1;transform:none}}
@keyframes oh-head{from{opacity:0;transform:translateY(56px) scale(.96);filter:blur(10px)}to{opacity:1;transform:none;filter:none}}
@keyframes oh-popL{from{opacity:0;transform:rotate(-16deg) translate(-30px,20px) scale(.86);filter:blur(8px)}to{opacity:1;transform:rotate(-5.5deg);filter:none}}
@keyframes oh-popR{from{opacity:0;transform:rotate(18deg) translate(30px,20px) scale(.86);filter:blur(8px)}to{opacity:1;transform:rotate(7deg);filter:none}}
@keyframes oh-floatA{0%,100%{translate:0 0;rotate:0deg}50%{translate:0 -9px;rotate:-1.2deg}}
@keyframes oh-floatB{0%,100%{translate:0 0;rotate:0deg}50%{translate:0 -8px;rotate:1.4deg}}
@keyframes oh-draw{from{stroke-dashoffset:var(--len)}to{stroke-dashoffset:0}}
@keyframes oh-pulse{0%{stroke-dashoffset:26;opacity:0}8%{opacity:1}55%{opacity:1}70%,100%{stroke-dashoffset:-330;opacity:0}}
@keyframes oh-spin{to{transform:rotate(360deg)}}
@keyframes oh-twinkle{0%,100%{transform:scale(1) rotate(0)}50%{transform:scale(.78) rotate(45deg)}}
@keyframes oh-eq{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.45)}}
@keyframes oh-pop{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}
@keyframes oh-ringin{from{transform:translateY(50px) scale(.76)}to{transform:none}}
@keyframes oh-facein{from{opacity:0}to{opacity:1}}

.oh .in-nav{animation:oh-drop .75s cubic-bezier(.2,.8,.2,1) .08s both}
.oh .h1 .l1{animation:oh-rise .95s cubic-bezier(.2,.8,.2,1) .2s both}
.oh .h1 .l2{animation:oh-rise .95s cubic-bezier(.2,.8,.2,1) .34s both}
.oh .sub{animation:oh-rise .85s cubic-bezier(.2,.8,.2,1) .5s both}
.oh .cta-row{animation:oh-rise .8s cubic-bezier(.2,.8,.2,1) .64s both}
.oh .man{animation:oh-head 1.3s cubic-bezier(.2,.8,.2,1) .38s both}
.oh .ringwrap{animation:oh-ringin 1.6s cubic-bezier(.2,.8,.2,1) .55s both}
.oh .st,.oh .path{animation:oh-facein 1.1s ease .75s both}
.oh .cardL{animation:oh-popL 1s cubic-bezier(.2,1.25,.35,1) .9s both}
.oh .cardR{animation:oh-popR 1s cubic-bezier(.2,1.25,.35,1) 1.05s both}
.oh .cardL .float{animation:oh-floatA 6s ease-in-out 2s infinite}
.oh .cardR .float{animation:oh-floatB 6.8s ease-in-out 2.4s infinite}
.oh .float{position:absolute;inset:0;border-radius:inherit}
.oh .lines .base{stroke-dasharray:var(--len);animation:oh-draw 1.2s cubic-bezier(.5,0,.2,1) 1.3s both}
.oh .badge{animation:oh-pop .9s cubic-bezier(.2,1.3,.4,1) .9s both}
.oh .badge .star,.oh .br-star{animation:oh-twinkle 4s ease-in-out 1.8s infinite}
.oh .corner{animation:oh-rise .95s cubic-bezier(.2,.8,.2,1) 1.1s both}

@media (prefers-reduced-motion: reduce){
  .oh *, .oh *::before{animation:none !important}
  .oh .lines .pulse{display:none}
}
`;

interface TextOrbitSpec {
  phi: number;
  arc: number;
  y: number;
  h: number;
  cardIdx: number;
}

// 8 grand pure-typography calligraphic ribbons evenly orbiting the 3D cylinder
const TEXT_ORBIT_LAYOUT: TextOrbitSpec[] = [
  { phi: -20, arc: 44, y: -38, h: 112, cardIdx: 0 },
  { phi: 28, arc: 44, y: 88, h: 112, cardIdx: 1 },
  { phi: 74, arc: 42, y: -12, h: 112, cardIdx: 2 },
  { phi: 120, arc: 44, y: 108, h: 112, cardIdx: 3 },
  { phi: 165, arc: 42, y: -32, h: 112, cardIdx: 4 },
  { phi: -148, arc: 44, y: 94, h: 112, cardIdx: 5 },
  { phi: -104, arc: 44, y: -24, h: 112, cardIdx: 6 },
  { phi: -60, arc: 44, y: 114, h: 112, cardIdx: 7 },
];

const DEFAULT_CARDS: OrbitCardItem[] = [
  { kicker: "01 · ESSAYS", scriptWord: "Essays" },
  { kicker: "02 · NOTES", scriptWord: "Fragments" },
  { kicker: "03 · FILM", scriptWord: "Frames" },
  { kicker: "04 · SHELF", scriptWord: "Library" },
  { kicker: "05 · AUDIO", scriptWord: "Vinyl" },
  { kicker: "06 · SPACE", scriptWord: "Studio" },
  { kicker: "07 · MOOD", scriptWord: "Nocturne" },
  { kicker: "08 · MIND", scriptWord: "Solitude" },
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildTextRibbonHtml(
  spec: TextOrbitSpec,
  widthStr: string,
  cards: OrbitCardItem[],
): string {
  const card = cards[spec.cardIdx % cards.length] ?? DEFAULT_CARDS[0];
  return (
    `<div class="pn text-ribbon" style="width:${widthStr}px;height:${spec.h}px">` +
    `<div class="ct">` +
    `<span class="kicker">${escapeHtml(card.kicker)}</span>` +
    `<span class="script-word">${escapeHtml(card.scriptWord)}</span>` +
    `</div></div>`
  );
}

function ArrowSvg({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={d} />
    </svg>
  );
}

export function OrbitHero({
  brand,
  brandSlot,
  navItems = [],
  rightHeaderSlot,
  eyebrow = "NO.01 — DIGITAL GARDEN — 2026",
  titleLine1,
  titleLine2,
  subtitle,
  primaryCta,
  onPrimaryCta,
  secondaryCta,
  onSecondaryCta,
  headImageUrl = "/images/orbit-head.webp",
  headImageAlt = "Sculptural Monochrome Portrait",
  orbitCards,
  leftCardStatus,
  leftCardTitle,
  leftCardSubtitle,
  leftCardStats = [],
  rightCardTitle,
  rightCardSubtitle,
  rightCardAvatar,
  onRightCardClick,
  badgeText = "MARSFLIER DIGITAL GARDEN • SLOW READING •",
  bottomLeftSlot,
  bottomRightTitle = "Less noise.",
  bottomRightSubtitle = "More clarity.",
  onScrollDown,
  ringSeconds = 50,
  className,
}: OrbitHeroProps) {
  const rootRef = useRef<HTMLElement>(null);
  const desktopSpinRef = useRef<HTMLDivElement>(null);
  const mobileSpinRef = useRef<HTMLDivElement>(null);
  const [isCompact, setIsCompact] = useState(false);
  const { playSound } = useSensory();

  // 长按 0.8s 环形进入刊物彩蛋（点按同样立即生效）
  const [holdProgress, setHoldProgress] = useState(0);
  const holdRafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const holdTriggeredRef = useRef<boolean>(false);

  const cancelHold = useCallback(() => {
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    setHoldProgress(0);
  }, []);

  const startHold = useCallback(() => {
    if (!onScrollDown) return;
    cancelHold();
    holdTriggeredRef.current = false;
    holdStartRef.current = performance.now();
    playSound("press");
    const DURATION = 760;
    const step = (now: number) => {
      const p = Math.min(1, (now - holdStartRef.current) / DURATION);
      setHoldProgress(p);
      if (p >= 1) {
        holdRafRef.current = null;
        holdTriggeredRef.current = true;
        playSound("click");
        setHoldProgress(0);
        onScrollDown();
        return;
      }
      holdRafRef.current = requestAnimationFrame(step);
    };
    holdRafRef.current = requestAnimationFrame(step);
  }, [cancelHold, onScrollDown, playSound]);

  useEffect(() => cancelHold, [cancelHold]);

  const cards = useMemo(
    () => (orbitCards && orbitCards.length > 0 ? orbitCards : DEFAULT_CARDS),
    [orbitCards],
  );

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = window.innerHeight || 960;
      const compact = w < 900;
      setIsCompact(compact);
      if (!compact) {
        const scaleByWidth = w / 1440;
        const scaleByHeight = Math.max(0.72, Math.min(1.06, h / 940));
        const s = Math.min(scaleByWidth, scaleByHeight);
        el.style.setProperty("--oh-s", String(Number(s.toFixed(4))));
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    const rootEl = rootRef.current;
    const spin = isCompact ? mobileSpinRef.current : desktopSpinRef.current;
    if (!spin) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const R = 352;
    // 移动端增大单切片弧度，直接减少近半 3D DOM 节点，显著提升手机端首屏与滑动帧率
    const MAXSTEP = isCompact ? 5.6 : 3.2;
    const SPEED = 360 / ringSeconds;

    spin.innerHTML = "";
    const parent = spin.parentElement;
    parent?.querySelector(".path")?.remove();

    const path = document.createElement("div");
    path.className = "path";
    path.style.cssText = `width:${2 * (R + 3)}px;height:${2 * (R + 3)}px;left:${-(R + 3)}px;top:${-(R + 3)}px;transform:translateY(-52px) rotateX(90deg)`;
    parent?.insertBefore(path, spin);

    const panels = TEXT_ORBIT_LAYOUT.map((spec) => {
      const n = Math.ceil(spec.arc / MAXSTEP);
      const d = spec.arc / n;
      const rad = Math.PI / 180;
      const W = R * spec.arc * rad;
      const slice = W / n;
      const chord = 2 * R * Math.sin((d * rad) / 2) + 1.2;
      const el = document.createElement("div");
      el.className = "pnl";
      const innerHtml = buildTextRibbonHtml(spec, W.toFixed(1), cards);
      let html = "";
      for (let i = 0; i < n; i++) {
        const a = spec.phi - spec.arc / 2 + d * (i + 0.5);
        html +=
          `<div class="st" style="width:${chord.toFixed(2)}px;height:${spec.h}px;left:${(-chord / 2).toFixed(2)}px;top:${spec.y - spec.h / 2}px;transform:rotateY(${a.toFixed(3)}deg) translateZ(${(R * Math.cos((d * rad) / 2)).toFixed(2)}px)">` +
          `<div style="position:absolute;top:0;left:${(-(i * slice) - (chord - slice) / 2).toFixed(2)}px">${innerHtml}</div>` +
          `</div>`;
      }
      el.innerHTML = html;
      spin.appendChild(el);
      return { el, phi: spec.phi, back: null as boolean | null };
    });

    const place = (a: number) => {
      spin.style.transform = `rotateY(${a.toFixed(2)}deg)`;
      for (const p of panels) {
        const b = Math.cos(((p.phi + a) * Math.PI) / 180) < 0.02;
        if (b !== p.back) {
          p.back = b;
          p.el.classList.toggle("bk", b);
        }
      }
    };

    place(0);
    if (prefersReduced) {
      return () => {
        path.remove();
      };
    }

    let raf = 0;
    let running = true;
    let angle = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      angle += dt * SPEED;
      place(angle);
      raf = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (running) return;
      running = true;
      lastTime = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    raf = requestAnimationFrame(tick);

    // 离开第 1 屏视口后自动暂停 3D 环绕动画，释放手机 CPU/GPU 给第 2、3 屏流畅滑动
    let observer: IntersectionObserver | null = null;
    if (rootEl && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) startLoop();
          else stopLoop();
        },
        { threshold: 0.02 },
      );
      observer.observe(rootEl);
    }

    return () => {
      stopLoop();
      observer?.disconnect();
      path.remove();
    };
  }, [isCompact, ringSeconds, cards]);

  const subtitleLines = subtitle.split("\n");
  const rightSubtitleLines = rightCardSubtitle.split("\n");

  return (
    <section
      ref={rootRef}
      onPointerMove={e=>{
        if(e.pointerType!=="mouse"||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
        const el=e.currentTarget,box=el.getBoundingClientRect();
        const x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height;
        el.style.setProperty("--beam", x*100+"% "+y*100+"%");
        el.style.setProperty("--dx", (x-.5)*20+"px");
        el.style.setProperty("--dy", (y-.5)*14+"px");
      }}
      onPointerLeave={e=>{for(const key of ["--beam","--dx","--dy"])e.currentTarget.style.removeProperty(key)}}
      id="colophon"
      aria-label="个人扉页"
      className={`oh ${className ?? ""}`}
    >
      <style>{ORBIT_CSS}</style>
      <div aria-hidden className="oh-ambient" />

      {isCompact ? (
        /* ---------------- 移动端 / 小屏平板专属响应式舞台 ---------------- */
        <div className="relative z-10 mx-auto flex min-h-[100svh] max-w-xl flex-col justify-between px-5 pb-7 pt-5">
          <header className="in-nav flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {brandSlot ?? (
                <span className="font-script text-2xl tracking-wide text-ink">
                  {brand}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">{rightHeaderSlot}</div>
          </header>

          <div className="mt-5 text-center">
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted">
              {eyebrow}
            </p>
            <h1 className="mt-2 text-ink">
              <span
                style={{
                  fontFamily:
                    'var(--font-script), "Snell Roundhand", "Apple Chancery", cursive',
                }}
                className="font-script block text-[clamp(3.8rem,16vw,5.4rem)] font-normal leading-[1.06] tracking-[0.02em]"
              >
                {titleLine1}
                <span className="ml-0.5 font-serif text-[0.62em] text-accent">.</span>
              </span>
              <span className="mt-1 block font-serif text-[clamp(1.1rem,4.4vw,1.5rem)] font-normal italic text-ink/85">
                {titleLine2}
              </span>
            </h1>
            <p className="mx-auto mt-3 max-w-md text-[13px] leading-6 text-muted">
              {subtitleLines.map((line, i) => (
                <span key={i}>
                  {i > 0 && <br />}
                  {line}
                </span>
              ))}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onPrimaryCta}
                className="btn-primary !h-11 !px-5 !text-[13.5px]"
              >
                <span>{primaryCta}</span>
                <ArrowSvg d="M1.5 6h9M7 2.5L10.5 6 7 9.5" />
              </button>
              <button
                type="button"
                onClick={onSecondaryCta}
                className="btn-secondary !h-11 !pl-3 !pr-4 !text-[13.5px]"
              >
                <i>
                  <ArrowSvg d="M6 2.5v7M3 6.5L6 9.5l3-3" />
                </i>
                <span>{secondaryCta}</span>
              </button>
            </div>
          </div>

          {/* 移动端居中无边框黑白艺术人像 + 无边框 3D 纯花体文字环绕 */}
          <div className="relative mx-auto my-2 h-[290px] w-full overflow-hidden">
            <div
              className="pointer-events-none absolute left-1/2 top-1/2 h-[540px] w-[780px] -translate-x-1/2 -translate-y-1/2"
              style={{ transform: "scale(0.54)", transformOrigin: "center center" }}
            >
              <div
                className="relative h-full w-full"
                style={{ perspective: "1800px", perspectiveOrigin: "50% 48%" }}
              >
                <div className="world">
                  <div
                    className="head-aura"
                    style={{ left: "160px", top: "40px", width: "460px", height: "460px" }}
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="man"
                    style={{ left: "30px", top: "14px", width: "720px", height: "537px" }}
                    src={headImageUrl}
                    alt={headImageAlt}
                    fetchPriority="high"
                    decoding="async"
                  />
                  <div className="ringwrap" style={{ left: "390px", top: "248px" }}>
                    <div className="orb">
                      <div className="spin" ref={mobileSpinRef} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 移动端无边框粗体行楷双浮卡 */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-card/75 p-3.5 shadow-[0_18px_36px_-22px_rgba(0,0,0,0.22)] backdrop-blur-xl">
              <div className="mb-1.5 flex items-center gap-2">
                <span className="inline-flex size-6 items-center justify-center gap-[2px] rounded-full bg-accent/15">
                  <b className="h-2 w-[1.5px] rounded-full bg-accent" />
                  <b className="h-3.5 w-[1.5px] rounded-full bg-accent" />
                  <b className="h-2.5 w-[1.5px] rounded-full bg-accent" />
                </span>
                <span className="font-xingkai text-[19px] font-bold tracking-wider text-ink">
                  {leftCardTitle}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 pt-1">
                {leftCardStats.slice(0, 3).map((s) => (
                  <div key={s.label} className="min-w-0">
                    <div className="font-mono text-base font-semibold tabular-nums text-ink">
                      {String(s.value).padStart(2, "0")}
                    </div>
                    <div className="truncate text-[10px] text-muted">{s.label}</div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onRightCardClick ?? onPrimaryCta}
              className="rounded-2xl bg-card/75 p-3.5 text-left shadow-[0_18px_36px_-22px_rgba(0,0,0,0.22)] backdrop-blur-xl transition-transform active:scale-[0.98]"
            >
              <div className="mb-1.5 flex items-center">
                {rightCardAvatar && (
                  <span
                    className="-mr-1.5 inline-block size-6 rounded-full bg-cover bg-center ring-2 ring-card"
                    style={{ backgroundImage: `url(${rightCardAvatar})` }}
                  />
                )}
                <span className="-mr-1.5 grid size-6 place-items-center rounded-full bg-ink/10 font-script text-xs text-ink ring-2 ring-card">
                  M
                </span>
                <span className="grid size-6 place-items-center rounded-full bg-accent text-xs font-semibold text-[#11100E] ring-2 ring-card">
                  +
                </span>
              </div>
              <div className="font-xingkai text-[19px] font-bold tracking-wider text-ink">
                {rightCardTitle}
              </div>
              <div className="mt-0.5 line-clamp-2 text-[10.5px] leading-4 text-muted">
                {rightCardSubtitle.replace(/\n/g, " ")}
              </div>
            </button>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 pt-1">
            <div>{bottomLeftSlot}</div>
            {onScrollDown && (
              <button
                type="button"
                onClick={onScrollDown}
                className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-glass px-3 py-1.5 text-[11px] text-muted backdrop-blur-xl transition-colors hover:text-ink"
              >
                <span>推开数字门厅</span>
                <ArrowSvg d="M6 2.5v7M3 6.5L6 9.5l3-3" />
              </button>
            )}
          </div>
        </div>
      ) : (
        /* ---------------- 桌面端 1440×960 剧场级 3D 环绕舞台 ---------------- */
        <div className="oh-stage-wrap">
          <div className="oh-stage-scaler">
            <div className="oh-stage">
              {/* 顶部三栏 Grid 导航：严格防重叠 */}
              <header className="oh-topbar in-nav">
                <div className="oh-brand">
                  {brandSlot ?? (
                    <span className="font-script text-[26px] tracking-wide text-ink">
                      {brand}
                    </span>
                  )}
                </div>

                {navItems.length > 0 ? (
                  <nav className="oh-menu" aria-label="快速导航">
                    {navItems.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={item.onClick}
                        className={item.active ? "on" : undefined}
                      >
                        {item.label}
                      </button>
                    ))}
                  </nav>
                ) : (
                  <div />
                )}

                <div className="oh-right-header">{rightHeaderSlot}</div>
              </header>

              {/* 居中花体大标题与双行动按钮 */}
              <p className="abs oh-eyebrow in-nav">{eyebrow}</p>
              <h1
                className="abs h1 cursor-default"
                onMouseEnter={() => playSound("hover")}
              >
                <span aria-hidden className="title-annotation">
                  「缓慢而清醒 · 不迎合算法」
                </span>
                <span className="l1">
                  {titleLine1}
                  <span className="l1-dot">.</span>
                </span>
                <span className="l2">{titleLine2}</span>
              </h1>
              <p className="abs sub">
                {subtitleLines.map((line, i) => (
                  <span key={i}>
                    {i > 0 && <br />}
                    {line}
                  </span>
                ))}
              </p>

              <div className="abs cta-row">
                <button
                  type="button"
                  onMouseEnter={() => playSound("hover")}
                  onClick={() => {
                    playSound("click");
                    onPrimaryCta?.();
                  }}
                  className="btn-primary magnetic-pill"
                >
                  <span>{primaryCta}</span>
                  <span className="btn-detach" aria-hidden>
                    <ArrowSvg d="M1.5 6h9M7 2.5L10.5 6 7 9.5" />
                  </span>
                </button>
                <button
                  type="button"
                  onMouseEnter={() => playSound("hover")}
                  onClick={() => {
                    playSound("click");
                    onSecondaryCta?.();
                  }}
                  className="btn-secondary magnetic-pill"
                >
                  <i>
                    <ArrowSvg d="M6 2.5v7M3 6.5L6 9.5l3-3" />
                  </i>
                  <span>{secondaryCta}</span>
                </button>
              </div>

              {/* 脉冲光缆连接线 */}
              <svg className="abs lines" viewBox="0 0 1440 960" aria-hidden>
                <path
                  className="base"
                  style={{ "--len": "240" } as CSSProperties}
                  d="M219 462C219 532 262 606 420 620"
                />
                <path
                  className="base"
                  style={{ "--len": "230" } as CSSProperties}
                  d="M1216 550C1214 606 1176 648 1016 664"
                />
                <path className="pulse" d="M219 462C219 532 262 606 420 620" />
                <path className="pulse r" d="M1216 550C1214 606 1176 648 1016 664" />
              </svg>

              {/* 中心无边框黑白雕塑感人像 + 纯无边框大气 3D 花体文字环绕 */}
              <div className="abs scene">
                <div className="world">
                  <div className="head-aura" aria-hidden />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="man"
                    src={headImageUrl}
                    alt={headImageAlt}
                    fetchPriority="high"
                    decoding="async"
                  />
                  <div className="ringwrap">
                    <div className="orb">
                      <div className="spin" ref={desktopSpinRef} />
                    </div>
                  </div>
                </div>
              </div>

              {/* 左悬浮倾斜卡片：无边框通透质感 + 粗体行楷标题 */}
              <div className="card cardL">
                <div
                  className="float card"
                  style={{ position: "absolute", inset: 0, boxShadow: "none", background: "transparent", backdropFilter: "none" }}
                >
                  <span className="wave" aria-hidden>
                    <b />
                    <b />
                    <b />
                    <b />
                    <b />
                  </span>
                  {leftCardStatus && (
                    <span className="status-chip">
                      <span className="status-dot" />
                      {leftCardStatus}
                    </span>
                  )}
                  <h4>{leftCardTitle}</h4>
                  <p style={{ left: 24, top: 108, right: 20 }}>{leftCardSubtitle}</p>
                  {leftCardStats.length > 0 && (
                    <div className="mini-stats">
                      {leftCardStats.slice(0, 3).map((s) => (
                        <div key={s.label}>
                          <div className="font-mono text-[18px] font-semibold leading-none tabular-nums text-ink">
                            {String(s.value).padStart(2, "0")}
                          </div>
                          <div className="mt-1 text-[10.5px] text-muted">{s.label}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 右悬浮倾斜卡片：无边框通透质感 + 粗体行楷「访客创作广场」 */}
              <button
                type="button"
                onClick={onRightCardClick ?? onPrimaryCta}
                className="card cardR text-left"
              >
                <div
                  className="float card"
                  style={{ position: "absolute", inset: 0, boxShadow: "none", background: "transparent", backdropFilter: "none" }}
                >
                  <span className="stack" aria-hidden>
                    {rightCardAvatar && (
                      <i style={{ backgroundImage: `url(${rightCardAvatar})` }} />
                    )}
                    <i className="mono-badge">M</i>
                    <i className="mono-badge">G</i>
                    <i className="plus">+</i>
                  </span>
                  <h4>{rightCardTitle}</h4>
                  <p>
                    {rightSubtitleLines.map((line, i) => (
                      <span key={i}>
                        {i > 0 && <br />}
                        {line}
                      </span>
                    ))}
                  </p>
                </div>
              </button>

              {/* 右上旋转环形徽章 + 闪烁四角星 */}
              <div className="abs badge" aria-hidden>
                <svg className="orb" viewBox="0 0 96 96">
                  <defs>
                    <path
                      id="oh-circ"
                      d="M48 48m-38 0a38 38 0 1 1 76 0a38 38 0 1 1 -76 0"
                    />
                  </defs>
                  <text>
                    <textPath href="#oh-circ" startOffset="0" textLength="232">
                      {badgeText}
                    </textPath>
                  </text>
                </svg>
                <svg className="star" viewBox="-15 -15 30 30">
                  <path
                    d="M0-15C1-4 3-1.6 13 0C3 1.6 1 4 0 15C-1 4-3 1.6-13 0C-3-1.6-1-4 0-15Z"
                    fill="var(--accent)"
                  />
                </svg>
              </div>

              {/* 左下角：社交与订阅 */}
              <div className="abs corner-bl corner">
                <span className="tl-line" />
                {bottomLeftSlot}
              </div>

              {/* 右下角：四角星 + 格言 + 下滑入口 */}
              <div className="abs corner-br corner">
                <svg className="br-star" viewBox="-11 -12 22 24" aria-hidden>
                  <path
                    d="M0-12C.8-3.2 2.4-1.2 10 0C2.4 1.2.8 3.2 0 12C-.8 3.2-2.4 1.2-10 0C-2.4-1.2-.8-3.2 0-12Z"
                    fill="var(--accent)"
                  />
                </svg>
                <span className="br-line" />
                <p className="calm">
                  {bottomRightTitle}
                  <br />
                  {bottomRightSubtitle}
                </p>
                {onScrollDown && (
                  <button
                    type="button"
                    onPointerDown={startHold}
                    onPointerUp={cancelHold}
                    onPointerLeave={cancelHold}
                    onPointerCancel={cancelHold}
                    onClick={() => {
                      if (holdTriggeredRef.current) {
                        holdTriggeredRef.current = false;
                        return;
                      }
                      playSound("click");
                      onScrollDown();
                    }}
                    title="长按 0.8 秒或轻点推开数字门厅"
                    className="magnetic-pill group mt-1 inline-flex select-none items-center gap-2.5 rounded-full border border-subtle bg-glass py-1.5 pl-2 pr-4 text-[11.5px] text-muted backdrop-blur-xl transition-colors hover:border-accent/55 hover:text-ink"
                  >
                    <span className="relative grid size-7 place-items-center">
                      <svg className="size-7 -rotate-90" viewBox="0 0 28 28" aria-hidden>
                        <circle
                          cx="14"
                          cy="14"
                          r="11.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          className="opacity-20"
                        />
                        <circle
                          cx="14"
                          cy="14"
                          r="11.5"
                          fill="none"
                          stroke="var(--accent)"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeDasharray={72.26}
                          strokeDashoffset={72.26 * (1 - holdProgress)}
                        />
                      </svg>
                      <span className="absolute inset-0 grid place-items-center text-accent transition-transform duration-300 group-hover:translate-y-0.5">
                        <ArrowSvg d="M6 2.5v7M3 6.5L6 9.5l3-3" />
                      </span>
                    </span>
                    <span className="flex flex-col text-left leading-tight">
                      <span className="font-medium text-ink">
                        {holdProgress > 0.05 ? "正在推开数字门厅…" : "按住 0.8s 推开门厅"}
                      </span>
                      <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                        Hold or Click · Enter
                      </span>
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default OrbitHero;
