import type { AspectRatio, ContentCollection, DbCardType, DbEntry, Entry } from "@/lib/types";

export interface CollectionDefinition {
  key: ContentCollection;
  /** 高级感英文大标题 */
  title: string;
  /** 简短英文副标 */
  eyebrow: string;
  /** 中文释义（用于提示与辅助说明） */
  zhHint: string;
  /** 后台工作台简介 */
  studioDesc: string;
  /** 落库时映射的 Postgres card_type（完全兼容现有 CHECK 约束，零迁移） */
  dbCardType: DbCardType;
  /** 默认卡片比例 */
  defaultAspect: AspectRatio;
  /** 默认封面配色主题提示 */
  accentTag: string;
  /** 编辑器标题占位文案 */
  titlePlaceholder: string;
  /** 编辑器摘要占位文案 */
  excerptPlaceholder: string;
  /** 编辑器正文引导文案 */
  bodyPlaceholder: string;
}

export const COLLECTIONS: CollectionDefinition[] = [
  {
    key: "essay",
    title: "ESSAYS",
    eyebrow: "Longform & Reflections",
    zhHint: "随笔长文",
    studioDesc: "深度思考、生活叙事与不被算法左右的长期表达。",
    dbCardType: "essay",
    defaultAspect: "3:4",
    accentTag: "Literary Studio",
    titlePlaceholder: "输入随笔标题…",
    excerptPlaceholder: "提炼一句能代表全文气质的导语或摘句…",
    bodyPlaceholder: "用 Markdown 自由书写正文…\n\n支持 [[文章标题]] 双向链接、标题、引用与代码块。",
  },
  {
    key: "thought",
    title: "FRAGMENTS",
    eyebrow: "Memos & Aphorisms",
    zhHint: "灵感闪念",
    studioDesc: "转瞬即逝的句子、深夜备忘与未成体系的切片。",
    dbCardType: "memo",
    defaultAspect: "1:1",
    accentTag: "Minimalist Slip",
    titlePlaceholder: "可选短标题（留空将自动截取首句）…",
    excerptPlaceholder: "写下这一刻最锋利的一句话或金句…",
    bodyPlaceholder: "补充几行当时的背景、情绪或延展思考…",
  },
  {
    key: "photo",
    title: "FRAMES",
    eyebrow: "35mm & Visual Studies",
    zhHint: "光影影像",
    studioDesc: "胶片底片、城市切片与某个午后的安静构图。",
    dbCardType: "photo",
    defaultAspect: "3:4",
    accentTag: "Darkroom Sheet",
    titlePlaceholder: "为这帧画面起一个名字…",
    excerptPlaceholder: "一句话图说，记录按下快门时的光线与空气…",
    bodyPlaceholder: "记录拍摄背后的故事、冲洗参数或当时的心境…",
  },
  {
    key: "media",
    title: "MEDIA",
    eyebrow: "Books, Cinema & Vinyl",
    zhHint: "书影音评",
    studioDesc: "看过的电影、读完的书与循环过的专辑短评。",
    dbCardType: "media",
    defaultAspect: "3:4",
    accentTag: "Critique Folio",
    titlePlaceholder: "作品名称（书名 / 电影 / 专辑）…",
    excerptPlaceholder: "写下一句直击要害的锐评或打分理由…",
    bodyPlaceholder: "展开你的结构拆解、喜欢的片段或长评…",
  },
  {
    key: "figures",
    title: "LUMINAIRES",
    eyebrow: "Portraits & Minds",
    zhHint: "名人集",
    studioDesc: "那些照亮过人类精神世界的思想者、科学家与艺术家档案。",
    dbCardType: "essay",
    defaultAspect: "3:4",
    accentTag: "Portrait Dossier",
    titlePlaceholder: "人物姓名或专题标题（如：理查德·费曼）…",
    excerptPlaceholder: "一句最能代表其精神内核的生平概括或名言…",
    bodyPlaceholder: "梳理其生平转折、核心思想、代表作品以及对你的启发…",
  },
  {
    key: "politics",
    title: "DISCOURSE",
    eyebrow: "Civic & Political Essays",
    zhHint: "政见观察",
    studioDesc: "公共事务、制度分析、地缘政治与冷静克制的公民思考。",
    dbCardType: "essay",
    defaultAspect: "3:4",
    accentTag: "Editorial Op-Ed",
    titlePlaceholder: "输入政见 / 公共观察议题标题…",
    excerptPlaceholder: "用一两句话清晰陈述你的核心论点与判断…",
    bodyPlaceholder: "从事实背景、制度逻辑、各方博弈到长期推演展开论述…",
  },
  {
    key: "prompts",
    title: "VIBE PROMPTS",
    eyebrow: "AI Coding & Prompt Vault",
    zhHint: "VibeCoding 提示词",
    studioDesc: "经过实战验证的 VibeCoding、UI 设计与 AI 工程提示词库。",
    dbCardType: "memo",
    defaultAspect: "4:3",
    accentTag: "Prompt Workbench",
    titlePlaceholder: "提示词名称（如：Next.js 暗夜杂志重构 Prompt）…",
    excerptPlaceholder: "一句话说明这条提示词解决什么问题、产出什么效果…",
    bodyPlaceholder: "记录使用技巧、前置上下文要求、迭代踩坑与实际效果对比…",
  },
  {
    key: "tech",
    title: "ENGINEERING",
    eyebrow: "Systems, Code & Tools",
    zhHint: "技术分享",
    studioDesc: "架构拆解、踩坑复盘、开源工具与全栈工程实践笔记。",
    dbCardType: "essay",
    defaultAspect: "4:3",
    accentTag: "Engineering RFC",
    titlePlaceholder: "技术文章标题（如：Next.js 16 缓存架构实战）…",
    excerptPlaceholder: "概括核心问题、架构方案或关键性能收益…",
    bodyPlaceholder: "## 背景与问题\n\n## 核心方案\n\n```ts\n// 贴入关键代码片段\n```\n\n## 总结与权衡",
  },
  {
    key: "study",
    title: "STUDY NOTES",
    eyebrow: "Research & Zettelkasten",
    zhHint: "学习笔记",
    studioDesc: "学科知识卡片、课程精读、论文拆解与结构化复习笔记。",
    dbCardType: "essay",
    defaultAspect: "3:4",
    accentTag: "Study Notebook",
    titlePlaceholder: "笔记主题（如：线性代数 · 特征值的几何直觉）…",
    excerptPlaceholder: "用费曼学习法，用一句话讲清本节最核心的概念…",
    bodyPlaceholder: "## 核心概念\n\n## 推导与直觉\n\n## 待延伸问题\n- 关联阅读 [[其他笔记]]",
  },
];

export const COLLECTION_MAP: Record<ContentCollection, CollectionDefinition> = Object.fromEntries(
  COLLECTIONS.map((c) => [c.key, c]),
) as Record<ContentCollection, CollectionDefinition>;

export function isContentCollection(value: unknown): value is ContentCollection {
  return typeof value === "string" && value in COLLECTION_MAP;
}

/** 从 Supabase DbEntry 解析其所属内容集锦 */
export function resolveDbEntryCollection(entry: DbEntry): ContentCollection {
  const raw = entry.meta?.collection;
  if (isContentCollection(raw)) return raw;
  if (entry.card_type === "memo") return "thought";
  if (entry.card_type === "photo") return "photo";
  if (entry.card_type === "media") return "media";
  return "essay";
}

/** 从前端 Entry 解析其所属内容集锦 */
export function resolveEntryCollection(entry: Entry): ContentCollection {
  if (entry.collection && isContentCollection(entry.collection)) {
    return entry.collection;
  }
  return entry.type;
}
