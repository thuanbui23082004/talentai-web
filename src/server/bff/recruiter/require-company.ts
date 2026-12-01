import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { handleBffRequest } from "../handler";
import { sessionRecoveryPath } from '@/lib/auth/recovery';
import { retryAfterSeconds } from '@/lib/api/retry-after';

// Use the same company lookup as the form, including its mock/real adapter.
// Auth's user profile does not contain the company created in company-service.
export async function requireCompany() {
    const cookieStore = await cookies();
    const response = await handleBffRequest(new Request("http://localhost/api/bff/recruiter/company", {
        headers: { cookie: cookieStore.toString() },
    }));

    if (response.status === 401) redirect("/login?role=recruiter");
    if (response.status === 404) redirect("/recruiter/onboarding");
    if (response.status === 429 || response.status >= 500) {
        const returnTo = (await headers()).get('x-talentai-return-path') ?? undefined;
        const status = response.status === 429 ? 429 : 503;
        redirect(sessionRecoveryPath(returnTo, status, retryAfterSeconds(response.headers.get('Retry-After'), status === 429 ? 60 : 5)));
    }
    // An unavailable service must not grant access or imply a missing company.
    if (!response.ok) throw new Error("Không thể kiểm tra hồ sơ doanh nghiệp. Vui lòng thử lại.");
}
