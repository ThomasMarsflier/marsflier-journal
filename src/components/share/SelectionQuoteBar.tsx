"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { EASE } from "@/lib/motion";

interface SelectionQuoteBarProps {
  onCreatePoster: (selectedText: string) => void;
  children: ReactNode;
}

/**
 * 划词金句浮动胶囊：
 * 鼠标在正文容器内划选任意文字时，在选区正上方浮现「生成金句海报」胶囊按钮。
 */
export function SelectionQuoteBar({ onCreatePoster, children }: SelectionQuoteBarProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<{ text: string; x: number; y: number } | null>(null);

  useEffect(() => {
    const updateSelection = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setSelection(null);
        return;
      }

      const text = sel.toString().trim();
      if (text.length < 4) {
        setSelection(null);
        return;
      }

      const container = containerRef.current;
      const anchor = sel.anchorNode;
      const focus = sel.focusNode;
      if (!container || !anchor || !focus || !container.contains(anchor) || !container.contains(focus)) {
        setSelection(null);
        return;
      }

      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setSelection(null);
        return;
      }

      setSelection({
        text,
        x: Math.max(88, Math.min(window.innerWidth - 88, rect.left + rect.width / 2)),
        y: Math.max(56, rect.top - 12),
      });
    };

    const clearOnScroll = () => setSelection(null);

    document.addEventListener("mouseup", updateSelection);
    document.addEventListener("keyup", updateSelection);
    window.addEventListener("scroll", clearOnScroll, true);

    return () => {
      document.removeEventListener("mouseup", updateSelection);
      document.removeEventListener("keyup", updateSelection);
      window.removeEventListener("scroll", clearOnScroll, true);
    };
  }, []);

  return (
    <div ref={containerRef}>
      {children}

      <AnimatePresence>
        {selection && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 6, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            transition={{ duration: 0.2, ease: EASE }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const picked = selection.text;
              window.getSelection()?.removeAllRanges();
              setSelection(null);
              onCreatePoster(picked);
            }}
            style={{
              left: selection.x,
              top: selection.y,
              transform: "translate(-50%, -100%)",
            }}
            className="fixed z-50 inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-ink px-3.5 py-1.5 text-[12px] font-medium text-canvas shadow-xl transition-colors hover:bg-accent hover:text-[#FBF3EA]"
          >
            <Sparkles className="size-3.5" strokeWidth={1.7} />
            <span>生成金句海报</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
