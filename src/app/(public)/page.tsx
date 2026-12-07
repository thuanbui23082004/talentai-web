import type { Metadata } from "next";
import { HomeHero } from "@/components/home/home-hero";
import { HomeAiMatching } from "@/components/home/home-ai-matching";
import {
    HomeCvBanner,
    HomeIndustries,
    HomeOpportunityBanner,
} from "@/components/home/home-discovery";
import { HomeCompanyList } from "@/features/companies";
import { HomeNews } from "@/components/home/home-news";
import { HomeJobCollections } from "@/features/jobs";
import { loadHomePage } from "@/server/bff/public/home";
import { RegistrationNotice } from "@/features/auth";

export const metadata: Metadata = {
    title: "TalentAI – Tìm đúng việc, chạm đến tương lai",
    description:
        "Khám phá việc làm, ngành nghề và doanh nghiệp cùng TalentAI. Kết nối nhân tài với cơ hội, mở lối cho hành trình sự nghiệp của bạn.",
};
export const dynamic = "force-dynamic";

export default async function PublicPage() {
    const { content, initialJobs, initialHotJobs, initialCompanies } =
        await loadHomePage();
    return (
        <main>
            <RegistrationNotice />
            <HomeHero statistics={content.statistics} />
            <div className="space-y-12 pt-10 pb-12 sm:space-y-16 sm:pt-14 sm:pb-16">
                <HomeJobCollections
                    initialJobs={initialJobs}
                    initialHotJobs={initialHotJobs}
                />
                <div className="ui-container space-y-12 sm:space-y-16">
                    <HomeOpportunityBanner />
                    <HomeIndustries categories={content.categories} />
                </div>
            </div>
            <div id="home-lower-content" className="bg-card">
                <div className="ui-container space-y-12 pb-10 sm:space-y-16 sm:pb-14">
                    <div className="pt-6 sm:pt-8">
                        <HomeCompanyList initialData={initialCompanies} />
                    </div>
                    <HomeAiMatching />
                    <HomeNews articles={content.articles} />
                    <HomeCvBanner />
                </div>
            </div>
        </main>
    );
}
