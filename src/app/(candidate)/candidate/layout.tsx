import { requireRole } from "@/lib/auth/require-role";
import { CandidateShell } from "@/components/layout/candidate/candidate-shell";
import { ChatConnection } from "@/features/chat";

export default async function CandidateLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const { user } = await requireRole("candidate");
    return <ChatConnection><CandidateShell user={user}>{children}</CandidateShell></ChatConnection>;
}
