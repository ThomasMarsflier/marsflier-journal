/**
 * 三色对撞氛围光氛层
 * - 桌面端（md+）：三极柔光球 + 顶层微噪点纸感
 * - 移动端（< md）：单层纯 CSS radial-gradient 零高斯模糊合成，避免固定层 blur-[135px] 拖慢手机滑动帧率
 */

const NOISE_SVG = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 240 240'><filter id='n' x='0' y='0'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`;

const NOISE_URL = `url("data:image/svg+xml;utf8,${encodeURIComponent(NOISE_SVG)}")`;

export function AmbientBackdrop() {
  return (
    <>
      {/* 移动端极速单层纯渐变光氛（零 blur 重绘，60/120Hz 顺滑滚动） */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0 md:hidden"
        style={{
          background:
            "radial-gradient(75% 45% at 0% 0%, color-mix(in srgb, var(--accent) 16%, transparent) 0%, transparent 70%), radial-gradient(75% 48% at 100% 100%, color-mix(in srgb, var(--accent-2) 17%, transparent) 0%, transparent 72%), radial-gradient(60% 38% at 88% 4%, color-mix(in srgb, var(--accent-3) 12%, transparent) 0%, transparent 70%)",
        }}
      />

      {/* 桌面端三色对撞光场 */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden md:block">
        <div className="absolute -left-[12vw] -top-[16vh] h-[68vh] w-[62vw] rounded-full bg-[var(--accent)] opacity-[0.20] blur-[125px] transition-colors duration-700 dark:opacity-[0.19]" />
        <div className="absolute -bottom-[18vh] -right-[10vw] h-[74vh] w-[62vw] rounded-full bg-[var(--accent-2)] opacity-[0.22] blur-[135px] transition-colors duration-700 dark:opacity-[0.18]" />
        <div className="absolute right-[10vw] top-[-14vh] h-[48vh] w-[48vw] rounded-full bg-[var(--accent-3)] opacity-[0.16] blur-[135px] transition-colors duration-700 dark:opacity-[0.12]" />
        <div className="absolute inset-0 hidden bg-[radial-gradient(ellipse_at_50%_30%,transparent_42%,rgba(3,3,6,0.72)_100%)] dark:block" />
      </div>

      {/* 顶层纸张/胶片细噪点（仅桌面端启用，移动端免除全屏混合模式重绘） */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-50 hidden opacity-[0.028] md:block dark:opacity-[0.032] dark:mix-blend-screen"
        style={{ backgroundImage: NOISE_URL, backgroundSize: "240px 240px" }}
      />
    </>
  );
}
