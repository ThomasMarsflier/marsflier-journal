/**
 * Supabase 环境变量读取与校验
 * 当未配置或仍为示例占位值时，返回 null，供前台优雅降级至 mock-data.ts。
 */
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) return null;
  if (
    url.includes("your-project-id") ||
    anonKey.includes("your-supabase-anon-key") ||
    !url.startsWith("http")
  ) {
    return null;
  }

  try {
    const origin = new URL(url).origin;
    return { url: origin, anonKey };
  } catch {
    return null;
  }
}

export function isSupabaseConfigured() {
  return getSupabaseEnv() !== null;
}
