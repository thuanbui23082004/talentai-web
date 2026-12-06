import { beforeEach, describe, expect, it } from "vitest";

import { NextRequest } from "next/server";
import {
    accountSchema,
    accountInputSchema,
    passwordInputSchema,
} from "@/features/account/schemas/account";
import {
    companyInputSchema,
    companySchema,
    companyToInput,
} from "@/features/company/schemas/company";
import {
    companyTaxCodeSchema,
    householdBusinessTaxCodeSchema,
} from "@/features/company/schemas/tax-lookup";
import { adminDeleteUserRequestSchema } from "@/features/admin/services/users";
import { mockRecruiterAccount } from "@/mocks/fixtures/recruiter-account";
import { recruiterCompany } from "@/mocks/fixtures/recruiter-company";
import { mockJobs } from "@/mocks/fixtures/recruiter-jobs";
import {
    settingsPngBase64,
    settingsPdf,
} from "@/mocks/fixtures/settings-files";
import {
    getMockAccounts,
    getMockMedia,
} from "@/server/bff/recruiter/account-company-handler";
import { createMockRecruiterSession } from "../support/auth-fixtures";
import {
    getMockCompanies,
    getRecruiterMockStore,
} from "@/server/bff/recruiter/mock-store";
import { handleMockRequest } from "@/server/bff/mock-adapter";
import { handleRecruiterRequest } from "@/server/bff/recruiter/adapter";
import { handleBffRequest } from '@/server/bff/handler';
import { GET as getMedia } from "@/app/api/mock-media/[assetId]/route";

beforeEach(() => {
    const store = getRecruiterMockStore();
    store.workspaces.clear();
    store.jobs = structuredClone(mockJobs);
    getMockCompanies().clear();
    getMockCompanies().set(
        recruiterCompany.id,
        structuredClone(recruiterCompany),
    );
    getMockAccounts().clear();
    getMockAccounts().set(mockRecruiterAccount.id, {
        user: structuredClone(mockRecruiterAccount),
    });
    getMockMedia().clear();
});
function authorization() {
    const created = createMockRecruiterSession();
    return {
        ...created,
        headers: {
            cookie: `access_token=${created.id}`,
            "X-CSRF-Token": created.session.csrf,
        },
    };
}
function request(
    auth: ReturnType<typeof authorization>,
    path: string,
    method = "GET",
    body?: unknown,
) {
    const input = new NextRequest("http://localhost/api/bff/" + path, {
        method,
        headers: auth.headers,
        body:
            body instanceof FormData
                ? body
                : body === undefined
                  ? undefined
                  : JSON.stringify(body),
    });
    return path === "me" && method === "GET"
        ? handleRecruiterRequest(input, path)
        : handleMockRequest(input, path);
}
function imageData() {
    const data = new FormData();
    data.set(
        "file",
        new File([Buffer.from(settingsPngBase64, "base64")], "avatar.png", {
            type: "image/png",
        }),
    );
    return data;
}

describe("settings schemas", () => {
    it("validates company and household-business lookup identifiers separately", () => {
        expect(companyTaxCodeSchema.safeParse("0101234567").success).toBe(true);
        expect(companyTaxCodeSchema.safeParse("0101234567-001").success).toBe(
            true,
        );
        expect(householdBusinessTaxCodeSchema.safeParse("080066008592").success)
            .toBe(true);
        expect(householdBusinessTaxCodeSchema.safeParse("0800660085").success)
            .toBe(false);
    });
    it("requires a UUID and non-empty reason for admin soft deletion", () => {
        expect(
            adminDeleteUserRequestSchema.safeParse({
                userId: "123e4567-e89b-12d3-a456-426614174000",
                reason: "Vi phạm chính sách",
            }).success,
        ).toBe(true);
        expect(
            adminDeleteUserRequestSchema.safeParse({
                userId: "123e4567-e89b-12d3-a456-426614174000",
                reason: " ",
            }).success,
        ).toBe(false);
    });
    it("validates account fields and actual password rules", () => {
        expect(
            accountInputSchema.safeParse({
                fullName: "A",
                phone: "abc",
                address: "",
            }).success,
        ).toBe(false);
        expect(
            passwordInputSchema.safeParse({
                currentPassword: "old",
                newPassword: "short",
                confirmPassword: "short",
            }).success,
        ).toBe(false);
        expect(
            passwordInputSchema.safeParse({
                currentPassword: "old",
                newPassword: "StrongPass1",
                confirmPassword: "Different1",
            }).success,
        ).toBe(false);
    });
    it("retains the saved company fields when composing independent form submissions", () => {
        const company = companySchema.parse(recruiterCompany);
        const input = companyInputSchema.parse({
            ...companyToInput(company),
            description: "Giới thiệu mới",
        });
        expect(input.taxCode).toBe(company.taxCode);
        expect(input.industryIds).toEqual(
            company.industries?.map((item) => item.id),
        );
        expect(
            companyInputSchema.safeParse({ ...input, industryIds: [] }).success,
        ).toBe(false);
        expect(
            companyInputSchema.safeParse({
                ...input,
                website: "javascript:alert(1)",
            }).success,
        ).toBe(false);
    });
});
describe("settings API mock", () => {
    it("updates only contract account fields and rejects missing permissions/CSRF", async () => {
        const auth = authorization();
        const updated = accountSchema.parse(
            await (
                await request(auth, "me", "PATCH", {
                    fullName: "Minh An Mới",
                    address: "Đà Nẵng",
                })
            ).json(),
        );
        expect(updated.fullName).toBe("Minh An Mới");
        expect(updated.email).toBe(mockRecruiterAccount.email);
        expect(
            (
                await request(auth, "me", "PATCH", {
                    email: "other@example.test",
                })
            ).status,
        ).toBe(422);
        expect(
            (
                await request(
                    {
                        ...auth,
                        headers: { ...auth.headers, "X-CSRF-Token": "invalid" },
                    },
                    "me",
                    "PATCH",
                    { fullName: "Minh An" },
                )
            ).status,
        ).toBe(403);
        auth.session.role = "candidate";
        expect((await request(auth, "recruiter/company")).status).toBe(403);
    });

    it("uploads and deletes an avatar, protects media access and rejects spoofed images", async () => {
        const auth = authorization();
        const uploaded = accountSchema.parse(
            await (await request(auth, "me/avatar", "PUT", imageData())).json(),
        );
        expect(uploaded.avatarUrl).toMatch(/^\/api\/mock-media\//);
        const readCanonicalAccount = async () => accountSchema.parse(await (await handleBffRequest(new NextRequest('http://localhost/api/bff/me', { headers: auth.headers }))).json());
        expect((await readCanonicalAccount()).avatarUrl).toBe(uploaded.avatarUrl);
        const id = uploaded.avatarUrl!.split("/").at(-1)!;
        const allowed = await getMedia(
            new NextRequest("http://localhost" + uploaded.avatarUrl, {
                headers: auth.headers,
            }),
            { params: Promise.resolve({ assetId: id }) },
        );
        expect(allowed.status).toBe(200);
        expect(allowed.headers.get("Cache-Control")).toContain("no-store");
        expect(
            (
                await getMedia(
                    new NextRequest("http://localhost" + uploaded.avatarUrl),
                    { params: Promise.resolve({ assetId: id }) },
                )
            ).status,
        ).toBe(404);
        const invalid = new FormData();
        invalid.set(
            "file",
            new File(["not an image"], "x.png", { type: "image/png" }),
        );
        expect((await request(auth, "me/avatar", "PUT", invalid)).status).toBe(
            415,
        );
        expect((await request(auth, "me/avatar", "DELETE")).status).toBe(204);
        expect(getMockMedia().has(id)).toBe(false);
        expect((await readCanonicalAccount()).avatarUrl).toBeUndefined();
        expect(
            accountSchema.parse(await (await request(auth, "me")).json())
                .avatarUrl,
        ).toBeUndefined();
    });
    it("updates the shared company and jobs, supports the no-company/create flow", async () => {
        const auth = authorization();
        const input = {
            ...companyToInput(companySchema.parse(recruiterCompany)),
            name: "Công ty Sao Mai Mới",
        };
        expect(
            (await request(auth, "recruiter/company", "PUT", input)).status,
        ).toBe(200);
        expect(getRecruiterMockStore().jobs[0].company.name).toBe(input.name);
        expect(
            (await request(auth, "recruiter/company", "POST", input)).status,
        ).toBe(409);
        auth.session.companyId = undefined;
        expect((await request(auth, "recruiter/company")).status).toBe(404);
        const created = await request(auth, "recruiter/company", "POST", input);
        expect(created.status).toBe(201);
        expect(
            companySchema.parse(await created.json()).verificationStatus,
        ).toBe("unverified");
        expect((await request(auth, "recruiter/company")).status).toBe(200);
    });
    it("clears omitted optional profile fields on PUT while retaining uploaded images", async () => {
        const auth = authorization();
        const input = companyToInput(companySchema.parse(recruiterCompany));
        const first = await request(auth, "recruiter/company", "PUT", { ...input, website: "https://example.test", companySize: 650 });
        expect(first.status).toBe(200);
        const updated = await request(auth, "recruiter/company", "PUT", { ...input, website: undefined, companySize: undefined });
        const company = companySchema.parse(await updated.json());
        expect(company.website).toBeUndefined();
        expect(company.companySize).toBeUndefined();
        expect(company.logoUrl).toBe(recruiterCompany.logoUrl);
    });
    it("persists logos and validates verification files before setting pending", async () => {
        const auth = authorization();
        const logo = companySchema.parse(
            await (
                await request(
                    auth,
                    "recruiter/company/logo",
                    "PUT",
                    imageData(),
                )
            ).json(),
        );
        expect(getRecruiterMockStore().jobs[0].company.logoUrl).toBe(
            logo.logoUrl,
        );
        expect(
            (await request(auth, "recruiter/company/logo", "DELETE")).status,
        ).toBe(204);
        const files = new FormData();
        files.append(
            "files",
            new File([settingsPdf], "license.pdf", { type: "application/pdf" }),
        );
        const pending = companySchema.parse(
            await (
                await request(
                    auth,
                    "recruiter/company/verification-documents",
                    "POST",
                    files,
                )
            ).json(),
        );
        expect(pending.verificationStatus).toBe("verified");
        expect(pending.verificationDocuments).toHaveLength(1);
        expect(
            accountSchema.parse(await (await request(auth, "me")).json())
                .companyVerificationStatus,
        ).toBe("verified");
        const invalid = new FormData();
        invalid.append(
            "files",
            new File(["script"], "x.html", { type: "text/html" }),
        );
        expect(
            (
                await request(
                    auth,
                    "recruiter/company/verification-documents",
                    "POST",
                    invalid,
                )
            ).status,
        ).toBe(422);
    });
});
