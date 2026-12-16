/**
 * 极简哑光纸感底纹层（去除大面积彩色光球，回归纯净书刊呼吸感）
 */

const NOISE_SVG = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 240 240'><filter id='n' x='0' y='0'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`;

const NOISE_URL = `url("data:image/svg+xml;utf8,${encodeURIComponent(NOISE_SVG)}")`;

export function AmbientBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-50 hidden opacity-[0.022] md:block dark:opacity-[0.028] dark:mix-blend-screen"
      style={{ backgroundImage: NOISE_URL, backgroundSize: "240px 240px" }}
    />
  );
}
