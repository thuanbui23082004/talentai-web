import { z } from "zod";
import type { components } from "@/lib/api/generated/schema";

export type CvNode = components["schemas"]["CvEditorNode"];
export type CvDocument = components["schemas"]["CvEditorDocument"];
export type CvDesign = components["schemas"]["CvEditorDesign"];
export type CvAsset = components["schemas"]["CvAvatarAsset"];
export type CvLocale = "vi" | "en" | "ja" | "zh";
export const TEMPLATE_NAMES = [
  "Chuyên nghiệp tối",
  "Thanh lịch",
  "Sáng tạo",
  "Hiện đại",
  "Tinh gọn",
  "Xanh dịu",
];
export const DEFAULT_DESIGN: CvDesign = {
  fontFamily: "Inter",
  fontSizePx: 13,
  lineHeight: 1.5,
  accentColor: "#6525C5",
  sectionSpacingPx: 20,
};
export const SECTION_LABELS: Record<string, Record<CvLocale, string>> = {
  summary: {
    vi: "Mục tiêu nghề nghiệp",
    en: "Career objective",
    ja: "志望動機",
    zh: "职业目标",
  },
  education: { vi: "Học vấn", en: "Education", ja: "学歴", zh: "教育背景" },
  experience: {
    vi: "Kinh nghiệm làm việc",
    en: "Work experience",
    ja: "職務経歴",
    zh: "工作经历",
  },
  skills: { vi: "Kỹ năng", en: "Skills", ja: "スキル", zh: "技能" },
  projects: { vi: "Dự án", en: "Projects", ja: "プロジェクト", zh: "项目经历" },
  certificates: { vi: "Chứng chỉ", en: "Certificates", ja: "資格", zh: "证书" },
  languages: { vi: "Ngoại ngữ", en: "Languages", ja: "語学", zh: "语言能力" },
  activities: { vi: "Hoạt động", en: "Activities", ja: "活動", zh: "活动经历" },
  awards: { vi: "Giải thưởng", en: "Awards", ja: "受賞歴", zh: "奖项" },
  custom: {
    vi: "Thông tin thêm",
    en: "Additional information",
    ja: "その他",
    zh: "其他信息",
  },
};
export const HEADER_KEYS = [
  "fullName",
  "headline",
  "email",
  "phone",
  "address",
  "website",
  "dateOfBirth",
  "gender",
];
export const CONTACT_LABELS: Record<string, string> = {
  dateOfBirth: "Ngày sinh",
  gender: "Giới tính",
  phone: "Số điện thoại",
  email: "Email",
  website: "Website",
  address: "Địa chỉ",
};
export function itemKeys(kind: string) {
  return ["summary", "custom"].includes(kind)
    ? ["desc"]
    : ["skills", "languages"].includes(kind)
      ? ["head", "desc"]
      : ["timeStart", "timeEnd", "head", "subhead", "desc"];
}
export const FIELD_PLACEHOLDERS: Record<string, string> = {
  fullName: "Họ và tên",
  headline: "Vị trí ứng tuyển",
  email: "Email",
  phone: "Số điện thoại",
  address: "Địa chỉ",
  website: "Website",
  dateOfBirth: "DD/MM/YYYY",
  gender: "Nam / Nữ / Khác",
  timeStart: "Bắt đầu",
  timeEnd: "Kết thúc",
  head: "Tên trường / công ty / dự án",
  subhead: "Chuyên ngành / vị trí",
  desc: "Nhập mô tả của bạn…",
  heading: "Tiêu đề mục",
};
/** Placeholders are presentation only; they never enter the saved text or PDF. */
export function fieldPlaceholder(key: string, kind = "") {
  const contextual: Record<string, Record<string, string>> = {
    education: {
      head: "Tên trường học",
      subhead: "Ngành học / Môn học",
      desc: "Mô tả quá trình học tập hoặc thành tích của bạn",
    },
    experience: {
      head: "Tên công ty",
      subhead: "Vị trí công việc",
      desc: "Mô tả kinh nghiệm làm việc của bạn",
    },
    projects: {
      head: "Tên dự án",
      subhead: "Vai trò trong dự án",
      desc: "Mô tả dự án và đóng góp của bạn",
    },
    certificates: {
      head: "Tên chứng chỉ",
      subhead: "Đơn vị cấp",
      desc: "Thông tin chứng chỉ của bạn",
    },
    awards: {
      head: "Tên giải thưởng",
      subhead: "Đơn vị trao giải",
      desc: "Mô tả thành tích của bạn",
    },
    activities: {
      head: "Tên hoạt động / tổ chức",
      subhead: "Vai trò của bạn",
      desc: "Mô tả hoạt động bạn đã tham gia",
    },
    skills: { head: "Tên kỹ năng", desc: "Mô tả kỹ năng của bạn" },
    languages: { head: "Tên ngoại ngữ", desc: "Trình độ ngoại ngữ của bạn" },
    summary: { desc: "Mục tiêu nghề nghiệp của bạn" },
    custom: { desc: "Điền thông tin thêm nếu có" },
  };
  return contextual[kind]?.[key] ?? FIELD_PLACEHOLDERS[key] ?? "Nhập nội dung…";
}
const id = () => crypto.randomUUID();
export function field(key: string, value = "", createId = id): CvNode {
  return {
    type: "cvField",
    attrs: { id: createId(), key },
    content: [
      {
        type: "paragraph",
        ...(value ? { content: [{ type: "text", text: value }] } : {}),
      },
    ],
  };
}
export function createItem(
  kind: string,
  values: Record<string, string> = {},
  createId = id,
): CvNode {
  return {
    type: "cvItem",
    attrs: { id: createId() },
    content: itemKeys(kind).map((key) => field(key, values[key], createId)),
  };
}
export function createSection(
  kind: string,
  locale: CvLocale,
  values?: Record<string, string>,
  createId = id,
): CvNode {
  const heading = field("heading", SECTION_LABELS[kind][locale], createId);
  heading.attrs = { ...heading.attrs, labelMode: "auto", labelKey: kind };
  return {
    type: "cvSection",
    attrs: { id: createId(), kind },
    content: [heading, createItem(kind, values, createId)],
  };
}
export function nodeText(node: CvNode): string {
  return (
    node.text ??
    node.content?.map(nodeText).join(node.type === "bulletList" ? "\n" : "") ??
    ""
  );
}
export function changeLocale(content: CvNode, locale: CvLocale): CvNode {
  const next = structuredClone(content);
  next.attrs = { ...next.attrs, locale };
  for (const section of next.content ?? []) {
    if (section.type !== "cvSection") continue;
    const heading = section.content?.[0];
    if (heading?.attrs?.labelMode !== "custom") {
      heading!.content = [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: SECTION_LABELS[section.attrs!.kind!][locale],
            },
          ],
        },
      ];
    }
  }
  return next;
}

export const designSchema = z
  .object({
    fontFamily: z.enum(["Inter", "Arial", "Georgia"]),
    fontSizePx: z.number().min(9).max(36),
    lineHeight: z.number().min(1).max(2),
    accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    sectionSpacingPx: z.number().min(8).max(32),
  })
  .strict();
const localeSchema = z.enum(["vi", "en", "ja", "zh"]);
const attributes = z
  .object({
    id: z.uuid().optional(),
    key: z.string().max(30).optional(),
    hidden: z.boolean().optional(),
    kind: z.string().max(30).optional(),
    labelKey: z.string().max(30).optional(),
    labelMode: z.enum(["auto", "custom"]).optional(),
    avatarAssetId: z.string().max(100).nullable().optional(),
    templateId: z
      .string()
      .regex(/^modern-[1-6]$/)
      .optional(),
    locale: localeSchema.optional(),
    design: designSchema.optional(),
    textAlign: z.enum(["left", "center", "right", "justify"]).optional(),
  })
  .strict();
const markSchema = z
  .object({
    type: z.enum(["bold", "italic", "underline", "textStyle"]),
    attrs: z
      .object({
        fontFamily: z.enum(["Inter", "Arial", "Georgia"]).optional(),
        fontSize: z
          .string()
          .regex(/^(9|[12][0-9]|3[0-6])px$/)
          .optional(),
        color: z
          .string()
          .regex(/^#[0-9a-fA-F]{6}$/)
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
const nodeSchema: z.ZodType<CvNode> = z.lazy(() =>
  z
    .object({
      type: z.enum([
        "doc",
        "cvHeader",
        "cvSection",
        "cvItem",
        "cvField",
        "paragraph",
        "bulletList",
        "orderedList",
        "listItem",
        "text",
        "hardBreak",
      ]),
      attrs: attributes.optional(),
      text: z.string().max(100_000).optional(),
      marks: z.array(markSchema).max(4).optional(),
      content: z.array(nodeSchema).max(1000).optional(),
    })
    .strict(),
);

/** Validate grammar as well as JSON shape; a plain object is never trusted HTML. */
export const contentSchema = nodeSchema.superRefine((root, context) => {
  const fail = (message: string) =>
    context.addIssue({ code: "custom", message });
  const ids = new Set<string>();
  let count = 0,
    characters = 0,
    items = 0;
  function visit(
    node: CvNode,
    depth: number,
    sectionKind = "",
    parentType = "",
  ) {
    if (++count > 10_000 || depth > 20) {
      fail("CV vượt giới hạn cấu trúc.");
      return;
    }
    characters += node.text?.length ?? 0;
    if (node.type.startsWith("cv")) {
      if (!node.attrs?.id || ids.has(node.attrs.id))
        fail("ID mục phải tồn tại và không trùng.");
      ids.add(node.attrs?.id ?? "");
    }
    const children = node.content ?? [];
    if (
      node.attrs?.hidden !== undefined &&
      (parentType !== "cvHeader" ||
        !Object.hasOwn(CONTACT_LABELS, node.attrs?.key ?? ""))
    )
      fail("Chỉ được ẩn trường thông tin cơ bản trong header.");
    const all = (types: string[]) =>
      children.every((child) => types.includes(child.type));
    switch (node.type) {
      case "doc":
        if (
          !node.attrs?.design ||
          !node.attrs.templateId ||
          !node.attrs.locale ||
          children[0]?.type !== "cvHeader" ||
          children.slice(1).some((child) => child.type !== "cvSection") ||
          children.length > 21
        )
          fail("Cấu trúc CV không hợp lệ.");
        break;
      case "cvHeader":
        if (
          !children.length ||
          !all(["cvField"]) ||
          children.some(
            (child) => !HEADER_KEYS.includes(child.attrs?.key ?? ""),
          ) ||
          new Set(children.map((child) => child.attrs?.key)).size !==
            children.length
        )
          fail("Thông tin cá nhân không hợp lệ.");
        break;
      case "cvSection":
        sectionKind = node.attrs?.kind ?? "";
        if (
          !Object.hasOwn(SECTION_LABELS, sectionKind) ||
          children[0]?.attrs?.key !== "heading" ||
          children[0]?.type !== "cvField" ||
          children.slice(1).some((child) => child.type !== "cvItem") ||
          children.length > 51
        )
          fail("Mục lớn không hợp lệ.");
        break;
      case "cvItem": {
        items++;
        const keys = children
          .map((child) => child.attrs?.key)
          .sort()
          .join(",");
        if (
          !all(["cvField"]) ||
          keys !== [...itemKeys(sectionKind)].sort().join(",")
        )
          fail("Mục nhỏ phải giữ nguyên bộ thành phần đã thiết kế.");
        break;
      }
      case "cvField":
        if (
          !children.length ||
          !all(["paragraph", "bulletList", "orderedList"]) ||
          (node.attrs?.key !== "desc" &&
            (children.length !== 1 || children[0].type !== "paragraph"))
        )
          fail("Trường văn bản không hợp lệ.");
        break;
      case "bulletList":
      case "orderedList":
        if (!children.length || !all(["listItem"]))
          fail("Danh sách không hợp lệ.");
        break;
      case "listItem":
        if (
          !children.length ||
          children[0].type !== "paragraph" ||
          !all(["paragraph", "bulletList", "orderedList"])
        )
          fail("Dòng danh sách không hợp lệ.");
        break;
      case "paragraph":
        if (!all(["text", "hardBreak"])) fail("Đoạn văn không hợp lệ.");
        break;
      case "text":
        if (!node.text || children.length) fail("Chữ không hợp lệ.");
        break;
      case "hardBreak":
        if (children.length) fail("Xuống dòng không hợp lệ.");
        break;
    }
    if (
      !["text"].includes(node.type) &&
      (node.text !== undefined || node.marks?.length)
    )
      fail("Định dạng chữ phải nằm trong text node.");
    for (const child of children)
      visit(child, depth + 1, sectionKind, node.type);
  }
  visit(root, 0);
  if (root.type !== "doc" || characters > 100_000 || items > 200)
    fail("CV vượt giới hạn cho phép.");
});
export const assetSchema = z.object({
  id: z.string(),
  url: z.string(),
  mimeType: z.string(),
  width: z.number(),
  height: z.number(),
  sizeBytes: z.number(),
});
export const documentSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{24}$/),
  version: z.number().int().positive(),
  schemaVersion: z.literal(1),
  title: z.string().trim().min(1).max(150),
  content: contentSchema,
  assets: z.array(assetSchema),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export const saveSchema = z
  .object({
    expectedVersion: z.number().int().positive(),
    schemaVersion: z.literal(1),
    title: z.string().trim().min(1).max(150),
    content: contentSchema,
  })
  .strict();
export const createSchema = z
  .object({
    clientRequestId: z.uuid(),
    title: z.string().trim().min(1).max(150),
    source: z.discriminatedUnion("kind", [
      z
        .object({
          kind: z.literal("template"),
          templateId: z.string().regex(/^modern-[1-6]$/),
          locale: localeSchema,
        })
        .strict(),
      z
        .object({
          kind: z.literal("content"),
          schemaVersion: z.literal(1),
          content: contentSchema,
        })
        .strict(),
    ]),
  })
  .strict();
