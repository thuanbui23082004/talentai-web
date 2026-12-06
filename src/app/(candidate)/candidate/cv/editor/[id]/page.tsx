import { CvEditorPage } from "@/features/cv";
import { requireRole } from "@/lib/auth/require-role";

export const metadata = { title: "Chỉnh sửa CV | TalentAI" };
export default async function EditorPage({ params }: { params: Promise<{ id: string }> }) {
    const session = await requireRole("candidate");
    const { id } = await params;
    return <CvEditorPage id={id} userId={session.userId} />;
}
