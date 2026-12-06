import {
  createSection,
  DEFAULT_DESIGN,
  field,
  TEMPLATE_NAMES,
  type CvLocale,
  type CvNode,
} from "@/lib/cv-document/model";
import type { components } from "@/lib/api/generated/schema";

export const cvTemplateCatalog: components["schemas"]["CvTemplateCatalog"] = {
  schemaVersion: 1,
  items: TEMPLATE_NAMES.map((name, index) => ({
    id: `modern-${index + 1}`,
    name,
    previewAssetKey: `cv/modern-${index + 1}`,
    supportedLocales: ["vi", "en", "ja", "zh"],
    defaultDesign: { ...DEFAULT_DESIGN },
  })),
};

/** Stable seeds make mock responses and tests reproducible. */
export function seedCvContent(templateId: string, locale: CvLocale): CvNode {
  let sequence = 0;
  const createId = () =>
    `00000000-0000-4000-8000-${(++sequence).toString().padStart(12, "0")}`;
  const basics: Record<string, string> = {
    fullName: "Nguyễn Minh An",
    headline: "Frontend Developer",
    email: "minhan@example.com",
    phone: "090 123 4567",
    address: "Đà Nẵng, Việt Nam",
    website: "portfolio.example.com",
  };
  return {
    type: "doc",
    attrs: { templateId, locale, design: { ...DEFAULT_DESIGN } },
    content: [
      {
        type: "cvHeader",
        attrs: { id: createId(), avatarAssetId: null },
        content: ["fullName", "headline"].map((key) =>
          field(key, basics[key], createId),
        ),
      },
      createSection("basics", locale, basics, createId),
      createSection(
        "summary",
        locale,
        {
          desc: "Mong muốn phát triển những sản phẩm web hữu ích, dễ sử dụng. Chủ động học hỏi và đóng góp kinh nghiệm xây dựng giao diện để cùng đội ngũ tạo ra giá trị cho người dùng.",
        },
        createId,
      ),
      createSection(
        "education",
        locale,
        {
          timeStart: "2020",
          timeEnd: "2025",
          head: "Trường Đại học Bách khoa",
          subhead: "Chuyên ngành Công nghệ phần mềm",
          desc: "GPA: 3.4 / 4.0. Đồ án tốt nghiệp: Phát triển nền tảng tuyển dụng với React và TypeScript.",
        },
        createId,
      ),
      createSection(
        "experience",
        locale,
        {
          timeStart: "06/2023",
          timeEnd: "Nay",
          head: "Công ty Công nghệ Minh Họa",
          subhead: "Frontend Developer",
          desc: "Phát triển giao diện responsive với React và TypeScript. Phối hợp cùng nhóm thiết kế và backend để hoàn thiện trải nghiệm người dùng. Tối ưu hiệu năng và xây dựng các component có thể tái sử dụng.",
        },
        createId,
      ),
      createSection(
        "skills",
        locale,
        {
          head: "Phát triển web",
          desc: "React · TypeScript · HTML / CSS · Git · Làm việc nhóm",
        },
        createId,
      ),
      createSection(
        "projects",
        locale,
        {
          timeStart: "2024",
          timeEnd: "2025",
          head: "Nền tảng kết nối việc làm",
          subhead: "Thành viên phát triển frontend",
          desc: "Thiết kế giao diện tìm việc, quản lý hồ sơ và theo dõi ứng tuyển. Xây dựng các luồng thao tác rõ ràng, thân thiện trên điện thoại.",
        },
        createId,
      ),
    ],
  };
}
