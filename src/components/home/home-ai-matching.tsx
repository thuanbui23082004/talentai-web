import Image from "next/image";
import Link from "next/link";
import {
    ArrowRight,
    Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CandidateAction } from "@/features/auth";
import { HomeAiOrbit } from "./home-ai-orbit";
import { HomeAiInsightArt } from "./home-ai-insight-art";
import "./home-ai-matching.css";

const MATCHING_INSIGHTS = [
    { label: "Mức độ phù hợp", kind: "match" },
    { label: "Kỹ năng phù hợp", kind: "skills" },
    { label: "Kỹ năng cần bổ sung", kind: "gaps" },
    { label: "Điểm mạnh nổi bật", kind: "strength" },
    { label: "Điểm cần cải thiện", kind: "growth" },
    { label: "Giải thích từ AI", kind: "explain" },
] as const;

/** Decorative vector skyline: three faces, fading toward the ground. */
function FloatingCity() {
    return (
        <svg className="home-ai-city" viewBox="0 0 1000 460" fill="none" aria-hidden="true">
            <defs>
                <linearGradient id="home-ai-city-left" x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="var(--home-ai-city-light)" />
                    <stop offset="1" stopColor="var(--card)" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="home-ai-city-right" x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="var(--home-ai-city-shade)" />
                    <stop offset="1" stopColor="var(--card)" stopOpacity="0" />
                </linearGradient>
            </defs>
            <g>
                <path d="m140 145 90 50v235l-90-50z" fill="url(#home-ai-city-left)" />
                <path d="m230 195 90-50v235l-90 50z" fill="url(#home-ai-city-right)" />
                <path d="m140 145 90-50 90 50-90 50z" fill="var(--home-ai-city-roof)" />
                <path d="m163 114 21 12v52l-21-12z" fill="var(--home-ai-city-light)" />
                <path d="m184 126 21-12v52l-21 12z" fill="var(--card)" />
                <path d="m163 114 21-12 21 12-21 12z" fill="var(--home-ai-city-roof)" />
            </g>
            <g opacity="0.8">
                <path d="m710 104 57 33v200l-57-33z" fill="url(#home-ai-city-left)" />
                <path d="m767 137 57-33v200l-57 33z" fill="url(#home-ai-city-right)" />
                <path d="m710 104 57-33 57 33-57 33z" fill="var(--home-ai-city-roof)" />
            </g>
            <g opacity="0.65">
                <path d="m827 232 28 16v103l-28-16z" fill="url(#home-ai-city-left)" />
                <path d="m855 248 28-16v103l-28 16z" fill="url(#home-ai-city-right)" />
                <path d="m827 232 28-16 28 16-28 16z" fill="var(--home-ai-city-roof)" />
            </g>
            <g opacity="0.35">
                <path d="m350 66 26 15v95l-26-15z" fill="url(#home-ai-city-left)" />
                <path d="m376 81 26-15v95l-26 15z" fill="url(#home-ai-city-right)" />
                <path d="m350 66 26-15 26 15-26 15z" fill="var(--home-ai-city-roof)" />
            </g>
        </svg>
    );
}

export function HomeAiMatching() {
    return (
        <section id="ai-matching" aria-labelledby="home-ai-title" className="home-ai-section">
            <HomeAiOrbit>
                <div className="home-ai-atmosphere" aria-hidden="true" />
                <div className="home-ai-orbit-path" aria-hidden="true" />
                <FloatingCity />
                <div className="home-ai-mascot" aria-hidden="true">
                    <div className="home-ai-mascot-float">
                        <Image
                            src="/images/home/ai-cv-mascot.webp"
                            width={720}
                            height={719}
                            sizes="(max-width: 639px) 220px, (max-width: 1023px) 260px, 310px"
                            alt=""
                            className="home-ai-mascot-image"
                        />
                        <Sparkles className="home-ai-lens-glint" />
                    </div>
                </div>
                <ul className="home-ai-insights" aria-label="Những thông tin khi đối sánh CV với công việc">
                    {MATCHING_INSIGHTS.map(({ label, kind }) => (
                        <li key={label} className="home-ai-insight" data-orbit-card>
                            <div className="home-ai-insight-surface">
                                <span className="home-ai-insight-art"><HomeAiInsightArt kind={kind} /></span>
                                <span className="home-ai-insight-label">{label}</span>
                            </div>
                        </li>
                    ))}
                </ul>
                <div className="home-ai-copy">
                    <h2 id="home-ai-title" className="home-ai-title">
                        <span>Đối sánh CV thông minh</span>
                        <span className="home-ai-title-brand">
                            cùng
                            <span className="home-ai-brand-logo">
                                <Image
                                    src="/logo/image 1.png"
                                    width={490}
                                    height={490}
                                    sizes="(max-width: 639px) 220px, 250px"
                                    alt="TalentAI"
                                />
                            </span>
                        </span>
                    </h2>
                    <CandidateAction>
                        <Button nativeButton={false} role="link" render={<Link href="/candidate/matching" prefetch={false} />} className="home-ai-cta">
                            Thử đối sánh CV–JD <ArrowRight aria-hidden="true" />
                        </Button>
                    </CandidateAction>
                </div>
            </HomeAiOrbit>
        </section>
    );
}
