import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm, LoginThemeButton } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "创作者登录 · Marsflier",
  description: "登录 Marsflier 创作后台",
};

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-col px-6 py-6 sm:px-10">
      {/* 极简顶栏 */}
      <header className="mx-auto flex w-full max-w-[1100px] items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-subtle bg-glass px-4 py-2 text-[13px] text-muted backdrop-blur-xl transition-colors hover:border-accent/40 hover:text-ink"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.6} />
          <span>返回画廊</span>
        </Link>

        <LoginThemeButton />
      </header>

      {/* 居中登录卡 */}
      <main className="flex flex-1 items-center justify-center py-12">
        <Suspense
          fallback={
            <div className="font-mono text-xs uppercase tracking-[0.25em] text-muted">
              Loading…
            </div>
          }
        >
          <LoginForm />
        </Suspense>
      </main>

      <footer className="text-center font-mono text-[11px] tracking-[0.2em] text-muted">
        INK JOURNAL · PRIVATE STUDIO
      </footer>
    </div>
  );
}
