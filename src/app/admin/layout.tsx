import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { AdminTopbar } from "@/components/admin/AdminTopbar";
import { isAdminUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "创作者后台 · Marsflier",
  robots: { index: false, follow: false },
};

async function AdminAuthShell({ children }: { children: ReactNode }) {
  await connection();
  const supabase = await createClient();
  if (!supabase) redirect("/login");

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");
  if (!isAdminUser(user)) redirect("/");

  return (
    <div className="min-h-dvh pb-24">
      <AdminTopbar userEmail={user.email} />
      <div className="mx-auto max-w-[1360px] px-5 pt-8 sm:px-8">{children}</div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-dvh place-items-center font-mono text-xs uppercase tracking-[0.25em] text-muted">
          Verifying Studio Session…
        </div>
      }
    >
      <AdminAuthShell>{children}</AdminAuthShell>
    </Suspense>
  );
}
