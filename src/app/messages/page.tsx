import type { Metadata } from "next";
import {Suspense} from "react";
import Inbox from "@/components/messages/Inbox";

export const metadata: Metadata = { title: "站内私信", robots: { index: false, follow: false } };

export default function MessagesPage() {
  return <Suspense fallback={<p>正在打开站内私信…</p>}><Inbox /></Suspense>;
}
