/**
 * 三色对撞氛围光氛层
 * - Light（月雾墨蓝×柿红橙 / 暖棉纸）：左上墨蓝/暖光 × 右下炽橙/金箔光斑，让亮色背景同样拥有强烈蓝橙色彩张力
 * - Dark（多色碰撞）：左上主色 --accent × 右下撞色 --accent-2 × 顶部第三极 --accent-3
 */

const NOISE_SVG = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 240 240'><filter id='n' x='0' y='0'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`;

const NOISE_URL = `url("data:image/svg+xml;utf8,${encodeURIComponent(NOISE_SVG)}")`;

export function AmbientBackdrop() {
  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {/* 左上主色光场（亮色月雾下为炽烈柿红橙，暗夜下为主强调色） */}
        <div className="absolute -left-[12vw] -top-[16vh] h-[68vh] w-[62vw] rounded-full bg-[var(--accent)] opacity-[0.20] blur-[125px] transition-colors duration-700 dark:opacity-[0.19]" />

        {/* 右下强撞色光场（亮色月雾下为深邃墨夜蓝，暗夜下为强撞色） */}
        <div className="absolute -bottom-[18vh] -right-[10vw] h-[74vh] w-[62vw] rounded-full bg-[var(--accent-2)] opacity-[0.22] blur-[135px] transition-colors duration-700 dark:opacity-[0.18]" />

        {/* 右上 / 顶部第三色折光（金箔微光 / 冰钴蓝 / 古铜青） */}
        <div className="absolute right-[10vw] top-[-14vh] h-[48vh] w-[48vw] rounded-full bg-[var(--accent-3)] opacity-[0.16] blur-[135px] transition-colors duration-700 dark:opacity-[0.12]" />

        {/* 暗夜柔暗角，收束中心阅读对比度 */}
        <div className="absolute inset-0 hidden bg-[radial-gradient(ellipse_at_50%_30%,transparent_42%,rgba(3,3,6,0.72)_100%)] dark:block" />
      </div>

      {/* 顶层纸张/胶片细噪点 */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-50 opacity-[0.028] dark:opacity-[0.032] dark:mix-blend-screen"
        style={{ backgroundImage: NOISE_URL, backgroundSize: "240px 240px" }}
      />
    </>
  );
}
