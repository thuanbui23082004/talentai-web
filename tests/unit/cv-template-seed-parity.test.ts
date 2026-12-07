import { describe, expect, it } from "vitest";
import bundle from "../../docs/cv-editor-template-seeds.json";
import { cvTemplateCatalog, createTemplateContent } from "@/mocks/fixtures/cv-editor";

function withoutNodeIds(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutNodeIds);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value)
    .filter(([key]) => key !== "id").map(([key, item]) => [key, withoutNodeIds(item)]));
  return value;
}
describe("backend seeds preserve the current FE templates", () => {
  it("keeps catalog metadata unchanged", () => expect(bundle.catalog).toEqual(cvTemplateCatalog));
  it.each(cvTemplateCatalog.items)("keeps $id content, layout and design unchanged", template => {
    const seed = bundle.seeds[template.id as keyof typeof bundle.seeds];
    expect(withoutNodeIds(seed)).toEqual(withoutNodeIds(createTemplateContent(template.id, "vi")));
  });
});
