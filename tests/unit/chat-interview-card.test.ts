import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { InterviewCard } from "@/features/chat/components/interview-card";
import type { Conversation, Viewer } from "@/features/chat/types";
import { conversation, message } from "@/lib/api/chat-schemas";
import thread from "../../contracts/examples/chat.json";
import invitation from "../../contracts/examples/chat-interview.json";

const original = conversation.parse(thread);
const item = message.parse(invitation).interview!;

function render(chat: Conversation, role: Viewer["role"]) {
    return renderToStaticMarkup(createElement(InterviewCard, {
        conversation: chat,
        viewer: { role, id: role === "candidate" ? chat.candidateId : chat.recruiterId },
        item,
        createdAt: invitation.createdAt,
        now: Date.parse(invitation.createdAt),
    }));
}

it.each(["candidate", "recruiter"] as const)("links each interview to its own position for the same applicant and company (%s)", role => {
    const second = {
        ...original, id: "chat-2",
        applicationId: "00000000-0000-4000-9000-000000000002",
        jobId: "00000000-0000-4000-8000-000000000202",
        snapshot: { ...original.snapshot, jobTitle: "Frontend Developer (Junior)" },
    };
    for (const [chat, other] of [[original, second], [second, original]]) {
        const html = render(chat, role);
        expect(html).toContain(chat.snapshot.jobTitle);
        expect(html).not.toContain(other.snapshot.jobTitle);
        expect(html).toContain(`href="${role === "recruiter" ? "/recruiter" : ""}/jobs/${chat.jobId}"`);
        expect(html).toContain(`href="/${role}/interviews/${item.interviewId}"`);
    }
});

it("distinguishes old job snapshots with a missing title", () => {
    const html = render({ ...original, snapshot: { ...original.snapshot, jobTitle: "Vị trí tuyển dụng" } }, "candidate");
    expect(html).toContain(`Tin tuyển dụng #${original.jobId.slice(-8)}`);
});
