import type { DbEntry } from "@/lib/types";

function escapeYaml(value: string) {
  return `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"').replaceAll("\n", "\\n")}"`;
}

export function serializeEntryToMarkdown(entry: DbEntry): string {
  const lines = [
    "---",
    `title: ${escapeYaml(entry.title ?? "")}`,
    `slug: ${escapeYaml(entry.slug)}`,
    `card_type: ${entry.card_type}`,
    `aspect_ratio: ${entry.aspect_ratio}`,
    `status: ${entry.status}`,
    `is_pinned: ${entry.is_pinned}`,
    `cover_template: ${entry.cover_template}`,
    `cover_url: ${escapeYaml(entry.cover_url ?? "")}`,
    `tags: [${(entry.tags ?? []).map((t) => escapeYaml(t)).join(", ")}]`,
    `excerpt: ${escapeYaml(entry.excerpt ?? "")}`,
    `published_at: ${escapeYaml(entry.published_at ?? entry.created_at)}`,
    `meta: ${JSON.stringify(entry.meta ?? {})}`,
    "---",
    "",
    entry.content_md || "",
    "",
  ];
  return lines.join("\n");
}

export function serializeAllEntriesToMarkdown(entries: DbEntry[]): string {
  const header = `# Marsflier 全量 Markdown 备份\n\n> 导出时间：${new Date().toISOString()} · 共 ${entries.length} 条记录\n\n`;
  const body = entries
    .map((entry, idx) => `<!-- ENTRY ${idx + 1}: ${entry.slug} -->\n\n${serializeEntryToMarkdown(entry)}`)
    .join("\n================================================================================\n\n");
  return header + body;
}

export function downloadTextFile(filename: string, content: string, mime = "text/markdown;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
