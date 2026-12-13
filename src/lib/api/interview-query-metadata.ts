/** Shared cache tag keeps notification updates independent of feature UI code. */
export const interviewQueryMetadata = (userId?: string) => ({ interviewOwner: userId });
export const isInterviewQueryForUser = (meta: Record<string, unknown> | undefined, userId: string) => meta?.interviewOwner === userId;
