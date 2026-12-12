import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

type RepurposeMode = "threads" | "script" | "xiaohongshu";

const SYSTEM_TONE = `你是独立创作者 Marsflier 的文字编辑。
请始终保持原作者克制、清醒、有文学质感的个人语调：
- 像朋友在安静书房里的娓娓道来，有留白与节制；
- 严禁营销号口吻、严禁廉价情绪煽动、严禁感叹号堆砌与「家人们」「绝绝子」「建议收藏」等套话；
- 忠实于原文思想，不编造原文没有的经历或数据。`;

const MODE_PROMPTS: Record<RepurposeMode, string> = {
  threads: `请将文章改写为适合 Threads / X 发布的「短帖串」：
1. 拆解为 4–6 条逻辑递进的独立短帖，每条严格控制在 120 字以内；
2. 第 1 条给出克制但有穿透力的钩子观点；
3. 中间 2–4 条逐层展开核心洞察或细节；
4. 最后一条自然收束并引回完整原文；
5. 每条短帖之间用单独一行的 "---" 分隔，并在每条开头标注如 [1/5]、[2/5]。`,

  script: `请将文章改写为适合抖音 / 视频号发布的「1 分钟短视频口播 / 旁白稿」：
1. 适合搭配城市空镜、书桌光影或慢速胶片画面；
2. 全篇口播总字数控制在 220–280 字（约 55–60 秒温和语速）；
3. 分成 4–5 个段落，每段严格按以下两行结构输出：
【画面建议】一句话描述镜头氛围与留白构图
【旁白】克制、有呼吸感的口播文案（可用“……”提示停顿）
4. 段落之间用单独一行的 "---" 分隔。`,

  xiaohongshu: `请将文章提炼为适合小红书 / 朋友圈的「图文笔记摘要」：
1. 第一段输出 1 个克制而有共鸣的标题（不标题党，不用夸张感叹号）；
2. 空一行后输出 3 段极简核心观点（每段 60–90 字，段落之间用 "---" 分隔，适合直接做成图文卡片）；
3. 最后附 3–5 个克制、精准的中文标签（如 #慢阅读 #长期主义）。`,
};

export async function POST(request: Request) {
  // 1. 校验管理员登录态
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "未配置 Supabase 鉴权环境。" }, { status: 401 });
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: "仅限创作者管理员调用 AI 改写台。" }, { status: 403 });
  }

  // 2. 解析请求体
  let body: { title?: string; content?: string; mode?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体格式错误。" }, { status: 400 });
  }

  const mode = body.mode as RepurposeMode;
  if (mode !== "threads" && mode !== "script" && mode !== "xiaohongshu") {
    return NextResponse.json({ error: "不支持的目标平台模式。" }, { status: 400 });
  }

  const title = body.title?.trim() || "无题";
  const content = body.content?.trim() || "";
  if (content.length < 20) {
    return NextResponse.json(
      { error: "正文内容过短（至少 20 字），请先写下核心内容后再改写。" },
      { status: 400 },
    );
  }

  // 3. 读取 AI 配置
  const apiKey = process.env.AI_API_KEY?.trim();
  const baseUrl = (process.env.AI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(
    /\/$/,
    "",
  );
  const model = process.env.AI_MODEL?.trim() || "gpt-4o-mini";

  if (!apiKey || apiKey === "your-ai-api-key") {
    return NextResponse.json(
      { error: "尚未配置 AI_API_KEY，请在 .env.local 中填写后重启服务。" },
      { status: 503 },
    );
  }

  // 4. 调用 OpenAI 兼容流式接口
  let upstream: Response;
  try {
    upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        stream: true,
        temperature: 0.7,
        messages: [
          { role: "system", content: `${SYSTEM_TONE}\n\n${MODE_PROMPTS[mode]}` },
          {
            role: "user",
            content: `文章标题：${title}\n\n正文 Markdown：\n${content.slice(0, 12000)}`,
          },
        ],
      }),
    });
  } catch {
    return NextResponse.json({ error: "连接 AI 服务失败，请检查 AI_BASE_URL 与网络。" }, { status: 502 });
  }

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => "");
    return NextResponse.json(
      { error: `AI 接口返回错误 (${upstream.status})：${errText.slice(0, 160)}` },
      { status: 502 },
    );
  }

  // 5. 将上游 SSE 转为纯文本流返回给前端
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body.getReader();

  const stream = new ReadableStream({
    async start(controller) {
      let buffer = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("data:")) continue;
            const payload = line.slice(5).trim();
            if (payload === "[DONE]") {
              controller.close();
              return;
            }
            try {
              const parsed = JSON.parse(payload);
              const delta = parsed?.choices?.[0]?.delta?.content;
              if (typeof delta === "string" && delta.length > 0) {
                controller.enqueue(encoder.encode(delta));
              }
            } catch {
              /* ignore malformed chunk */
            }
          }
        }
      } catch (err) {
        controller.error(err);
      } finally {
        reader.releaseLock();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
