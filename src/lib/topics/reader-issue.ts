import type { Clipping } from "../clippings/model";
export type ReaderIssueSummary = {id:string;number:number;name:string;title:string;preface:string;published_at:string};
export type ReaderIssue = ReaderIssueSummary & {clippings:Clipping[]};
