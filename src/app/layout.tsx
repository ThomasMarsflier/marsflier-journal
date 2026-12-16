import type { Metadata, Viewport } from "next";
import {
  Great_Vibes,
  Inter,
  JetBrains_Mono,
  Ma_Shan_Zheng,
  Noto_Sans_SC,
  Noto_Serif_SC,
  Space_Grotesk,
} from "next/font/google";
import { SeasonalAtmosphere } from "@/components/common/SeasonalAtmosphere";
import { Suspense } from "react";
import { AmbientBackdrop } from "@/components/common/AmbientBackdrop";
import { SiteVisitTracker } from "@/components/common/SiteVisitTracker";
import { GlobalMusicProvider } from "@/components/providers/GlobalMusicProvider";
import { ReaderAuthProvider } from "@/components/providers/ReaderAuthProvider";
import { SensoryProvider } from "@/components/providers/SensoryProvider";
import { SmoothScroll } from "@/components/providers/SmoothScroll";
import { ThemeProvider, themeInitScript } from "@/components/providers/ThemeProvider";
import "./globals.css";

const serif = Noto_Serif_SC({
  variable: "--font-serif",
  weight: ["400", "500", "600", "700", "900"],
  subsets: ["latin"],
  display: "swap",
  preload: false, // CJK 字体按 unicode-range 分片按需加载
});

const sans = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const mono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
});

const script = Great_Vibes({
  variable: "--font-script",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

const xingkai = Ma_Shan_Zheng({
  variable: "--font-xingkai",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const displayEn = Space_Grotesk({
  variable: "--font-display-en",
  weight: ["600", "700"],
  subsets: ["latin"],
  display: "swap",
});

const displayZh = Noto_Sans_SC({
  variable: "--font-display-zh",
  weight: ["600", "700", "900"],
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Marsflier",
  description: "把生活过成一篇不必迎合算法的随笔。",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#D4D7D0" },
    { media: "(prefers-color-scheme: dark)", color: "#07070A" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="zh-CN"
      suppressHydrationWarning
      className={`${serif.variable} ${sans.variable} ${mono.variable} ${script.variable} ${xingkai.variable} ${displayEn.variable} ${displayZh.variable}`}
    >
      <head>
        <meta name="darkreader-lock" />
        <link rel="alternate" type="application/rss+xml" title="Marsflier RSS Feed" href="/feed.xml" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-dvh bg-canvas font-sans text-ink antialiased">
        <ThemeProvider>
          <SensoryProvider>
            <ReaderAuthProvider>
              <GlobalMusicProvider>
                <SmoothScroll>
                  <AmbientBackdrop />
                  <SeasonalAtmosphere />
                  <Suspense fallback={null}>
                    <SiteVisitTracker />
                  </Suspense>
                  <div className="relative z-10">{children}</div>
                </SmoothScroll>
              </GlobalMusicProvider>
            </ReaderAuthProvider>
          </SensoryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
