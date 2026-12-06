import type { components, operations } from "@/lib/api/generated/schema";

export type Job = components["schemas"]["JobSummary"];
export type JobDetail = components["schemas"]["JobDetail"];
export type JobSearchResponse = components["schemas"]["JobSearchResponse"];
export type JobFilters = NonNullable<
    operations["searchJobs"]["parameters"]["query"]
>;
export type SavedJob = components["schemas"]["SavedJob"];
export type SavedJobResult = components["schemas"]["SavedJobResult"];

export type JobInput = components["schemas"]["JobInput"];
export type RecruiterJob = components["schemas"]["RecruiterJob"];
export type RecruiterJobCounts = components["schemas"]["RecruiterJobCounts"];
export type JobPostingInput = components["schemas"]["JobPostingInput"];
export type JobPostingRecord = components["schemas"]["JobPostingRecord"];
