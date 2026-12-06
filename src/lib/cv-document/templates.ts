import type { components } from "@/lib/api/generated/schema";

type CvDesign = components["schemas"]["CvEditorDesign"];
type CvLayout = components["schemas"]["CvEditorLayout"];

/** Presentation defaults only. All templates share the same document and editor. */
export const CV_TEMPLATES = [
  {
    id: "modern-1",
    name: "Chuyên nghiệp tối",
    description: "Cột trái tối, điểm nhấn cam và tiêu đề có đường kẻ.",
    accentColor: "#FF9100",
    mode: "two-column",
    leftWidthPercent: 34,
    top: [],
    left: ["avatar", "card", "basics", "skills", "awards", "languages"],
  },
  {
    id: "modern-2",
    name: "Thanh lịch",
    description: "Ảnh tròn, thông tin gọn và tiêu đề trên dải nền xám.",
    accentColor: "#19354A",
    mode: "one-column",
    leftWidthPercent: 35,
    top: [],
    left: [],
  },
  {
    id: "modern-3",
    name: "Xanh ngọc",
    description: "Phần giới thiệu xanh ngọc, ảnh bên phải, nội dung hai cột.",
    accentColor: "#64AEBE",
    mode: "two-column",
    leftWidthPercent: 60,
    top: ["card", "avatar", "summary", "basics"],
    left: ["education", "experience", "projects", "activities"],
  },
  {
    id: "modern-4",
    name: "Chuyên nghiệp",
    description: "Ảnh bên trái, giới thiệu nền sáng và khối học vấn xanh than.",
    accentColor: "#203040",
    mode: "two-column",
    leftWidthPercent: 66,
    top: ["avatar", "card", "summary"],
    left: ["education", "experience", "projects", "activities"],
  },
  {
    id: "modern-5",
    name: "Ấm áp & nổi bật",
    description: "Danh thiếp nền xám, nội dung nền kem và cột phải tối với điểm nhấn cam.",
    accentColor: "#F39800",
    mode: "two-column",
    leftWidthPercent: 66,
    top: ["card"],
    left: ["summary", "education", "experience", "projects", "activities", "custom"],
  },
  {
    id: "modern-6",
    name: "Xanh dịu",
    description: "Phong cách nhẹ nhàng với phần danh thiếp xanh dịu.",
    accentColor: "#6525C5",
    mode: "one-column",
    leftWidthPercent: 35,
    top: [],
    left: [],
  },
] satisfies {
  id: string;
  name: string;
  description: string;
  accentColor: string;
  mode: CvLayout["mode"];
  leftWidthPercent: number;
  top: string[];
  left: string[];
}[];

export function cvTemplate(templateId: string) {
  return (
    CV_TEMPLATES.find((template) => template.id === templateId) ?? CV_TEMPLATES[4]
  );
}

export function templateDesign(templateId: string): CvDesign {
  return {
    fontFamily: "Inter",
    fontSizePx: 13,
    lineHeight: 1.5,
    accentColor: cvTemplate(templateId).accentColor,
    sectionSpacingPx: 24,
  };
}
