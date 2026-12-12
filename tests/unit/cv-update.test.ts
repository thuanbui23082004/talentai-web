import { afterEach, describe, expect, it, vi } from "vitest";
import { handleCvsRequest } from "@/server/bff/candidate/cv-service";
import { resetMockCvs } from "@/server/bff/candidate/mock-cvs";
import { csrfTokenFor } from "@/server/bff/auth/cookies";
import { cvRenameSchema, CV_DOCX_TYPE, CV_MAX_SIZE } from "@/lib/api/cv-schemas";
import { pdfCv, docxCv } from "../support/cv-files";
import uploaded from "../../contracts/examples/uploaded-cv.json";
import rename from "../../contracts/examples/cv-rename-request.json";

const base = "http://gateway.test/api/v1", token = "cv-update-unit-token";
const owner = "10000000-0000-4000-8000-000000000001";
function request(path: string, body?: unknown, headers: Record<string, string> = {}, method = "PUT") {
    return new Request("http://localhost/api/bff/cvs" + path, { method,
        headers: { cookie: `access_token=${token}`, origin: "http://localhost", "x-csrf-token": csrfTokenFor({ access: token }), ...headers },
        ...(body === undefined ? {} : { body: body instanceof FormData ? body : JSON.stringify(body) }) });
}
function multipart(file: File) { const body = new FormData(); body.set("file", file); return body; }
function network(response: (init?: RequestInit) => Response | Promise<Response>, role = "CANDIDATE", userId = owner) {
    return vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
        expect(new Headers(init?.headers).get("Authorization")).toBe(`Bearer ${token}`);
        if (String(input).endsWith("/auth/me")) return Response.json({ success: true, data: { profile: { id: userId, email: "cv-update@example.test", displayName: "CV update", status: "ACTIVE", roles: [role] } } });
        return response(init);
    });
}
afterEach(() => { vi.restoreAllMocks(); resetMockCvs(); });

describe("CV update contract and real BFF", () => {
    it("normalizes titles, rejects blanks, long names and unrelated metadata", () => {
        expect(cvRenameSchema.parse({ title: `  ${rename.title}  ` })).toEqual(rename);
        for (const body of [{ title: " " }, { title: "x".repeat(201) }, { title: rename.title, isDefault: true }, { fileUrl: "https://evil.test" }])
            expect(cvRenameSchema.safeParse(body).success).toBe(false);
    });
    it("forwards only the normalized title once and strips private response fields", async () => {
        const fetch = network(() => Response.json({ success: true, data: { ...uploaded, cvTitle: rename.title, userId: "PRIVATE", cloudinaryPublicId: "PRIVATE" } }));
        const response = await handleCvsRequest(request("/" + uploaded.id, { title: `  ${rename.title}  ` }), base);
        expect(response.status).toBe(200); expect(await response.json()).toEqual({ ...uploaded, cvTitle: rename.title });
        expect(response.headers.get("Cache-Control")).toContain("no-store");
        const sent = fetch.mock.calls.filter(([, init]) => init?.method === "PUT");
        expect(sent).toHaveLength(1); expect(sent[0][0]).toBe(base + "/cvs/" + uploaded.id);
        expect(JSON.parse(String(sent[0][1]?.body))).toEqual(rename);
        expect(new Headers(sent[0][1]?.headers).get("Content-Type")).toBe("application/json");
    });
    it.each([["new.pdf", "application/pdf", pdfCv()], ["new.docx", CV_DOCX_TYPE, docxCv()]] as const)("repackages %s with a fresh multipart boundary and no title/default changes", async (name, type, bytes) => {
        const fetch = network(async init => {
            expect(init?.method).toBe("PUT"); expect(init?.body).toBeInstanceOf(FormData);
            expect(new Headers(init?.headers).has("Content-Type")).toBe(false);
            const body = init?.body as FormData;
            expect([...body.keys()]).toEqual(["file"]);
            const file = body.get("file") as File;
            expect(file.name).toBe(name); expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array(bytes));
            return Response.json({ success: true, data: { ...uploaded, fileName: name, contentType: type, sizeBytes: bytes.length } });
        });
        const body = multipart(new File([bytes], name, { type })); body.set("title", "must-not-change"); body.set("isDefault", "false");
        const response = await handleCvsRequest(request(`/${uploaded.id}/file`, body), base);
        expect(response.status).toBe(200); expect(await response.json()).toMatchObject({ id: uploaded.id, cvTitle: uploaded.cvTitle, isDefault: uploaded.isDefault, version: uploaded.version, fileName: name });
        expect(fetch.mock.calls.filter(([, init]) => init?.method === "PUT")).toHaveLength(1);
        expect(fetch.mock.calls.at(-1)?.[0]).toBe(base + `/cvs/${uploaded.id}/file`);
    });
    it("rejects malformed titles and invalid files before contacting Profile Service", async () => {
        const fetch = network(() => { throw new Error("must not write"); });
        for (const body of [{ title: "" }, { title: "x".repeat(201) }, { ...rename, isDefault: true }])
            expect((await handleCvsRequest(request("/" + uploaded.id, body), base)).status).toBe(422);
        for (const file of [new File(["invalid"], "fake.pdf", { type: "application/pdf" }), new File([""], "empty.pdf", { type: "application/pdf" }), new File(["invalid"], "bad.exe"), new File([new Uint8Array(CV_MAX_SIZE + 1)], "large.pdf", { type: "application/pdf" })])
            expect((await handleCvsRequest(request(`/${uploaded.id}/file`, multipart(file)), base)).status).toBe(422);
        expect((await handleCvsRequest(request(`/${uploaded.id}/file`, new FormData()), base)).status).toBe(422);
        expect((await handleCvsRequest(request(`/${uploaded.id}?isDefault=true`, rename), base)).status).toBe(422);
        expect(fetch.mock.calls.every(([, init]) => init?.method !== "PUT")).toBe(true);
    });
    it.each(["ADMIN", "RECRUITER"])("refuses %s before any CV write", async role => {
        const fetch = network(() => { throw new Error("must not write"); }, role);
        expect((await handleCvsRequest(request("/" + uploaded.id, rename), base)).status).toBe(403);
        expect(fetch.mock.calls.every(([, init]) => init?.method !== "PUT")).toBe(true);
    });
    it("rejects missing sessions, CSRF and foreign origins", async () => {
        const fetch = network(() => { throw new Error("must not write"); });
        for (const headers of [{ "x-csrf-token": "" }, { origin: "https://evil.test" }, { "sec-fetch-site": "cross-site" }] as Record<string, string>[])
            expect((await handleCvsRequest(request("/" + uploaded.id, rename, headers), base)).status).toBe(403);
        expect((await handleCvsRequest(request("/" + uploaded.id, rename, { cookie: "" }), base)).status).toBe(403);
        expect(fetch.mock.calls.every(([, init]) => init?.method !== "PUT")).toBe(true);
    });
    it.each([201, 204, 500])("never confirms an unexpected HTTP %s or retries a PUT", async status => {
        const fetch = network(() => status === 204 ? new Response(null, { status }) : Response.json({ success: true, data: uploaded }, { status }));
        expect((await handleCvsRequest(request("/" + uploaded.id, rename), base)).status).toBe(503);
        expect(fetch.mock.calls.filter(([, init]) => init?.method === "PUT")).toHaveLength(1);
    });
    it("rejects mismatched identity/title and keeps private upstream errors private", async () => {
        let data = { ...uploaded, id: "wrong", cvTitle: rename.title };
        const fetch = network(() => Response.json({ success: true, data }));
        expect((await handleCvsRequest(request("/" + uploaded.id, rename), base)).status).toBe(503);
        data = { ...uploaded, cvTitle: "not-updated" };
        expect((await handleCvsRequest(request("/" + uploaded.id, rename), base)).status).toBe(503);
        fetch.mockRestore(); network(() => { throw new Error("PRIVATE_TIMEOUT"); });
        const response = await handleCvsRequest(request("/" + uploaded.id, rename), base);
        expect(response.status).toBe(503); expect(await response.text()).not.toContain("PRIVATE_TIMEOUT");
    });
});

describe("mock CV updates", () => {
    it("updates the same owned record, retains the title/default/version and serves the new bytes", async () => {
        const fetch = network(() => Response.json({}));
        const original = await (await handleCvsRequest(request("", multipart(new File([pdfCv()], "original.pdf", { type: "application/pdf" })), {}, "POST"))).json();
        const renamed = await handleCvsRequest(request("/" + original.id, rename));
        expect(await renamed.json()).toEqual({ ...original, cvTitle: rename.title });
        const replacement = docxCv();
        const changed = await handleCvsRequest(request(`/${original.id}/file`, multipart(new File([replacement], "replacement.docx", { type: CV_DOCX_TYPE }))));
        expect(await changed.json()).toMatchObject({ id: original.id, cvId: original.cvId, createdAt: original.createdAt, version: original.version, isDefault: true, cvTitle: rename.title, fileName: "replacement.docx" });
        const list = await handleCvsRequest(request("", undefined, {}, "GET"));
        expect(await list.json()).toHaveLength(1);
        const bytes = await handleCvsRequest(request(`/${original.id}/file`, undefined, {}, "GET"));
        expect(new Uint8Array(await bytes.arrayBuffer())).toEqual(new Uint8Array(replacement));
        fetch.mockRestore(); network(() => Response.json({}), "CANDIDATE", "10000000-0000-4000-8000-000000000002");
        expect((await handleCvsRequest(request("/" + original.id, rename))).status).toBe(404);
        expect((await handleCvsRequest(request(`/${original.id}/file`, multipart(new File([pdfCv()], "other.pdf", { type: "application/pdf" }))))).status).toBe(404);
    });
});
