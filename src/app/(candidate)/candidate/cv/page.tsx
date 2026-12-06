import type { Metadata } from "next";
import { CvManagementPage } from "@/features/cv";
import { requireRole } from "@/lib/auth/require-role";

export const metadata: Metadata = { title: "CV của tôi | TalentAI" };

export default async function CandidateCvPage() {
    const session = await requireRole("candidate");
    return <CvManagementPage userId={session.userId} />;
}
