import type { components } from "@/lib/api/generated/schema";
export type ViolationReport = components["schemas"]["ViolationReport"];
export type ViolationReportInput = components["schemas"]["ViolationReportInput"];
export type ViolationReportPage = components["schemas"]["ViolationReportPage"];
export type ReportSubject = { target: ReportTarget; targetId: string; targetTitle: string; detail?: string };
export type ReportTarget = "jobs" | "companies";
