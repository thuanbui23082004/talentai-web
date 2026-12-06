import {
  createSection,
  createItem,
  DEFAULT_DESIGN,
  field,
  TEMPLATE_NAMES,
  type CvLocale,
  type CvNode,
} from "@/lib/cv-document/model";
import { applyTemplateLayout } from "@/lib/cv-document/layout";
import { CV_TEMPLATES, templateDesign } from "@/lib/cv-document/templates";
import type { components } from "@/lib/api/generated/schema";

export const cvTemplateCatalog: components["schemas"]["CvTemplateCatalog"] = {
  schemaVersion: 1,
  items: TEMPLATE_NAMES.map((name, index) => ({
    id: `modern-${index + 1}`,
    name,
    previewAssetKey: `cv/modern-${index + 1}`,
    supportedLocales: ["vi", "en", "ja", "zh"],
    defaultDesign: templateDesign(CV_TEMPLATES[index].id),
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

/** The warm template demonstrates editable skill percentages using the existing desc field. */
function populateWarmTemplate(content: CvNode) {
  const sections = content.content!;
  function setFields(node: CvNode, values: Record<string, string>) {
    for (const child of node.content ?? []) {
      const key = child.attrs?.key;
      if (key && values[key] !== undefined)
        child.content = field(key, values[key]).content;
    }
  }
  function sectionItem(kind: string) {
    return sections.find((node) => node.attrs?.kind === kind)!.content![1];
  }
  setFields(sections[0], { headline: "Nhân viên kinh doanh" });
  setFields(sectionItem("basics"), { dateOfBirth: "06/12/2002", gender: "Nam" });
  setFields(sectionItem("summary"), {
    desc: "Với hơn 3 năm kinh nghiệm trong lĩnh vực kinh doanh, tôi có nền tảng vững chắc về quy trình bán hàng, kỹ năng nắm bắt tâm lý khách hàng và kinh nghiệm chốt sales. Tôi mong muốn phát triển mối quan hệ bền vững với khách hàng, đóng góp vào tăng trưởng doanh thu và sự phát triển lâu dài của công ty.",
  });
  setFields(sectionItem("education"), {
    timeStart: "2017",
    timeEnd: "2021",
    head: "Trường Đại học Kinh tế Minh Họa",
    subhead: "Quản trị kinh doanh",
    desc: "Chuyên ngành Quản trị doanh nghiệp",
  });
  setFields(sectionItem("experience"), {
    timeStart: "2024",
    timeEnd: "Nay",
    head: "Công ty Nội thất Minh Họa",
    subhead: "Chuyên viên kinh doanh",
  });
  const description = sectionItem("experience").content!.find(
    (node) => node.attrs?.key === "desc",
  )!;
  description.content = [
    {
      type: "bulletList",
      content: [
        "Tìm kiếm khách hàng mới qua LinkedIn, Facebook, email marketing và các kênh giới thiệu để mở rộng mạng lưới khách hàng.",
        "Phân tích nhu cầu khách hàng, tư vấn giải pháp phù hợp và xây dựng mối quan hệ hợp tác lâu dài.",
        "Quản lý danh mục khách hàng, theo dõi tiến độ hợp đồng và phối hợp với các bộ phận để nâng cao chất lượng dịch vụ.",
        "Phối hợp cùng đội ngũ marketing triển khai chiến dịch quảng cáo và chương trình khuyến mãi.",
      ].map((text) => ({
        type: "listItem",
        content: [{ type: "paragraph", content: [{ type: "text", text }] }],
      })),
    },
  ];
  setFields(sectionItem("projects"), {
    head: "Phát triển thị trường và chăm sóc khách hàng",
    subhead: "Thành viên đội kinh doanh",
    desc: "Xây dựng danh sách khách hàng tiềm năng, đề xuất quy trình chăm sóc và phối hợp triển khai chương trình giới thiệu sản phẩm.",
  });
  const skills = sections.find((node) => node.attrs?.kind === "skills")!;
  setFields(skills.content![1], { head: "Kỹ năng giao tiếp", desc: "80%" });
  let sequence = 1000;
  const createId = () =>
    `00000000-0000-4000-8000-${(++sequence).toString().padStart(12, "0")}`;
  for (const [head, desc] of [
    ["Kỹ năng đàm phán", "80%"],
    ["Kỹ năng làm việc nhóm", "80%"],
    ["Kỹ năng giải quyết vấn đề", "70%"],
  ])
    skills.content!.push(createItem("skills", { head, desc }, createId));
}

/** New documents get their template's layout once; saved layouts are never reset. */
export function createTemplateContent(
  templateId: string,
  locale: CvLocale,
): CvNode {
  const content = seedCvContent(templateId, locale);
  content.attrs!.design = templateDesign(templateId);
  if (templateId !== "modern-5" && templateId !== "modern-6") {
    let sequence = 1000;
    const createId = () =>
      `00000000-0000-4000-8000-${(++sequence).toString().padStart(12, "0")}`;
    const sections = content.content!;
    const contacts = sections.find((node) => node.attrs?.kind === "basics")!.content![1].content!;
    for (const contact of contacts) {
      const key = contact.attrs!.key!;
      if (["dateOfBirth", "gender"].includes(key)) {
        contact.content = field(key, key === "gender" ? "Nam" : "06/12/2002", createId).content;
        if (["modern-1", "modern-4"].includes(templateId)) contact.attrs!.hidden = true;
      }
    }
    const skills = sections.find((node) => node.attrs?.kind === "skills")!;
    skills.content!.push(
      createItem(
        "skills",
        {
          head: "Phối hợp và tổ chức",
          desc: "Làm việc nhóm, quản lý thời gian, trình bày ý tưởng và giải quyết vấn đề.",
        },
        createId,
      ),
      createItem(
        "skills",
        {
          head: "Ngoại ngữ",
          desc: "Tiếng Anh: đọc hiểu tài liệu chuyên ngành và giao tiếp trong công việc.",
        },
        createId,
      ),
    );
    sections.push(
      createSection(
        "awards",
        locale,
        {
          timeStart: "2024",
          timeEnd: "2025",
          head: "Học bổng khuyến khích học tập",
          desc: "Thành tích học tập và hoạt động nổi bật trong năm học.",
        },
        createId,
      ),
      createSection(
        "certificates",
        locale,
        {
          timeStart: "2024",
          head: "Chứng chỉ chuyên môn",
          subhead: "Khóa học phát triển kỹ năng nghề nghiệp",
          desc: "Hoàn thành chương trình thực hành và dự án cuối khóa.",
        },
        createId,
      ),
      createSection(
        "activities",
        locale,
        {
          timeStart: "2022",
          timeEnd: "2024",
          head: "Câu lạc bộ Công nghệ và Sáng tạo",
          subhead: "Thành viên ban tổ chức",
          desc: "Phối hợp tổ chức các buổi chia sẻ chuyên môn, hướng dẫn thành viên mới và tham gia dự án phục vụ cộng đồng.",
        },
        createId,
      ),
    );
    if (templateId === "modern-1")
      sections.splice(3, 0, createSection("custom", locale, {}, createId));
    if (templateId === "modern-2") {
      const index = sections.findIndex((node) => node.attrs?.kind === "activities");
      const activities = sections.splice(index, 1)[0];
      sections.splice(
        sections.findIndex((node) => node.attrs?.kind === "experience"),
        0,
        activities,
      );
    }
  }
  if (templateId === "modern-5") populateWarmTemplate(content);
  const result = applyTemplateLayout(content);
  for (const column of result.content ?? [])
    for (const block of column.content ?? [])
      if (block.type === "cvAvatar") block.attrs!.frame!.widthPercent = 100;
  return result;
}
