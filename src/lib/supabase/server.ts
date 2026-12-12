import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "./env";

/**
 * 服务端组件 / Route Handler / Server Action 使用的带会话 Supabase 客户端。
 * 会自动读写 Next.js cookies 以维持管理员鉴权状态。
 */
export async function createClient() {
  const env = getSupabaseEnv();
  if (!env) return null;

  const cookieStore = await cookies();

  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // 在只读的 Server Component 渲染阶段忽略写 cookie（由 middleware 刷新会话）
        }
      },
    },
  });
}

/**
 * 公开只读 Supabase 客户端（不读取 cookies）。
 * 适用于 generateStaticParams 或无需用户会话的公开表查询。
 */
export function createPublicClient() {
  const env = getSupabaseEnv();
  if (!env) return null;

  return createSupabaseJsClient(env.url, env.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
