import { NextResponse, type NextRequest } from "next/server";
import { getHomeData } from "@/lib/supabase/queries";
import type { Entry } from "@/lib/types";

interface SourceRef {
  slug: string;
  title: string;
  type: Entry["type"];
  excerpt: string;
}

function rankRelevantEntries(question: string, entries: Entry[], limit = 6): Entry[] {
  const q = question.trim().toLowerCase();
  const tokens = Array.from(
    new Set(
      q
        .split(/[\s,，。？！、?!:：；;""''（）()《》]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 1),
    ),
  );

  // 对中文短语也拆分双字词片段以提升召回率
  const bigrams: string[] = [];
  for (const tok of tokens) {
    if (/[\u4e00-\u9fa5]{3,}/.test(tok)) {
      for (let i = 0; i < tok.length - 1; i++) {
        bigrams.push(tok.slice(i, i + 2));
      }
    }
  }
  const allTerms = Array.from(new Set([...tokens, ...bigrams]));

  return entries
    .map((entry) => {
      const hayTitle = entry.title.toLowerCase();
      const hayTags = entry.tags.join(" ").toLowerCase();
      const hayBody = `${entry.excerpt} ${entry.content}`.toLowerCase();
      let score = 0;
      for (const term of allTerms) {
        if (hayTitle.includes(term)) score += 6;
        if (hayTags.includes(term)) score += 5;
        if (hayBody.includes(term)) score += 2;
      }
      return { entry, score };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return new Date(b.entry.created_at).getTime() - new Date(a.entry.created_at).getTime();
    })
    .slice(0, limit)
    .map((x) => x.entry);
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { question?: string };
    const question = (body.question ?? "").trim();
    if (!question) {
      return NextResponse.json({ error: "请输入你想问的问题" }, { status: 400 });
    }

    const { entries, profile } = await getHomeData();
    const matched = rankRelevantEntries(question, entries, 5);
    const sources: SourceRef[] = matched.map((e) => ({
      slug: e.slug,
      title: e.title,
      type: e.type,
      excerpt: (e.excerpt || e.content || "").replace(/[#*`>]/g, "").trim().slice(0, 110),
    }));

    const apiKey = process.env.AI_API_KEY?.trim();
    const baseUrl = (process.env.AI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(
      /\/+$/,
      "",
    );
    const model = process.env.AI_MODEL?.trim() || "gpt-4o-mini";

    // 若未配置 AI_API_KEY，优雅降级为本地原文精准检索摘要（零报错、立即可用）
    if (!apiKey) {
      if (matched.length === 0) {
        return NextResponse.json({
          answer:
            "你的数字花园里目前还没有已发布的内容可供检索。先写下几篇随笔或闪念，再回来问问过去的自己吧。",
          sources: [],
          mode: "local",
        });
      }

      const lines = matched.map((e, i) => {
        const snippet = (e.excerpt || e.content || "")
          .replace(/[#*`>]/g, "")
          .trim()
          .slice(0, 120);
        return `${i + 1}. 《${e.title}》：${snippet}${snippet.length >= 120 ? "…" : ""}`;
      });

      return NextResponse.json({
        answer: `我从你的数字花园里找到了 ${matched.length} 篇最相关的旧作摘录：\n\n${lines.join("\n\n")}\n\n（提示：在 .env.local 填入 AI_API_KEY 后，这里会自动升级为大模型深度归纳对话。）`,
        sources,
        mode: "local",
      });
    }

    const contextText = matched
      .map(
        (e, i) =>
          `[资料 ${i + 1}] 标题：《${e.title}》 | 日期：${e.created_at.slice(0, 10)} | 标签：${e.tags.join("、")}\n摘要：${e.excerpt}\n正文节选：${e.content.slice(0, 1200)}`,
      )
      .join("\n\n---\n\n");

    const aiRes = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.45,
        messages: [
          {
            role: "system",
            content: `你是 ${profile.name} 的私人数字花园思考助手。请严格只基于下面提供的 ${profile.name} 自己写过的文章与闪念回答问题，语调克制、清醒、有文学质感，不要编造未写过的观点，并在回答中用《标题》自然引用出处。`,
          },
          {
            role: "user",
            content: `以下是站内最相关的个人作品：\n\n${contextText}\n\n我的问题是：${question}`,
          },
        ],
      }),
    });

    if (!aiRes.ok) {
      return NextResponse.json({
        answer: `连接 AI 接口失败（HTTP ${aiRes.status}），以下为你列出最相关的站内原文卡片供直接查阅：`,
        sources,
        mode: "local",
      });
    }

    const aiJson = (await aiRes.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const answer =
      aiJson.choices?.[0]?.message?.content?.trim() ||
      "已为你检索到以下相关的个人作品，点击下方卡片可直接阅读原文。";

    return NextResponse.json({ answer, sources, mode: "ai" });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "检索失败";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
