import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClippingPublicClient, resolveClippings } from "@/lib/clippings/resolve";
import {
  MAX_CLIPPINGS, MAX_CLIPPING_NOTE, normalizeClippingRef, normalizeClippingRefs,
  type ClippingRef,
} from "@/lib/clippings/model";

function response(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

async function handle(method: "GET" | "PUT" | "POST", request?: Request) {
  const db = await createClient();
  const publicDb = createClippingPublicClient();
  if (!db || !publicDb) return response({ error: "剪报服务尚未配置" }, 503);
  const { data: { user } } = await db.auth.getUser();
  if (!user) return response({ error: "请先登录再使用剪报" }, 401);

  let records: unknown;
  try {
    if (!request) {
      const { data, error } = await db.from("clipping_drafts").select("items").eq("user_id", user.id).maybeSingle();
      if (error) return response({ error: "剪报暂不可用，请稍后再试" }, 503);
      records = data?.items ?? [];
    } else {
      // Only accept JSON, not cross-origin form submission.
      if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? "")) {
        return response({ error: "请提交 JSON" }, 400);
      }
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return response({ error: "请求格式错误" }, 400);
      }
      const ref = method === "POST" ? normalizeClippingRef(body) : null;
      const list: ClippingRef[] | null = method === "POST"
        ? ref ? [ref] : null
        : normalizeClippingRefs((body as { items?: unknown } | null)?.items);
      if (!list) {
        return response({ error: `最多收录 ${MAX_CLIPPINGS} 则不同来源，每条按语最多 ${MAX_CLIPPING_NOTE} 字` }, 400);
      }
      const live = await resolveClippings(publicDb, list);
      if (live.length !== list.length) return response({ error: "原文已下架或不对所有人公开" }, 404);

      if (method === "POST") {
        const { data, error } = await db.rpc("append_clipping", { item: list[0] });
        if (error?.code === "23514") return response({ error: `剪报已满（最多 ${MAX_CLIPPINGS} 则）` }, 400);
        if (error) return response({ error: "剪报暂不可用，请稍后再试" }, 503);
        records = data;
      } else {
        const { error } = await db.from("clipping_drafts").upsert({ user_id: user.id, items: list }, { onConflict: "user_id" });
        if (error) return response({ error: "剪报暂不可用，请稍后再试" }, 503);
        return response({ items: live });
      }
    }
    return response({ items: await resolveClippings(publicDb, records) });
  } catch {
    return response({ error: "剪报暂不可用，请稍后再试" }, 503);
  }
}

export const GET = () => handle("GET");
export const PUT = (request: Request) => handle("PUT", request);
export const POST = (request: Request) => handle("POST", request);
