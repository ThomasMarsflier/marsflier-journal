export const REPORT_REASONS=["spam","abuse","privacy","other"] as const;
export const REPORT_STATUSES=["pending","dismissed","hidden"] as const;
export const REVIEW_DECISIONS=["dismiss","hide","release"] as const;
export type ReportReason=typeof REPORT_REASONS[number];
export type ReportStatus=typeof REPORT_STATUSES[number];
export type ReviewDecision=typeof REVIEW_DECISIONS[number];
export const reasonLabels:Record<ReportReason,string>={spam:"广告或垃圾内容",abuse:"骚扰或人身攻击",privacy:"公开了隐私",other:"其他"};
export const statusLabels:Record<ReportStatus,string>={pending:"待处理",dismissed:"已驳回",hidden:"已隐藏"};
export type CommunityReportRow={id:string;kind:"question"|"answer";target_id:string;question_id:string|null;question_title:string|null;target_public:boolean;is_held:boolean;reason:ReportReason;detail:string;status:ReportStatus;created_at:string};
export function isMember<T extends string>(valid:readonly T[],value:unknown):value is T{
  return typeof value==="string"&&(valid as readonly string[]).includes(value);
}
