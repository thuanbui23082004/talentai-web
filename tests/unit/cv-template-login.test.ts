import { describe, expect, it, vi } from "vitest";
import { loginDestination } from "@/lib/auth/login-destination";
import { requireRole } from "@/lib/auth/require-role";

const session = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/session", () => ({ getSession: session }));
vi.mock("next/headers", () => ({
    headers: async () => new Headers({ "x-talentai-return-path": "/candidate/cv/templates" }),
}));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(url); } }));

describe("CV template access", () => {
    it("sends guests through login and returns candidates to templates", async () => {
        session.mockResolvedValueOnce(null);
        await expect(requireRole("candidate")).rejects.toThrow("/login?next=%2Fcandidate%2Fcv%2Ftemplates");
        expect(loginDestination("candidate", "/candidate/cv/templates")).toBe("/candidate/cv/templates");
    });

    it("lets an authenticated candidate open templates directly", async () => {
        session.mockResolvedValueOnce({ role: "candidate" });
        await expect(requireRole("candidate")).resolves.toEqual({ role: "candidate" });
    });

    it("keeps dashboard destinations for other roles and untrusted links", () => {
        expect(loginDestination("recruiter", "/candidate/cv/templates")).toBe("/recruiter/dashboard");
        expect(loginDestination("candidate", "//example.com")).toBe("/candidate/dashboard");
        expect(loginDestination("candidate", null)).toBe("/candidate/dashboard");
    });
});
