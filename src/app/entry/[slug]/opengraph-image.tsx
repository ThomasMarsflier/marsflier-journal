import { ImageResponse } from "next/og";
import { TYPE_LABEL } from "@/lib/mock-data";
import { formatDate } from "@/lib/motion";
import { getAllPublishedSlugs, getPublishedEntryBySlug } from "@/lib/supabase/queries";

export const alt = "Marsflier 文章分享卡片";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export async function generateStaticParams() {
  const slugs = await getAllPublishedSlugs();
  return slugs.map((slug) => ({ slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { entry, profile } = await getPublishedEntryBySlug(slug);

  const title = entry?.title || profile.name;
  const excerpt = entry?.excerpt || profile.slogan;
  const category = entry ? TYPE_LABEL[entry.type] : "数字花园";
  const dateText = entry ? formatDate(entry.created_at) : "2026";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#F6F4EF",
          color: "#1C1917",
          padding: "64px 76px",
          position: "relative",
        }}
      >
        {/* 细双线外框 */}
        <div
          style={{
            position: "absolute",
            inset: "24px",
            border: "1.5px solid rgba(28, 25, 23, 0.12)",
            borderRadius: "16px",
            display: "flex",
          }}
        />

        {/* 顶栏：分类标签与日期 */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "22px",
            color: "#78716C",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "12px",
                height: "12px",
                borderRadius: "999px",
                backgroundColor: "#C2593F",
                display: "flex",
              }}
            />
            <span style={{ color: "#C2593F", fontWeight: 600 }}>{category}</span>
            <span>·</span>
            <span>{dateText}</span>
          </div>
          <span style={{ letterSpacing: "0.18em", fontSize: "18px" }}>DIGITAL GARDEN</span>
        </div>

        {/* 中央大标题与导语 */}
        <div style={{ display: "flex", flexDirection: "column", gap: "24px", maxWidth: "960px" }}>
          <div
            style={{
              width: "72px",
              height: "4px",
              backgroundColor: "#C2593F",
              display: "flex",
            }}
          />
          <div
            style={{
              fontSize: title.length > 18 ? "56px" : "68px",
              fontWeight: 700,
              lineHeight: 1.22,
              letterSpacing: "0.02em",
              color: "#1C1917",
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: "26px",
              lineHeight: 1.6,
              color: "#78716C",
              maxWidth: "880px",
            }}
          >
            {excerpt.length > 76 ? `${excerpt.slice(0, 76)}…` : excerpt}
          </div>
        </div>

        {/* 底栏：署名 + 右下角印章 */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(28, 25, 23, 0.12)",
            paddingTop: "28px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ fontSize: "28px", fontWeight: 700, color: "#1C1917" }}>
              {profile.name}
            </span>
            <span style={{ fontSize: "18px", color: "#78716C" }}>{profile.slogan}</span>
          </div>

          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "10px",
              border: "2.5px solid #C2593F",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#C2593F",
              fontSize: "30px",
              fontWeight: 700,
            }}
          >
            M
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
