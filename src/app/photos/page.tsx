import { Suspense } from "react";
import { connection } from "next/server";
import { PhotoExhibition } from "@/components/gallery/PhotoExhibition";
import { getHomeData } from "@/lib/supabase/queries";
import type { PhotoEntry } from "@/lib/types";

export const metadata = {title: "光影里的生活 · Marsflier"};
async function Photos() {
  await connection();
  const {entries} = await getHomeData();
  return <PhotoExhibition photos={entries.filter((e):e is PhotoEntry=>e.type==="photo"&&e.collection!=="politics")}/>;
}
export default function Page(){return <Suspense fallback={<p className="p-10 text-muted">正在打开摄影展…</p>}><Photos/></Suspense>}
