import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { CV_TEMPLATES_PATH } from "./login-destination";
import { getSession } from "./session";
import type { UserRole } from "./roles";

export async function requireRole(role: UserRole) {
    const session = await getSession();
    if (!session) {
        const path = (await headers()).get("x-talentai-return-path");
        if (role === "candidate" && path === CV_TEMPLATES_PATH) {
            redirect(`/login?next=${encodeURIComponent(CV_TEMPLATES_PATH)}`);
        }
        redirect("/login");
    }
    if (session.role !== role) redirect(`/${session.role}/dashboard`);
    return session;
}
