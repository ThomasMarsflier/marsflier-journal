import { cn } from "@/lib/utils";

/**
 * Marsflier · 墨记 定制藏书印徽章
 * 融合「藏书票双框 + 精密星轨刻度 + 几何钢笔尖 / M 字构图」，
 * 呼应「公式推演 × 文学阅读」的克制哲思气质。
 */
export function BrandEmblem({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("size-11 text-accent", className)}
    >
      {/* 外层藏书票切角双线框 */}
      <path
        d="M11 4H53L60 11V53L53 60H11L4 53V11L11 4Z"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <path
        d="M13.5 7.5H50.5L56.5 13.5V50.5L50.5 56.5H13.5L7.5 50.5V13.5L13.5 7.5Z"
        stroke="currentColor"
        strokeWidth="0.7"
        strokeOpacity="0.45"
      />

      {/* 四角精密角标星点 */}
      <circle cx="11.5" cy="11.5" r="1.1" fill="currentColor" fillOpacity="0.65" />
      <circle cx="52.5" cy="11.5" r="1.1" fill="currentColor" fillOpacity="0.65" />
      <circle cx="11.5" cy="52.5" r="1.1" fill="currentColor" fillOpacity="0.65" />
      <circle cx="52.5" cy="52.5" r="1.1" fill="currentColor" fillOpacity="0.65" />

      {/* 精密天体星轨与刻度环 */}
      <circle cx="32" cy="32" r="20.5" stroke="currentColor" strokeWidth="0.8" strokeOpacity="0.4" />
      <circle
        cx="32"
        cy="32"
        r="16.5"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeDasharray="2 2.6"
        strokeOpacity="0.55"
      />

      {/* 倾斜火星轨道椭圆（Marsflier） */}
      <ellipse
        cx="32"
        cy="32"
        rx="21.5"
        ry="8.5"
        transform="rotate(-32 32 32)"
        stroke="currentColor"
        strokeWidth="0.85"
        strokeOpacity="0.6"
      />
      {/* 轨道行星小点 */}
      <circle cx="48.5" cy="21.6" r="1.8" fill="currentColor" />

      {/* 四向罗盘刻度线 */}
      <path
        d="M32 9V13.5M32 50.5V55M9 32H13.5M50.5 32H55"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />

      {/* 中心几何钢笔尖 + 展翼 M 构图 */}
      <path
        d="M21.5 41.5V23.5L32 34.5L42.5 23.5V41.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* 顶部菱形星芒 */}
      <path
        d="M32 16.5L34 21L32 25.5L30 21L32 16.5Z"
        fill="currentColor"
        fillOpacity="0.9"
      />
      {/* 底部墨滴锚点 */}
      <circle cx="32" cy="43.5" r="1.5" fill="currentColor" />
    </svg>
  );
}
