import type { HomeContent } from "@/lib/home-content";

/** Design preview content. Counts, and companies are illustrative, not live platform metrics. */
export const homeContent: HomeContent = {
    statistics: { jobs: "25,850", candidates: "10,250", companies: "18,400" },
    categories: [
        { name: "Thiết kế", query: "Thiết kế", count: 235, icon: "design" },
        { name: "Kinh doanh", query: "Kinh doanh", count: 756, icon: "sales" },
        { name: "Marketing", query: "Marketing", count: 140, icon: "marketing" },
        { name: "Tài chính", query: "Tài chính", count: 325, icon: "finance" },
        { name: "Công nghệ", query: "JavaScript", count: 436, icon: "technology" },
        { name: "Kỹ thuật", query: "Kỹ thuật", count: 542, icon: "engineering" },
        { name: "Vận hành", query: "Vận hành", count: 211, icon: "business" },
        { name: "Nhân sự", query: "Tuyển dụng", count: 346, icon: "people" },
    ],
    companies: [
        { id: "20000000-0000-4000-8000-000000000001", name: "Sao Việt", wordmark: "SAO VIỆT", count: 1 },
        { id: "20000000-0000-4000-8000-000000000002", name: "An Bình", wordmark: "AN BÌNH", count: 1 },
        { id: "20000000-0000-4000-8000-000000000004", name: "TechNova", wordmark: "technova", count: 1 },
        { id: "20000000-0000-4000-8000-000000000005", name: "Mây Việt", wordmark: "MÂY VIỆT", count: 1 },
        { id: "20000000-0000-4000-8000-000000000003", name: "Bình Minh", wordmark: "BÌNH MINH", count: 1 },
        { id: "20000000-0000-4000-8000-000000000006", name: "GreenSoft", wordmark: "greensoft", count: 1 },
        { id: "20000000-0000-4000-8000-000000000007", name: "Hòa Phát", wordmark: "HÒA PHÁT", count: 1 },
        { id: "20000000-0000-4000-8000-000000000008", name: "Minh Anh", wordmark: "MINH ANH", count: 1 },
    ],
};
