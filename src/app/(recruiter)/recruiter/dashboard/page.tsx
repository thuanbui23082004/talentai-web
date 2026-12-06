import { StatisticsDashboard } from "@/features/recruiter-stats";
import { requireRole } from "@/lib/auth/require-role";

export default async function RecruiterDashboardPage() {
    await requireRole("recruiter");
    return <StatisticsDashboard />;
}
