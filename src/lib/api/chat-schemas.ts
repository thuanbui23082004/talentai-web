import { z } from "zod";
import { interviewMeetingSchema, interviewTimezoneSchema } from "./recruiter-interview-schemas";

const id = z.string().trim().min(1).max(64);
const timestamp = z.iso.datetime({ offset: true });
const count = z.number().int().nonnegative();
export const messageContent = z.string().trim().min(1).max(2000);
export const sendBody = z.strictObject({ clientMessageId: id, content: messageContent });
export const startBody = sendBody.extend({ applicationId: z.uuid() });
export const readBody = z.strictObject({ lastReadMessageId: id });
export const conversation = z.object({
    id, applicationId: z.uuid(), jobId: z.uuid(), companyId: z.uuid(), recruiterId: z.uuid(), candidateId: z.uuid(),
    snapshot: z.object({
        jobTitle: z.string(), companyName: z.string(), companyLogo: z.string().nullish(),
        candidateName: z.string(), candidateAvatar: z.string().nullish(),
    }),
    status: z.enum(["PENDING_REPLY", "ACTIVE", "CLOSED"]), blockedByCandidate: z.boolean(),
    partnerOnline: z.boolean(), unreadCount: count, pendingReplyRemaining: count.max(3),
    myLastReadMessageId: id.nullish(), partnerLastReadMessageId: id.nullish(),
    lastMessage: z.object({ id, senderId: id, preview: z.string(), createdAt: timestamp }).nullish(),
    createdAt: timestamp, updatedAt: timestamp, expireAt: timestamp, closedAt: timestamp.nullish(),
});
const interviewUpdate = z.object({
    interviewId: z.uuid(), version: count, invitationRevision: count,
    eventType: z.enum(["interview.invited", "interview.rescheduled", "interview.responded", "interview.cancelled"]),
    status: z.enum(["pending", "accepted", "declined", "cancelled"]),
    startTime: timestamp, endTime: timestamp, timezone: interviewTimezoneSchema,
    mode: z.enum(["online", "offline"]), location: z.string().nullish(), round: z.string().nullish(),
    meetingUrl: interviewMeetingSchema.nullish().catch(null),
}).refine(item => Date.parse(item.endTime) > Date.parse(item.startTime));
export const message = z.object({
    id, conversationId: id, senderId: id, clientMessageId: id, content: z.string(),
    type: z.enum(["text", "system"]), createdAt: timestamp,
    // Keep the system text readable even if an older gateway omits or changes the snapshot.
    interview: interviewUpdate.optional().catch(undefined),
});
const pagination = { nextCursor: z.string().nullish(), hasMore: z.boolean() };
export const conversations = z.object({ items: z.array(conversation), ...pagination });
export const historyPage = z.object({ items: z.array(message), ...pagination });
export const unread = z.object({ unreadConversations: count, totalUnreadMessages: count });
