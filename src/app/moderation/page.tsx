import Link from "next/link";
import {ModerationDesk} from "@/components/community/ModerationDesk";
export const metadata={title:"审核台 · Marsflier",robots:{index:false,follow:false}};
export default function ModerationPage(){
  return <main className="mx-auto min-h-screen max-w-3xl px-4 py-12 text-ink sm:px-8">
    <Link href="/topics" className="text-sm text-muted hover:text-accent">← 返回每周议题</Link>
    <div className="my-6 border-y border-subtle py-5">
      <p className="mb-1 font-mono text-xs tracking-widest text-accent">COMMUNITY / MODERATION</p>
      <h1 className="font-serif text-4xl font-bold">社区审核台</h1>
    </div>
    <ModerationDesk/>
  </main>;
}
