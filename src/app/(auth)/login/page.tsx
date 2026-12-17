import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/features/auth/components/login-form";
import { getSession } from "@/lib/auth/session";
import { loginDestination } from "@/lib/auth/login-destination";

export const metadata: Metadata = {
    title: "Đăng nhập | TalentAI",
    robots: { index: false },
};

export default async function LoginPage({
    searchParams,
}: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const session = await getSession();
    const query = await searchParams;
    if (session) redirect(loginDestination(session.role, query.next));
    const reason =
        query.reason === "expired" ||
        query.reason === "logged-out" ||
        query.reason === "registered" ||
        query.reason === "password-reset"
            ? query.reason
            : undefined;
    return (
        <LoginForm
            initialRole={query.role === "recruiter" ? "recruiter" : "candidate"}
            reason={reason}
        />
    );
}
