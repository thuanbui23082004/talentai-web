import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import {
  contentSchema,
  changeLocale,
  createItem,
  createSection,
  itemKeys,
  fieldPlaceholder,
  canAddSection,
  upgradeLegacyCvContent,
  contactLabel,
  skillLevelPercent,
  documentSchema,
  saveSchema,
} from "@/lib/cv-document/model";
import { renderCvHtml } from "@/lib/cv-document/renderer";
import { seedCvContent, createTemplateContent } from "@/mocks/fixtures/cv-editor";
import { CV_TEMPLATES } from "@/lib/cv-document/templates";
import {
  upgradeCvLayout,
  changeCvLayout,
  documentBlocks,
  avatarAssetIds,
} from "@/lib/cv-document/layout";
import { handleCvEditorRequest } from "@/server/bff/candidate/cv-editor";
import { csrfTokenFor } from "@/server/bff/auth/cookies";

let owner = "00000000-0000-4000-8000-000000000001";
function networkIdentity() {
  vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    Response.json({
      success: true,
      data: {
        profile: {
          id: owner,
          email: "cv@example.com",
          displayName: "CV Test",
          status: "ACTIVE",
          roles: ["CANDIDATE"],
        },
      },
    }),
  );
  vi.stubEnv("PROFILE_DATA_MODE", "mock");
}
function request(
  path: string,
  method = "GET",
  body?: unknown,
  headers: Record<string, string> = {},
) {
  return handleCvEditorRequest(
    new Request(`http://localhost/api/bff${path}`, {
      method,
      headers: {
        cookie: "access_token=cv-editor-test",
        "x-csrf-token": csrfTokenFor({ access: "cv-editor-test" }),
        origin: "http://localhost",
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  );
}
async function create() {
  const input = {
    clientRequestId: crypto.randomUUID(),
    title: "CV kiểm thử",
    source: { kind: "template", templateId: "modern-5", locale: "vi" },
  };
  const response = await request("/cv-documents", "POST", input);
  expect(response.status).toBe(201);
  return { input, document: await response.json() };
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  owner = "00000000-0000-4000-8000-000000000001";
});

describe("CV document model", () => {
  it.each([
    ["0%", 0], ["80%", 80], ["100%", 100], [" 65 % ", 65],
    ["101%", undefined], ["-1%", undefined], ["80", undefined],
    ["Giao tiếp và làm việc nhóm", undefined], ["", undefined],
  ])("reads skill percentage %s without treating normal descriptions as ratings", (description, expected) => {
    const item = createItem("skills", { head: "Kỹ năng", desc: description });
    expect(skillLevelPercent(item)).toBe(expected);
  });
  it("renders editable warm-template skill percentages without adding saved attributes", () => {
    const content = createTemplateContent("modern-5", "vi");
    const html = renderCvHtml(content);
    expect(html).toContain('data-skill-level="80" style="--cv-skill-level:80%"');
    expect(JSON.stringify(content)).not.toContain("skillLevel");
    const skills = documentBlocks(content).find((node) => node.attrs?.kind === "skills")!;
    const description = skills.content![1].content!.find((node) => node.attrs?.key === "desc")!;
    expect(description.content![0].content![0].text).toBe("80%");
  });
  it("validates the document and save examples with the same content and version", () => {
    const document = documentSchema.parse(JSON.parse(readFileSync("contracts/examples/cv-editor-document.json", "utf8")));
    const save = saveSchema.parse(JSON.parse(readFileSync("contracts/examples/cv-editor-save.json", "utf8")));
    expect(save.expectedVersion).toBe(document.version);
    expect(save.content).toEqual(document.content);
  });
  it.each(CV_TEMPLATES)("creates $id with valid preset regions without resetting saved content", (template) => {
    const content = createTemplateContent(template.id, "vi");
    expect(contentSchema.safeParse(content).success).toBe(true);
    const originalBlocks = documentBlocks(content).map((node) => node.attrs!.id).sort();
    const collapsed = changeCvLayout(content, "one-column");
    expect(contentSchema.safeParse(collapsed).success).toBe(true);
    expect(documentBlocks(collapsed).map((node) => node.attrs!.id).sort()).toEqual(originalBlocks);
    const expanded = changeCvLayout(collapsed, "two-column");
    expect(contentSchema.safeParse(expanded).success).toBe(true);
    expect(documentBlocks(expanded).map((node) => node.attrs!.id).sort()).toEqual(originalBlocks);
    expect(upgradeCvLayout(content)).toEqual(content);
  });
  it("upgrades flat CVs to stable columns and preserves blocks through layout changes", () => {
    const original = seedCvContent("modern-1", "vi");
    original.content![0].attrs!.avatarAssetId = "owned-photo";
    const upgraded = upgradeCvLayout(original);
    expect(upgraded).toEqual(upgradeCvLayout(original));
    expect(contentSchema.safeParse(upgraded).success).toBe(true);
    expect(avatarAssetIds(upgraded)).toEqual(["owned-photo"]);
    const twoColumns = changeCvLayout(upgraded, "two-column");
    expect(twoColumns.content!.map((column) => column.attrs?.key)).toEqual([
      "left",
      "right",
    ]);
    expect(contentSchema.safeParse(twoColumns).success).toBe(true);
    const sort = (content: typeof original) =>
      documentBlocks(content)
        .map((node) => JSON.stringify(node))
        .sort();
    expect(sort(twoColumns)).toEqual(sort(upgraded));
    expect(sort(changeCvLayout(twoColumns, "one-column"))).toEqual(
      sort(upgraded),
    );
    expect(renderCvHtml(twoColumns)).toContain('data-layout="two-column"');
  });
  it("rejects invalid column sizing, duplicate cards and unsafe photo framing", () => {
    const content = upgradeCvLayout(seedCvContent("modern-5", "vi"));
    content.attrs!.layout!.leftWidthPercent = 90;
    expect(contentSchema.safeParse(content).success).toBe(false);
    content.attrs!.layout!.leftWidthPercent = 35;
    const avatar = documentBlocks(content).find(
      (node) => node.type === "cvAvatar",
    )!;
    avatar.attrs!.frame!.scale = 100;
    expect(contentSchema.safeParse(content).success).toBe(false);
    avatar.attrs!.frame!.scale = 1;
    const card = structuredClone(
      documentBlocks(content).find((node) => node.type === "cvHeader")!,
    );
    card.attrs!.id = crypto.randomUUID();
    content.content![0].content!.push(card);
    expect(contentSchema.safeParse(content).success).toBe(false);
  });
  it("hides contact fields without deleting content, and keeps placeholders out of rendered output", () => {
    const content = seedCvContent("modern-5", "vi");
    const phone = content.content![1].content![1].content!.find(
      (node) => node.attrs?.key === "phone",
    )!;
    phone.attrs = { ...phone.attrs, hidden: true };
    expect(contentSchema.safeParse(content).success).toBe(true);
    expect(renderCvHtml(content)).not.toContain("090 123 4567");
    expect(phone.content![0].content![0].text).toBe("090 123 4567");
    const emptySection = createSection("custom", "vi");
    content.content!.push(emptySection);
    expect(fieldPlaceholder("head", "education")).toBe("Tên trường học");
    expect(fieldPlaceholder("head", "experience")).toBe("Tên công ty");
    expect(renderCvHtml(content)).not.toContain("Tên trường học");
    phone.attrs.hidden = false;
    expect(renderCvHtml(content)).toContain("090 123 4567");
    content.content![1].attrs!.hidden = true;
    expect(contentSchema.safeParse(content).success).toBe(false);
  });
  it.each([1, 2, 3, 4, 5, 6])(
    "validates template %i and keeps fixed item fields",
    (template) => {
      expect(
        contentSchema.safeParse(seedCvContent(`modern-${template}`, "vi"))
          .success,
      ).toBe(true);
      expect(
        createItem("education").content!.map((node) => node.attrs?.key),
      ).toEqual(itemKeys("education"));
    },
  );
  it("changes only automatic section headings, preserving every item byte for byte", () => {
    const original = seedCvContent("modern-1", "vi");
    const next = changeLocale(original, "en");
    expect(next.content![1].content![0].content![0].content![0].text).toBe(
      "Personal information",
    );
    original
      .content!.slice(1)
      .forEach((section, index) =>
        expect(next.content![index + 1].content!.slice(1)).toEqual(
          section.content!.slice(1),
        ),
      );
    expect(next.content![0]).toEqual(original.content![0]);
    original.content![1].content![0].attrs!.labelMode = "custom";
    expect(changeLocale(original, "ja").content![1].content![0]).toEqual(
      original.content![1].content![0],
    );
  });
  it("allows only one of each section except custom, including the basics item", () => {
    const content = seedCvContent("modern-5", "vi");
    expect(canAddSection(content, "education")).toBe(false);
    expect(canAddSection(content, "basics")).toBe(false);
    expect(canAddSection(content, "certificates")).toBe(true);
    content.content!.push(createSection("education", "vi"));
    expect(contentSchema.safeParse(content).success).toBe(false);
    content.content!.pop();
    content.content!.push(
      createSection("custom", "vi"),
      createSection("custom", "vi"),
    );
    expect(contentSchema.safeParse(content).success).toBe(true);
    content.content![1].content!.push(createItem("basics"));
    expect(contentSchema.safeParse(content).success).toBe(false);
  });
  it("upgrades old header fields deterministically and translates labels without changing values", () => {
    const original = seedCvContent("modern-5", "vi");
    const basics = original.content!.splice(1, 1)[0];
    const contacts = structuredClone(basics.content![1].content!);
    contacts.find((node) => node.attrs?.key === "phone")!.attrs!.hidden = true;
    original.content![0].content!.push(...contacts);
    const migrated = upgradeLegacyCvContent(original);
    expect(migrated).toEqual(upgradeLegacyCvContent(original));
    expect(contentSchema.safeParse(migrated).success).toBe(true);
    expect(
      migrated.content![0].content!.map((node) => node.attrs?.key),
    ).toEqual(["fullName", "headline"]);
    expect(migrated.content![1].content![1].content).toEqual(contacts);
    const english = changeLocale(migrated, "en");
    expect(english.content![1].content![1]).toEqual(
      migrated.content![1].content![1],
    );
    expect(contactLabel("address", "en")).toBe("Address");
    expect(renderCvHtml(english)).toContain('data-label="Address"');
    expect(renderCvHtml(english)).not.toContain("090 123 4567");
  });
  it("rejects missing item components, duplicate IDs and executable styles", () => {
    const content = seedCvContent("modern-5", "vi");
    content.content![2].content![1].content!.pop();
    expect(contentSchema.safeParse(content).success).toBe(false);
    const duplicate = seedCvContent("modern-5", "vi");
    duplicate.content!.push(structuredClone(duplicate.content![1]));
    expect(contentSchema.safeParse(duplicate).success).toBe(false);
    const unsafe = seedCvContent("modern-5", "vi");
    unsafe.attrs!.design!.accentColor = "url(javascript:alert(1))";
    expect(contentSchema.safeParse(unsafe).success).toBe(false);
  });
  it("escapes user text and never emits editor controls in preview", () => {
    const content = seedCvContent("modern-5", "vi");
    content.content!.push(
      createSection("custom", "vi", { desc: '<script>alert("x")</script>' }),
    );
    const html = renderCvHtml(content);
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("cv-node-actions");
  });
});

describe("CV editor mock API", () => {
  it("fails closed in production instead of using process-local CV state", async () => {
    networkIdentity();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CV_EDITOR_DATA_MODE", "mock");
    vi.stubEnv("BACKEND_API_URL", "");

    const response = await request("/cv-documents");

    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("SERVICE_UNAVAILABLE");
  });

  it("validates photo ownership recursively inside columns", async () => {
    networkIdentity();
    const { document } = await create();
    const content = upgradeCvLayout(document.content);
    documentBlocks(content).find(
      (node) => node.type === "cvAvatar",
    )!.attrs!.avatarAssetId = "someone-elses-photo";
    const response = await request(`/cv-documents/${document.id}`, "PUT", {
      expectedVersion: document.version,
      schemaVersion: 1,
      title: document.title,
      content,
    });
    expect(response.status).toBe(422);
    expect((await response.json()).error.code).toBe("CV_ASSET_INVALID");
  });
  it("replays create keys, saves a whole document and rejects a stale parallel save", async () => {
    networkIdentity();
    const { input, document } = await create();
    const replay = await request("/cv-documents", "POST", input);
    expect((await replay.json()).id).toBe(document.id);
    const body = {
      title: "CV mới",
      schemaVersion: 1,
      expectedVersion: 1,
      content: document.content,
    };
    const responses = await Promise.all([
      request(`/cv-documents/${document.id}`, "PUT", body),
      request(`/cv-documents/${document.id}`, "PUT", {
        ...body,
        title: "Không ghi đè",
      }),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 409,
    ]);
    expect(
      (await (await request(`/cv-documents/${document.id}`)).json()).version,
    ).toBe(2);
    expect(
      (
        await request(
          `/cv-documents/${document.id}?expectedVersion=1`,
          "DELETE",
        )
      ).status,
    ).toBe(409);
  });
  it("enforces ownership, CSRF, fixed templates and duplicate replay", async () => {
    networkIdentity();
    const { document } = await create();
    expect(
      (
        await request(
          `/cv-documents/${document.id}`,
          "PUT",
          {},
          { "x-csrf-token": "bad" },
        )
      ).status,
    ).toBe(403);
    const changed = structuredClone(document.content);
    changed.attrs.templateId = "modern-2";
    expect(
      (
        await request(`/cv-documents/${document.id}`, "PUT", {
          title: document.title,
          schemaVersion: 1,
          expectedVersion: 1,
          content: changed,
        })
      ).status,
    ).toBe(422);
    const duplicate = {
      expectedVersion: 1,
      title: "Bản sao",
      clientRequestId: crypto.randomUUID(),
    };
    const first = await (
      await request(`/cv-documents/${document.id}/duplicate`, "POST", duplicate)
    ).json();
    expect(
      (
        await (
          await request(
            `/cv-documents/${document.id}/duplicate`,
            "POST",
            duplicate,
          )
        ).json()
      ).id,
    ).toBe(first.id);
    owner = "00000000-0000-4000-8000-000000000002";
    expect((await request(`/cv-documents/${document.id}`)).status).toBe(404);
    expect(
      (
        await request(
          `/cv-documents/${document.id}?expectedVersion=1`,
          "DELETE",
        )
      ).status,
    ).toBe(404);
  });
});
