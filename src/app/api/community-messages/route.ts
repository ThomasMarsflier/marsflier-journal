import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const response = (value: unknown, status = 200) =>
  NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
const uuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
const unavailable = () => response({ error: "私信暂不可用。" }, 503);
const invalid = () => response({ error: "请求格式不正确。" }, 400);

export async function GET(request: Request) {
  const db = await createClient();
  if (!db) return unavailable();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return response({ error: "请先登录。" }, 401);
  const thread = new URL(request.url).searchParams.get("thread");
  if (thread !== null && !uuid(thread)) return invalid();
  if (thread) {
    const { data: visible, error } = await db.from("dm_threads").select("id").eq("id", thread).maybeSingle();
    if (error) return unavailable();
    if (!visible) return response({ error: "无法打开这段会话。" }, 404);
    const { data, error: messageError } = await db.from("dm_messages")
      .select("id,body,sender_id,created_at")
      .eq("thread_id", thread).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(100);
    if (messageError) return unavailable();
    return response({ messages: (data ?? []).reverse().map(m => ({
      id: m.id, body: m.body, mine: m.sender_id === user.id, created_at: m.created_at,
    })) });
  }
  const [preferences, conversations] = await Promise.all([
    db.from("dm_settings").select("accepts_requests").eq("user_id", user.id).maybeSingle(),
    db.from("dm_threads").select("id,sender_id,recipient_id,state,updated_at")
      .order("updated_at", { ascending: false }).limit(100),
  ]);
  if (preferences.error || conversations.error) return unavailable();
  const threads = conversations.data ?? [];
  const ids = [...new Set(threads.map(t => t.sender_id === user.id ? t.recipient_id : t.sender_id))];
  const people = ids.length
    ? await db.from("guest_profiles").select("user_id,display_name,handle").in("user_id", ids)
    : { data: [], error: null };
  if (people.error) return unavailable();
  const directory = new Map((people.data ?? []).map(p => [p.user_id, p]));
  return response({
    enabled: preferences.data?.accepts_requests === true,
    threads: threads.map(t => {
      const outgoing = t.sender_id === user.id;
      const profile = directory.get(outgoing ? t.recipient_id : t.sender_id);
      return {
        id: t.id, outgoing, handle: profile?.handle || "", name: profile?.display_name || "读者",
        state: t.state, updated_at: t.updated_at,
      };
    }),
  });
}

export async function POST(request: Request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? "")) return invalid();
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 16000) return invalid();
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return invalid();
    body = data as Record<string, unknown>;
  } catch { return invalid(); }
  const exact = (...names: string[]) => Object.keys(body).length === names.length + 1 &&
    names.every(name => Object.hasOwn(body, name));
  const db = await createClient();
  if (!db) return unavailable();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return response({ error: "请先登录。" }, 401);

  let result;
  if (body.action === "preferences" && exact("enabled") && typeof body.enabled === "boolean") {
    result = await db.rpc("dm_set_preferences", { enabled: body.enabled });
  } else if (body.action === "invite" && exact("handle") && typeof body.handle === "string") {
    const handle = body.handle.trim().replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9_]{2,32}$/.test(handle)) return invalid();
    result = await db.rpc("dm_request", { public_handle: handle });
  } else if (body.action === "decide" && exact("thread", "decision") && uuid(body.thread) &&
    typeof body.decision === "string" && ["accept", "decline", "close", "block"].includes(body.decision)) {
    result = await db.rpc("dm_decide", { thread: body.thread, decision: body.decision });
  } else if (body.action === "send" && exact("thread", "text") && uuid(body.thread) && typeof body.text === "string") {
    const message = body.text.trim();
    if (!message || message.includes("\u0000") || Array.from(message).length > 2000) return invalid();
    result = await db.rpc("dm_send", { thread: body.thread, message });
  } else return invalid();
  if (!result.error) return response({ ok: true });
  if (result.error.message === "DM_UNAVAILABLE") return response({ error: "暂时不能发出邀请。请核对双方公开账号，或确认是否已有会话。" }, 409);
  if (result.error.message === "DM_REQUEST_LIMIT" || result.error.message === "DM_SEND_LIMIT") {
    return response({ error: "操作太频繁，请稍后再试。" }, 429);
  }
  if (result.error.code === "42501") return response({ error: "该会话当前不允许此操作。" }, 403);
  if (result.error.code === "22023") return response({ error: "会话状态已改变，请刷新后重试。" }, 409);
  return unavailable();
}
