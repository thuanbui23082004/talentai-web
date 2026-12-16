import { getAuthApiUrl } from "@/lib/env";
import { handleChangeStream } from "@/server/bff/realtime/stream";

export const runtime = "nodejs";
export const maxDuration = 120;

export function GET(request: Request) {
    return handleChangeStream(request, "notifications", getAuthApiUrl());
}
