import { getAuthApiUrl } from "@/lib/env";
import { handleNotificationStream } from "@/server/bff/notifications/stream";

export const runtime = "nodejs";
export const maxDuration = 120;

export function GET(request: Request) {
    return handleNotificationStream(request, getAuthApiUrl());
}
