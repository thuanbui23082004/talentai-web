import { z } from "zod";
import type { components } from "@/lib/api/generated/schema";
import { documentBlocks, upgradeCvLayout } from "./layout";
import { CV_TEMPLATES } from "./templates";

export type CvNode = components["schemas"]["CvEditorNode"];
export type CvDocument = components["schemas"]["CvEditorDocument"];
export type CvDesign = components["schemas"]["CvEditorDesign"];
export type CvAsset = components["schemas"]["CvAvatarAsset"];
export type CvLocale = "vi" | "en" | "ja" | "zh";
export const TEMPLATE_NAMES = CV_TEMPLATES.map((template) => template.name);
export const DEFAULT_DESIGN: CvDesign = {
  fontFamily: "Inter",
  fontSizePx: 13,
  lineHeight: 1.5,
  accentColor: "#6525C5",
  sectionSpacingPx: 20,
};
export const SECTION_LABELS: Record<string, Record<CvLocale, string>> = {
  basics: {
    vi: "Thông tin cơ bản",
    en: "Personal information",
    ja: "基本情報",
    zh: "基本信息",
  },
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
const CONTACT_TRANSLATIONS: Record<string, Record<CvLocale, string>> = {
  dateOfBirth: {
    vi: "Ngày sinh",
    en: "Date of birth",
    ja: "生年月日",
    zh: "出生日期",
  },
  gender: { vi: "Giới tính", en: "Gender", ja: "性別", zh: "性别" },
  phone: { vi: "Số điện thoại", en: "Phone", ja: "電話番号", zh: "电话" },
  email: { vi: "Email", en: "Email", ja: "メール", zh: "电子邮箱" },
  website: { vi: "Website", en: "Website", ja: "ウェブサイト", zh: "网站" },
  address: { vi: "Địa chỉ", en: "Address", ja: "住所", zh: "地址" },
};
export function contactLabel(key: string, locale: CvLocale) {
  return CONTACT_TRANSLATIONS[key]?.[locale];
}
export function canAddSection(content: CvNode, kind: string) {
  const sections = documentBlocks(content).filter(
    (node) => node.type === "cvSection",
  );
  return (
    Object.hasOwn(SECTION_LABELS, kind) &&
    sections.length < 20 &&
    (kind === "custom" || !sections.some((node) => node.attrs?.kind === kind))
  );
}
export function itemKeys(kind: string) {
  if (kind === "basics") return Object.keys(CONTACT_LABELS);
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

/** A percentage description can also be presented as a skill bar; no extra saved field. */
export function skillLevelPercent(item: CvNode): number | undefined {
  const description = item.content?.find((node) => node.attrs?.key === "desc");
  const match = description && /^(\d{1,3})\s*%$/.exec(nodeText(description).trim());
  if (!match) return undefined;
  const level = Number(match[1]);
  return level <= 100 ? level : undefined;
}
export function changeLocale(content: CvNode, locale: CvLocale): CvNode {
  const next = structuredClone(content);
  next.attrs = { ...next.attrs, locale };
  for (const section of documentBlocks(next)) {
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

/** Upgrade the earlier flat header without losing text, formatting, IDs or hidden flags.
 * IDs are deterministic so repeated GET/recovery comparisons stay stable.
 */
export function upgradeLegacyCvContent(content: CvNode): CvNode {
  const header = content.content?.[0];
  const contacts =
    header?.content?.filter((node) =>
      Object.hasOwn(CONTACT_LABELS, node.attrs?.key ?? ""),
    ) ?? [];
  if (
    !contacts.length ||
    content.content?.some(
      (node) => node.type === "cvSection" && node.attrs?.kind === "basics",
    )
  )
    return content;
  const next = structuredClone(content);
  const existingIds = new Set<string>();
  function collect(node: CvNode) {
    if (node.attrs?.id) existingIds.add(node.attrs.id);
    node.content?.forEach(collect);
  }
  collect(next);
  let sequence = 0;
  const createId = () => {
    let candidate: string;
    do
      candidate = `${header!.attrs!.id!.slice(0, 24)}${(0xf00000000000 + ++sequence).toString(16)}`;
    while (existingIds.has(candidate));
    existingIds.add(candidate);
    return candidate;
  };
  const basics = createSection(
    "basics",
    next.attrs!.locale as CvLocale,
    {},
    createId,
  );
  const moved = new Map(
    contacts.map((node) => [node.attrs!.key!, structuredClone(node)]),
  );
  basics.content![1].content = itemKeys("basics").map(
    (key) => moved.get(key) ?? field(key, "", createId),
  );
  next.content![0].content = next.content![0].content!.filter(
    (node) => !Object.hasOwn(CONTACT_LABELS, node.attrs?.key ?? ""),
  );
  if (!next.content![0].content!.length)
    next.content![0].content = [
      field("fullName", "", createId),
      field("headline", "", createId),
    ];
  next.content!.splice(1, 0, basics);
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
export const layoutSchema = z
  .object({
    mode: z.enum(["one-column", "two-column"]),
    leftWidthPercent: z.number().min(25).max(75),
  })
  .strict();
export const avatarFrameSchema = z
  .object({
    widthPercent: z.number().min(40).max(100),
    scale: z.number().min(1).max(3),
    positionX: z.number().min(0).max(100),
    positionY: z.number().min(0).max(100),
  })
  .strict();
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
    layout: layoutSchema.optional(),
    frame: avatarFrameSchema.optional(),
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
        "cvColumn",
        "cvAvatar",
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
  const sectionKinds = new Set<string>();
  let count = 0,
    characters = 0,
    items = 0,
    headers = 0,
    avatars = 0;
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
      ((parentType !== "cvHeader" && sectionKind !== "basics") ||
        !Object.hasOwn(CONTACT_LABELS, node.attrs?.key ?? ""))
    )
      fail("Chỉ được ẩn trường thuộc Thông tin cơ bản.");
    const all = (types: string[]) =>
      children.every((child) => types.includes(child.type));
    switch (node.type) {
      case "doc":
        if (
          !node.attrs?.design ||
          !node.attrs.templateId ||
          !node.attrs.locale ||
          (children[0]?.type === "cvColumn"
            ? !node.attrs.layout ||
              !all(["cvColumn"]) ||
              !(node.attrs.layout.mode === "one-column"
                ? ["main"]
                : ["left,right", "top,left,right"]
              ).includes(children.map((child) => child.attrs?.key).join(","))
            : children[0]?.type !== "cvHeader" ||
              children.slice(1).some((child) => child.type !== "cvSection") ||
              children.length > 21)
        )
          fail("Cấu trúc CV không hợp lệ.");
        break;
      case "cvColumn":
        if (parentType !== "doc" || !all(["cvHeader", "cvAvatar", "cvSection"]))
          fail("Cột CV không hợp lệ.");
        break;
      case "cvAvatar":
        avatars++;
        if (parentType !== "cvColumn" || children.length || !node.attrs?.frame)
          fail("Khối ảnh không hợp lệ.");
        break;
      case "cvHeader":
        headers++;
        if (
          !children.length ||
          !all(["cvField"]) ||
          children.some(
            (child) =>
              !(
                parentType === "cvColumn"
                  ? ["fullName", "headline"]
                  : HEADER_KEYS
              ).includes(child.attrs?.key ?? ""),
          ) ||
          new Set(children.map((child) => child.attrs?.key)).size !==
            children.length
        )
          fail("Thông tin cá nhân không hợp lệ.");
        break;
      case "cvSection":
        sectionKind = node.attrs?.kind ?? "";
        if (sectionKind !== "custom" && sectionKinds.has(sectionKind))
          fail("Mỗi mục lớn chỉ được xuất hiện một lần, trừ Thông tin thêm.");
        sectionKinds.add(sectionKind);
        if (
          !Object.hasOwn(SECTION_LABELS, sectionKind) ||
          children[0]?.attrs?.key !== "heading" ||
          children[0]?.type !== "cvField" ||
          children.slice(1).some((child) => child.type !== "cvItem") ||
          children.length > 51 ||
          (sectionKind === "basics" && children.length !== 2)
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
  if (
    root.type !== "doc" ||
    characters > 100_000 ||
    items > 200 ||
    headers !== 1 ||
    avatars > 1 ||
    sectionKinds.size > 20 ||
    documentBlocks(root).filter((node) => node.type === "cvSection").length > 20
  )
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
  content: contentSchema
    .transform((content) => upgradeCvLayout(upgradeLegacyCvContent(content)))
    .refine(
      (content) => contentSchema.safeParse(content).success,
      "Cấu trúc CV sau chuyển đổi không hợp lệ.",
    ),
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
