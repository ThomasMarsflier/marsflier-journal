"use client";

import { useEffect } from "react";

interface HeroIntroCurtainProps {
  name: string;
  onFinish?: () => void;
}

/**
 * 取消全屏遮挡首屏的开场幕布（旧版幕布在 JS 水合前覆盖整页导致 8 秒白屏/黑屏及水合不一致），
 * 挂载后直接通知头版完成入场，让访客首帧即可看见完整的 MARSFLIER 报头与头条文章。
 */
export function HeroIntroCurtain({ onFinish }: HeroIntroCurtainProps) {
  useEffect(() => {
    onFinish?.();
  }, [onFinish]);

  return null;
}
