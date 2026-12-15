import {Suspense} from "react";
import {connection} from "next/server";
import {JourneyMap} from "@/components/gallery/JourneyMap";
import {getHomeData} from "@/lib/supabase/queries";

export const metadata={title:"人生地图 · Marsflier"};
async function Journeys(){await connection();const {entries}=await getHomeData();return <JourneyMap entries={entries.filter(e=>e.collection!=="politics")}/>}
export default function Page(){return <Suspense fallback={<p className="p-10 text-muted">正在翻阅足迹…</p>}><Journeys/></Suspense>}
