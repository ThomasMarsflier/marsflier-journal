import type { User } from "@supabase/supabase-js";

export type AccountRole = "admin" | "reader";

/**
 * 解析环境变量中配置的创作者管理员邮箱列表（支持逗号分隔）。
 */
export function getConfiguredAdminEmails(): string[] {
  const raw =
    process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim() ||
    process.env.ADMIN_EMAIL?.trim() ||
    "";
  if (!raw) return [];
  return raw
    .split(/[,;\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * 判断当前登录用户是否为站长 / 创作者管理员：
 * 1. 若在 Supabase app_metadata 中显式标记了 role === "admin"，放行；
 * 2. 若配置了 NEXT_PUBLIC_ADMIN_EMAIL / ADMIN_EMAIL，严格校验邮箱是否在白名单中；
 * 3. 未显式授权的账号一律按普通读者处理。
 */
export function isAdminUser(user: User | null | undefined): boolean {
  if (!user) return false;

  if (user.app_metadata?.role === "admin") {
    return true;
  }

  const adminEmails = getConfiguredAdminEmails();
  const email = (user.email ?? "").trim().toLowerCase();

  return Boolean(email && adminEmails.includes(email));
}

export function resolveAccountRole(user: User | null | undefined): AccountRole | null {
  if (!user) return null;
  return isAdminUser(user) ? "admin" : "reader";
}

export function getUserDisplayName(user: User | null | undefined): string {
  if (!user) return "";
  const metaName =
    typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name.trim()
      : "";
  if (metaName) return metaName;
  const email = user.email ?? "";
  return email.includes("@") ? email.split("@")[0] : "Reader";
}
