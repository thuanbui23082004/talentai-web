import type { components } from "@/lib/api/generated/schema";

type Schemas = components["schemas"];
export type BulkRequest = Schemas["BulkMessageRequest"];
export type BulkResult = Schemas["BulkMessageResult"];
export type Conversation = Schemas["ConversationResponse"];
export type Message = Schemas["ChatMessageResponse"];
export type InterviewUpdate = Schemas["ChatInterviewUpdate"];
export type MessagePage = Schemas["MessagePageResponse"];
export type Outgoing = Schemas["SendMessageRequest"];
export type Viewer = { id: string; role: "candidate" | "recruiter" };
