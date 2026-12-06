import type { Metadata } from "next";
import { CvTemplatesPage } from "@/features/cv";
import { requireRole } from "@/lib/auth/require-role";

export const metadata: Metadata = { title: "Mẫu CV | TalentAI" };

export default async function CandidateCvTemplatesPage() {
    await requireRole("candidate");
    return <CvTemplatesPage />;
}
