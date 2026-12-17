import {Suspense} from "react";
import Studio from "@/components/site/Studio";
export const metadata={title:"主页工作室 · Marsflier"};
export default function Page(){
  return <Suspense fallback={<p>正在打开工作室…</p>}><Studio/></Suspense>;
}
