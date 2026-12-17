import {Suspense} from "react";
import type {Metadata} from "next";
import Topics from "@/components/topics/Topics";
export const metadata:Metadata={title:"每周议题 · Marsflier",description:"从同一个问题读到不同答案，再把好观点剪进自己的报纸。"};
export default function TopicsPage(){
  return <Suspense fallback={<main className="mx-auto max-w-4xl p-8">正在打开每周议题…</main>}><Topics/></Suspense>;
}
