import type { Entry } from "./types";

const PUBLIC_PRINT_DECKS: Readonly<Record<string, readonly string[]>> = {
  "de-gan-xiang": [
    "夜里十一点半，书桌上的水杯空了。两个声音在谈同一件事：学生该怎样度过自己的时间？一边是课程、考核和一条看得见的路；另一边，是那些没人替你安排、也没人替你回答的问题。",
    "从邵艾伦的思想谈起，这篇随笔把两种想法摆到同一张桌上：把眼前的事做好，与弄清楚自己为什么而做。它不急着分出谁对谁错，只想问，当身边的人都在往前赶，我们还有没有停一停、重新选方向的余地？",
  ],
};

export function printDeck(entry: Pick<Entry, "slug" | "excerpt">): readonly string[] {
  const editorial = Object.hasOwn(PUBLIC_PRINT_DECKS, entry.slug)
    ? PUBLIC_PRINT_DECKS[entry.slug]
    : undefined;
  if (editorial) return editorial;
  const excerpt = entry.excerpt?.trim() ?? "";
  const clipped = excerpt.length > 260 ? excerpt.slice(0, 260).trimEnd() + "…" : excerpt;
  return clipped.split(/\n+/).map((line) => line.trim()).filter(Boolean).slice(0, 3);
}
