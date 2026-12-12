import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/auth/roles";
import { COLLECTION_MAP, isContentCollection } from "@/lib/collections";
import { createClient } from "@/lib/supabase/server";
import type { ContentCollection, MediaKind } from "@/lib/types";

const WIKI_USER_AGENT = "MarsflierDigitalGarden/1.0 (https://localhost:3000; personal-study)";

type WikiLang = "zh" | "en";

interface WikiSearchHit {
  title: string;
  description: string;
  thumbnail?: string;
  url: string;
  lang: WikiLang;
}

interface WikiSummaryResponse {
  title?: string;
  displaytitle?: string;
  description?: string;
  extract?: string;
  thumbnail?: { source?: string };
  originalimage?: { source?: string };
  content_urls?: { desktop?: { page?: string } };
}

async function fetchJsonWithTimeout<T>(
  url: string,
  lang: WikiLang = "zh",
  timeoutMs = 15000,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": WIKI_USER_AGENT,
        Accept: "application/json",
        "Accept-Language": lang === "zh" ? "zh-CN,zh;q=0.9" : "en-US,en;q=0.9",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`Wikipedia API HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** 从维基百科 URL 中提取语言与词条标题 */
function parseWikiUrl(raw: string): { lang: WikiLang; title: string } | null {
  try {
    const u = new URL(raw.trim());
    const hostMatch = u.hostname.match(/^([a-z-]+)\.(?:m\.)?wikipedia\.org$/i);
    if (!hostMatch) return null;
    const lang: WikiLang = hostMatch[1].toLowerCase().startsWith("en") ? "en" : "zh";
    const wikiIdx = u.pathname.indexOf("/wiki/");
    if (wikiIdx === -1) return null;
    const encodedTitle = u.pathname.slice(wikiIdx + "/wiki/".length).replace(/\/$/, "");
    if (!encodedTitle) return null;
    return { lang, title: decodeURIComponent(encodedTitle).replace(/_/g, " ") };
  } catch {
    return null;
  }
}

/** 从导语中提取生卒年份（如 1918–1988 / 1979年7月10日） */
function extractLifeSpan(text: string): string {
  const m1 = text.match(/(\d{3,4})\s*年?[^0-9]{0,16}[–—\-~～]\s*(\d{3,4})\s*年?/);
  if (m1) return `${m1[1]} – ${m1[2]}`;
  const m2 =
    text.match(/born[^0-9]{0,16}(\d{4})/i) ||
    text.match(/(\d{4})\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日/);
  if (m2) return `${m2[1]} – Present`;
  return "";
}

/** 推断书影音细分类型 */
function inferMediaKind(desc: string, extract: string): MediaKind {
  const hay = `${desc} ${extract.slice(0, 220)}`.toLowerCase();
  if (/film|movie|cinema|directed by|电影|导演|动画片|纪录片|影片/.test(hay)) return "film";
  if (/album|song|symphony|soundtrack|band|专辑|唱片|单曲|交响曲|乐队/.test(hay)) return "music";
  return "book";
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripTagsToText(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, " / ")
      .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, "")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/\[\d+\]|\[注\s*\d+\]|\[來源請求\]|\[来源请求\]|\[编辑\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** 将 Wikipedia `<table class="wikitable">` 转换为标准 GFM Markdown 表格 */
function convertHtmlTableToMarkdown(tableHtml: string): string {
  const rowMatches = tableHtml.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi);
  if (!rowMatches || rowMatches.length < 2) return "";

  const rows: string[][] = [];
  for (const rowHtml of rowMatches) {
    const cellMatches = rowHtml.match(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/gi);
    if (!cellMatches || cellMatches.length === 0) continue;
    const cells = cellMatches.map((cell) => stripTagsToText(cell).replace(/\|/g, "｜"));
    if (cells.some(Boolean)) {
      rows.push(cells);
    }
    if (rows.length >= 28) break; // 防止超长表格撑爆正文
  }

  if (rows.length < 2) return "";

  const colCount = Math.min(6, Math.max(...rows.map((r) => r.length)));
  if (colCount < 2) return "";

  const normalizeRow = (r: string[]) => {
    const out = r.slice(0, colCount);
    while (out.length < colCount) out.push("");
    return `| ${out.join(" | ")} |`;
  };

  const header = normalizeRow(rows[0]);
  const sep = `| ${Array.from({ length: colCount }, () => "---").join(" | ")} |`;
  const body = rows.slice(1).map(normalizeRow);

  return `\n\n${header}\n${sep}\n${body.join("\n")}\n\n`;
}

/**
 * 按标签嵌套深度精准剥离匹配特定 class 的 HTML 块（避免正则遇到嵌套 <div>/<table> 时误删正文或残留半截标签）
 */
function removeBalancedBlocks(html: string, tagName: "div" | "table" | "span", classPattern: RegExp): string {
  const openRe = new RegExp(`<${tagName}\\b([^>]*)>`, "gi");
  const tokenRe = new RegExp(`<\\/?${tagName}\\b[^>]*>`, "gi");

  let result = html;
  let searchFrom = 0;

  while (true) {
    openRe.lastIndex = searchFrom;
    const match = openRe.exec(result);
    if (!match) break;

    const attrs = match[1] ?? "";
    const classMatch = attrs.match(/class="([^"]*)"/i);
    if (!classMatch || !classPattern.test(classMatch[1])) {
      searchFrom = openRe.lastIndex;
      continue;
    }

    const startIdx = match.index;
    let depth = 1;
    let endIdx = result.length;

    tokenRe.lastIndex = openRe.lastIndex;
    while (depth > 0) {
      const tok = tokenRe.exec(result);
      if (!tok) break;
      if (tok[0].startsWith(`</`)) {
        depth -= 1;
      } else if (!tok[0].endsWith("/>")) {
        depth += 1;
      }
      if (depth === 0) {
        endIdx = tokenRe.lastIndex;
      }
    }

    result = result.slice(0, startIdx) + result.slice(endIdx);
    searchFrom = startIdx;
  }

  return result;
}

/**
 * 将 MediaWiki `action=parse` 返回的 HTML 转为完整、保留表格、无空标题、不断句的 Markdown
 */
function convertWikiHtmlToMarkdown(
  rawHtml: string,
  collection: ContentCollection,
  pageTitle: string,
  pageUrl: string,
): string {
  let html = rawHtml
    // 移除样式、脚本、上标脚注
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, "");

  // 按嵌套深度精准移除编辑按钮、信息框、导航框、参考列表、配图框与消歧义提示（绝不误伤正文）
  html = removeBalancedBlocks(html, "span", /\bmw-editsection\b/i);
  html = removeBalancedBlocks(
    html,
    "div",
    /\b(?:navbox|reflist|refbegin|toc|hatnote|shortdescription|mbox|ambox|sistersitebox|thumb|gallery|mw-references-wrap)\b/i,
  );
  html = removeBalancedBlocks(
    html,
    "table",
    /\b(?:infobox|navbox|metadata|ambox|sidebar|toccolours|mbox)\b/i,
  );

  // 将正文 wikitable 转为 GFM 表格（用占位符避免后续剥离标签破坏）
  const tablePlaceholders: string[] = [];
  html = html.replace(/<table[^>]*>[\s\S]*?<\/table>/gi, (tableMatch) => {
    const mdTable = convertHtmlTableToMarkdown(tableMatch);
    if (!mdTable) return "";
    const idx = tablePlaceholders.push(mdTable) - 1;
    return `\n\n__WIKI_TABLE_${idx}__\n\n`;
  });

  // 转换标题、段落、引用与列表（保证所有标题独立成段，不粘连到上一段末尾）
  let md = html
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, (_, inner) => {
      const text = stripTagsToText(inner);
      return text ? `\n\n## ${text}\n\n` : "\n\n";
    })
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, (_, inner) => {
      const text = stripTagsToText(inner);
      return text ? `\n\n### ${text}\n\n` : "\n\n";
    })
    .replace(/<h4[^>]*>([\s\S]*?)<\/h4>/gi, (_, inner) => {
      const text = stripTagsToText(inner);
      return text ? `\n\n#### ${text}\n\n` : "\n\n";
    })
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) => {
      const text = stripTagsToText(inner);
      return text ? `\n\n> ${text}\n\n` : "";
    })
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, inner) => {
      const text = stripTagsToText(inner);
      return text ? `\n- ${text}` : "";
    })
    .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_, inner) => {
      const text = stripTagsToText(inner);
      return text ? `\n\n${text}\n\n` : "";
    })
    .replace(/<[^>]+>/g, "");

  md = decodeHtmlEntities(md);

  // 还原 Markdown 表格
  md = md.replace(/__WIKI_TABLE_(\d+)__/g, (_, i) => tablePlaceholders[Number(i)] ?? "");

  // 裁剪末尾无意义的「参见 / 注释 / 参考文献 / 外部链接」章节
  const stopIdx = md.search(
    /\n##\s*(参见|參見|注释|注釋|参考文献|參考文獻|参考资料|參考資料|外部链接|外部連結|延伸阅读|延伸閱讀|脚注|腳註|See also|References|Notes|External links|Further reading)\b/i,
  );
  if (stopIdx > 120) {
    md = md.slice(0, stopIdx);
  }

  // 按行清理并自动剔除「下面没有任何正文内容的空标题」
  const rawLines = md
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trimEnd());

  const pruned: string[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i].trim();
    if (!line) {
      if (pruned.length > 0 && pruned[pruned.length - 1] !== "") {
        pruned.push("");
      }
      continue;
    }

    const headingMatch = line.match(/^(#{2,4})\s+(.+)$/);
    if (headingMatch) {
      const curLevel = headingMatch[1].length;
      let hasBody = false;
      for (let j = i + 1; j < rawLines.length; j++) {
        const nextLine = rawLines[j].trim();
        if (!nextLine) continue;
        const nextH = nextLine.match(/^(#{2,4})\s+/);
        if (nextH) {
          if (nextH[1].length <= curLevel) break;
          continue;
        }
        hasBody = true;
        break;
      }
      if (!hasBody) continue;
    }

    pruned.push(line);
  }

  // 放宽至 80,000 字上限，完整保留长词条（如特朗普、乔布斯、马斯克等全部章节）
  const maxChars = 80000;
  const kept: string[] = [];
  let charCount = 0;
  for (const line of pruned) {
    if (charCount + line.length > maxChars && !line.startsWith("|")) {
      break;
    }
    kept.push(line);
    charCount += line.length + 1;
  }

  // 剔除末尾可能残余的孤立空标题
  while (kept.length > 0) {
    const last = kept[kept.length - 1].trim();
    if (!last || /^#{2,4}\s+/.test(last)) {
      kept.pop();
    } else {
      break;
    }
  }

  const body = kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();

  const reflectionPrompt: Record<ContentCollection, string> = {
    figures: "## 个人摘记与启发\n\n- （在此写下这位人物最打动你的思想、作品或人生转折…）",
    study: "## 费曼自检与思考\n\n- 用自己的话重述这个概念：\n- 关联站内笔记：[[相关笔记]]",
    politics: "## 独立观察与评论\n\n- 制度与利益结构拆解：\n- 长期趋势推演：",
    tech: "## 工程实践与权衡\n\n- 适用场景与边界条件：\n- 个人项目中的落地思路：",
    media: "## 观后感 / 读后锐评\n\n- 最难忘的一幕或一段话：",
    essay: "## 随笔延展\n\n- ",
    thought: "",
    photo: "",
    prompts: "",
  };

  const parts = [body];
  if (reflectionPrompt[collection]) {
    parts.push(reflectionPrompt[collection]);
  }
  parts.push(`---\n\n> 资料来源：[Wikipedia · ${pageTitle}](${pageUrl})`);

  return parts.filter(Boolean).join("\n\n");
}

/**
 * GET /api/admin/wiki-import?q=费曼&lang=zh
 * 实时搜索维基百科候选词条（中文自动使用 zh-cn 简体变体）
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !isAdminUser(user)) {
      return NextResponse.json({ error: "仅限创作者管理员使用维基导入" }, { status: 403 });
    }
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const lang: WikiLang = searchParams.get("lang") === "en" ? "en" : "zh";
  const variantParam = lang === "zh" ? "&variant=zh-cn" : "";

  if (!q) {
    return NextResponse.json({ results: [] });
  }

  try {
    const parsed = parseWikiUrl(q);
    if (parsed) {
      const summaryUrl = `https://${parsed.lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(parsed.title)}`;
      const summary = await fetchJsonWithTimeout<WikiSummaryResponse>(summaryUrl, parsed.lang);
      const hit: WikiSearchHit = {
        title: summary.title || parsed.title,
        description: summary.description || (summary.extract ?? "").slice(0, 90),
        thumbnail: summary.thumbnail?.source,
        url:
          summary.content_urls?.desktop?.page ||
          `https://${parsed.lang}.wikipedia.org/wiki/${encodeURIComponent(parsed.title)}`,
        lang: parsed.lang,
      };
      return NextResponse.json({ results: [hit] });
    }

    const apiUrl =
      `https://${lang}.wikipedia.org/w/api.php?action=query&generator=prefixsearch` +
      `&gpssearch=${encodeURIComponent(q)}&gpslimit=6` +
      `&prop=pageimages|description|info&inprop=url&pithumbsize=200&format=json&origin=*${variantParam}`;

    interface MediaWikiQueryResp {
      query?: {
        pages?: Record<
          string,
          {
            index?: number;
            title?: string;
            description?: string;
            fullurl?: string;
            thumbnail?: { source?: string };
          }
        >;
      };
    }

    const data = await fetchJsonWithTimeout<MediaWikiQueryResp>(apiUrl, lang);
    const pages = Object.values(data.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99),
    );

    const results: WikiSearchHit[] = pages
      .filter((p) => Boolean(p.title))
      .map((p) => ({
        title: p.title!,
        description: p.description || "",
        thumbnail: p.thumbnail?.source,
        url: p.fullurl || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(p.title!)}`,
        lang,
      }));

    if (results.length === 0) {
      const fallbackUrl =
        `https://${lang}.wikipedia.org/w/api.php?action=query&list=search` +
        `&srsearch=${encodeURIComponent(q)}&srlimit=6&format=json&origin=*${variantParam}`;
      interface FallbackResp {
        query?: { search?: { title: string; snippet: string }[] };
      }
      const fb = await fetchJsonWithTimeout<FallbackResp>(fallbackUrl, lang);
      const fbResults: WikiSearchHit[] = (fb.query?.search ?? []).map((item) => ({
        title: item.title,
        description: item.snippet.replace(/<[^>]+>/g, "").slice(0, 100),
        url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(item.title)}`,
        lang,
      }));
      return NextResponse.json({ results: fbResults });
    }

    return NextResponse.json({ results });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `连接维基百科失败（${err.message}），请确认当前网络可访问 wikipedia.org`
            : "维基百科搜索失败",
      },
      { status: 502 },
    );
  }
}

/**
 * POST /api/admin/wiki-import
 * 自动转简体（zh-cn）、保留 Markdown 表格（影视作品/著作列表不再空白）、剔除空标题、不断句截断。
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !isAdminUser(user)) {
      return NextResponse.json({ error: "仅限创作者管理员使用维基导入" }, { status: 403 });
    }
  }

  let body: {
    input?: string;
    lang?: WikiLang;
    collection?: ContentCollection;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "无效的请求体" }, { status: 400 });
  }

  const rawInput = (body.input ?? "").trim();
  if (!rawInput) {
    return NextResponse.json({ error: "请输入维基百科词条名称或链接" }, { status: 400 });
  }

  const parsedUrl = parseWikiUrl(rawInput);
  const lang: WikiLang = parsedUrl?.lang ?? (body.lang === "en" ? "en" : "zh");
  const targetTitle = parsedUrl?.title ?? rawInput;
  const collection: ContentCollection = isContentCollection(body.collection)
    ? body.collection
    : "figures";
  const variantParam = lang === "zh" ? "&variant=zh-cn" : "";

  try {
    const summaryUrl = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(targetTitle)}`;
    const metaUrl =
      `https://${lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(targetTitle)}` +
      `&prop=categories|pageimages&pithumbsize=1000&cllimit=6&redirects=1&format=json&origin=*${variantParam}`;
    const parseUrl =
      `https://${lang}.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(targetTitle)}` +
      `&prop=text|displaytitle&disableeditsection=1&disabletoc=1&redirects=1&format=json&origin=*${variantParam}`;

    interface MetaQueryResp {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            categories?: { title: string }[];
            thumbnail?: { source?: string };
          }
        >;
      };
    }

    interface ParseResp {
      parse?: {
        title?: string;
        displaytitle?: string;
        text?: { "*"?: string };
      };
    }

    const [summary, metaResp, parseResp] = await Promise.all([
      fetchJsonWithTimeout<WikiSummaryResponse>(summaryUrl, lang),
      fetchJsonWithTimeout<MetaQueryResp>(metaUrl, lang),
      fetchJsonWithTimeout<ParseResp>(parseUrl, lang),
    ]);

    const page = Object.values(metaResp.query?.pages ?? {})[0];
    const parsedDisplayTitle = parseResp.parse?.displaytitle
      ? stripTagsToText(parseResp.parse.displaytitle)
      : "";
    const pageTitle = parsedDisplayTitle || summary.title || page?.title || targetTitle;
    const description = (summary.description ?? "").trim();
    const shortExtract = (summary.extract ?? "").trim();
    const pageUrl =
      summary.content_urls?.desktop?.page ||
      `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(pageTitle)}`;
    const coverUrl =
      page?.thumbnail?.source || summary.thumbnail?.source || summary.originalimage?.source || "";

    const rawHtml = parseResp.parse?.text?.["*"] ?? "";
    const contentMd = rawHtml
      ? convertWikiHtmlToMarkdown(rawHtml, collection, pageTitle, pageUrl)
      : shortExtract;

    // 提取第一句作为精炼摘要（优先从已转简体的正文第一段提取）
    const firstPara =
      contentMd
        .split("\n\n")
        .find((p) => p.trim().length > 20 && !p.startsWith("#") && !p.startsWith("|")) ||
      shortExtract;
    const firstSentence =
      firstPara.split(/(?<=[。！？.!?])\s*/).find((s) => s.trim().length > 10) ||
      firstPara.slice(0, 140);

    const colDef = COLLECTION_MAP[collection];
    const rawCats = (page?.categories ?? [])
      .map((c) => c.title.replace(/^(Category:|Category：|分类:|分類:)/i, "").trim())
      .filter((c) => c.length > 0 && c.length <= 16 && !/维基|維基|wiki|stub|articles|all /i.test(c));
    const tags = Array.from(new Set([colDef.title, ...rawCats.slice(0, 3)]));

    const meta: Record<string, unknown> = { collection };

    if (collection === "figures") {
      meta.figure_name = pageTitle;
      meta.figure_era = extractLifeSpan(firstPara || shortExtract);
      meta.figure_role = description || (lang === "zh" ? "思想者 / 历史人物" : "Historical Figure");
      meta.figure_quote = "";
    } else if (collection === "study") {
      meta.study_subject = description || (lang === "zh" ? "综合学科" : "General Study");
      meta.study_source = `Wikipedia · ${pageTitle}`;
      meta.study_status = "In Progress";
    } else if (collection === "politics") {
      meta.stance = firstSentence.slice(0, 120);
      meta.region = description || "Global · Discourse";
      meta.context_event = `Wikipedia · ${pageTitle}`;
    } else if (collection === "tech") {
      meta.tech_stack = [pageTitle, ...(description ? [description.slice(0, 32)] : [])].join(", ");
      meta.repo_url = pageUrl;
      meta.tech_level = "Deep Dive · Reference";
    } else if (collection === "media") {
      meta.media_type = inferMediaKind(description, firstPara || shortExtract);
      meta.author = description || "";
      meta.rating = 4.5;
    }

    return NextResponse.json({
      draft: {
        collection,
        cardType: colDef.dbCardType,
        aspectRatio: colDef.defaultAspect,
        title: pageTitle,
        excerpt: firstSentence.slice(0, 160),
        coverUrl,
        contentMd,
        tags,
        meta,
        sourceUrl: pageUrl,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `导入词条失败：${err.message}（请确认词条名称准确且当前网络可访问 wikipedia.org）`
            : "维基百科词条导入失败",
      },
      { status: 502 },
    );
  }
}
