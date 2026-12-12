import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnv } from "./env";

/**
 * 浏览器端 Supabase 客户端（用于客户端组件、登录页、后台表单等）。
 * 若环境变量未配置则返回 null，由调用方优雅处理。
 */
export function createClient() {
  const env = getSupabaseEnv();
  if (!env) return null;
  return createBrowserClient(env.url, env.anonKey);
}
