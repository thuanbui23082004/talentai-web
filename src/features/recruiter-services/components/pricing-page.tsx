"use client";
import { PageTitle, PageDescription } from "@/components/shared/page-heading";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
    ArrowRight,
    CalendarDays,
    ChartNoAxesColumnIncreasing,
    Check,
    Crown,
    Headset,
    RefreshCw,
    Search,
    ShieldCheck,
    Sprout,
    Star,
    UserRound,
    Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { FeedbackState } from "@/components/shared/feedback-state";
import { useSubscriptionPlans } from "../hooks/use-subscription-plans";
import { useCurrentSubscription } from "../hooks/use-current-subscription";
import { formatDate } from "@/lib/utils";
import {
    planFeatureLabel,
    planFeatureValue,
    planPrice,
} from "../plan-presentation";
import { ServiceFrame } from "./service-frame";
import { CheckoutDialog } from "./checkout-dialog";
import { CheckoutResume } from "./checkout-resume";
import { PlanEnrollmentAction } from "./plan-enrollment-action";
import { PlanBenefitsPanel } from "./plan-benefits-panel";
import { getPlanAccess } from "../plan-access";
import type { SubscriptionPlan } from "../types";
import "./pricing-page.css";

function RecruitmentVisual() {
    return (
        <div className="pricing-visual-frame" aria-hidden="true">
          <div className="pricing-visual">
            <div className="pricing-laptop">
                <div className="pricing-profile">
                    <UserRound />
                    <div>
                        <i />
                        <i />
                        <i />
                    </div>
                    <span>
                        {Array.from({ length: 5 }, (_, index) => (
                            <Star key={index} />
                        ))}
                    </span>
                </div>
            </div>
            <div className="pricing-laptop-base" />
            <div className="pricing-mini-profile">
                <UserRound />
                <i />
                <i />
            </div>
            <div className="pricing-search">
                <UserRound />
                <Search />
            </div>
            <div className="pricing-chart">
                <ChartNoAxesColumnIncreasing />
            </div>
          </div>
        </div>
    );
}

export function PricingPage() {
    const t = useTranslations("RecruiterServices");
    const query = useSubscriptionPlans();
    const current = useCurrentSubscription();
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [checkoutPlan, setCheckoutPlan] = useState<SubscriptionPlan>();
    const benefitsRef = useRef<HTMLElement>(null);
    const plans = query.data ?? [];
    const selectedPlan = plans.find((plan) => plan.id === selectedId);
    const checkoutUnavailable = current.isPending || current.isError;
    function openCheckout(plan: SubscriptionPlan) {
        if (!checkoutUnavailable && getPlanAccess(plan, current.data) === 'available') setCheckoutPlan(plan);
    }

    useEffect(() => {
        if (!selectedId) return;
        benefitsRef.current?.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
                .matches
                ? "auto"
                : "smooth",
            block: "start",
        });
    }, [selectedId]);

    return (
        <ServiceFrame active="pricing">
            <div className="pricing-page">
                <header className="pricing-heading">
                    <div>
                        <PageTitle>
                            <span className="pricing-title-accent">Chọn gói phù hợp với doanh nghiệp</span>
                        </PageTitle>
                        <PageDescription>
                            So sánh giá, thời hạn và quyền lợi theo nhu cầu
                            tuyển dụng của doanh nghiệp.
                        </PageDescription>
                    </div>
                    <RecruitmentVisual />
                </header>

                <CheckoutResume plans={plans} onResume={setCheckoutPlan} />
                {query.isPending ? (
                    <div
                        className="service-plans-grid"
                        role="status"
                        aria-label="Đang tải các gói dịch vụ"
                    >
                        {[1, 2, 3].map((key) => (
                            <Skeleton key={key} className="h-96 rounded-2xl" />
                        ))}
                    </div>
                ) : query.isError ? (
                    <FeedbackState
                        kind="error"
                        title="Không thể tải các gói dịch vụ"
                        description="Vui lòng thử lại để xem bảng giá mới nhất."
                        action={
                            <Button
                                variant="outline"
                                onClick={() => void query.refetch()}
                            >
                                Thử lại
                            </Button>
                        }
                    />
                ) : plans.length === 0 ? (
                    <EmptyState
                        title="Chưa có gói dịch vụ"
                        description="Các gói đang hoạt động sẽ được hiển thị tại đây."
                    />
                ) : (
                    <>
                        <div className="service-plans-grid">
                            {plans.map((plan) => (
                                <article
                                    className={`service-plan-card pricing-plan${plan.code === "PRO" ? " pricing-plan-pro" : ""}${selectedId === plan.id ? " is-selected" : ""}`}
                                    key={plan.id}
                                    data-plan-access={getPlanAccess(plan, current.data)}
                                >
                                    {plan.code === "PRO" && (
                                        <span className="pricing-recommended">
                                            <Crown
                                                size={19}
                                                aria-hidden="true"
                                            />
                                            Được khuyên dùng
                                        </span>
                                    )}
                                    <div className="pricing-plan-heading">
                                        <span
                                            className="pricing-plan-icon"
                                            aria-hidden="true"
                                        >
                                            {plan.price === 0 ? (
                                                <Sprout />
                                            ) : plan.code === "PRO" ? (
                                                <Crown />
                                            ) : (
                                                <Zap />
                                            )}
                                        </span>
                                        <div className="pricing-plan-intro">
                                            <div className="pricing-plan-title">
                                                <h2>
                                                    {plan.name.replace(
                                                        /\s*\([^)]*\)$/,
                                                        "",
                                                    )}
                                                </h2>
                                                <span className="pricing-plan-badge">
                                                    {plan.code === "BASIC" ? (
                                                        <>
                                                            <Star
                                                                size={13}
                                                                aria-hidden="true"
                                                            />
                                                            Phổ biến
                                                        </>
                                                    ) : (
                                                        plan.code
                                                    )}
                                                </span>
                                            </div>
                                            <p className="service-plan-description">
                                                {plan.description}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="service-plan-price">
                                        <strong>{planPrice(plan)}</strong>
                                        <span>
                                            <CalendarDays
                                                size={21}
                                                aria-hidden="true"
                                            />
                                            Thời hạn {plan.durationDays} ngày
                                        </span>
                                    </div>
                                    <ul>
                                        {Object.entries(plan.features).map(
                                            ([key, value]) => (
                                                <li key={key}>
                                                    <span className="pricing-feature-check">
                                                        <Check
                                                            size={16}
                                                            aria-hidden="true"
                                                        />
                                                    </span>
                                                    <span>
                                                        {planFeatureLabel(key)}:{" "}
                                                        <strong className="font-semibold">
                                                            {planFeatureValue(
                                                                key,
                                                                value,
                                                            )}
                                                        </strong>
                                                    </span>
                                                </li>
                                            ),
                                        )}
                                    </ul>
                                    <div className="pricing-plan-actions">
                                        <Button
                                            className="pricing-benefits-button"
                                            variant="outline"
                                            onClick={() =>
                                                setSelectedId(
                                                    selectedId === plan.id
                                                        ? null
                                                        : plan.id,
                                                )
                                            }
                                            aria-expanded={
                                                selectedId === plan.id
                                            }
                                            aria-controls={
                                                selectedId === plan.id
                                                    ? "plan-benefits"
                                                    : undefined
                                            }
                                        >
                                            {t("viewBenefits")}
                                            {plan.code === "PRO" && (
                                                <ArrowRight aria-hidden="true" />
                                            )}
                                        </Button>
                                        <PlanEnrollmentAction plan={plan} subscription={current.data} unavailable={checkoutUnavailable} onCheckout={openCheckout} />
                                    </div>
                                </article>
                            ))}
                        </div>

                        <ul
                            className="pricing-assurances"
                            aria-label="Tiện ích dịch vụ"
                        >
                            <li>
                                <ShieldCheck aria-hidden="true" />
                                <span>Bảo mật &amp; an toàn dữ liệu</span>
                            </li>
                            <li>
                                <Zap aria-hidden="true" />
                                <span>Đối sánh CV bằng AI</span>
                            </li>
                            <li>
                                <Headset aria-hidden="true" />
                                <span>Hỗ trợ kỹ thuật nhanh chóng</span>
                            </li>
                            <li>
                                <RefreshCw aria-hidden="true" />
                                <span>Nâng cấp linh hoạt, dễ dàng</span>
                            </li>
                        </ul>

                        {selectedPlan && <PlanBenefitsPanel ref={benefitsRef} plan={selectedPlan} subscription={current.data} unavailable={checkoutUnavailable} onClose={() => setSelectedId(null)} onCheckout={openCheckout} />}
                    </>
                )}
                <section
                    className="pricing-current-plan"
                    aria-label="Gói dịch vụ hiện tại"
                    aria-live="polite"
                >
                    {current.isPending ? (
                        <Skeleton
                            className="h-8 w-full"
                            aria-label="Đang tải gói hiện tại"
                        />
                    ) : current.isError ? (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <p role="alert">
                                Chưa thể tải gói hiện tại. Vui lòng thử lại.
                            </p>
                            <Button
                                variant="outline"
                                onClick={() => void current.refetch()}
                            >
                                Tải lại gói hiện tại
                            </Button>
                        </div>
                    ) : (
                        <>
                            <p className="font-semibold">
                                {current.data?.status === "ACTIVE" &&
                                current.data.plan
                                    ? `Đang sử dụng: ${current.data.plan.name}`
                                    : "Bạn chưa có gói đang hoạt động"}
                            </p>
                            {current.data?.status === "ACTIVE" &&
                                current.data.expiresAt && (
                                    <p className="text-sm text-muted-foreground">
                                        Hiệu lực đến{" "}
                                        {formatDate(current.data.expiresAt)}
                                    </p>
                                )}
                        </>
                    )}
                </section>
                {checkoutPlan && (
                    <CheckoutDialog
                        plan={checkoutPlan}
                        onClose={() => setCheckoutPlan(undefined)}
                    />
                )}
            </div>
        </ServiceFrame>
    );
}
