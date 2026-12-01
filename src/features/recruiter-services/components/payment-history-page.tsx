"use client";
import { PageTitle, PageDescription } from "@/components/shared/page-heading";

import Link from "next/link";
import {
    ArrowLeft,
    ArrowRight,
    CalendarDays,
    CheckCircle2,
    CircleX,
    Clock3,
    CreditCard,
    Crown,
    Layers3,
    ReceiptText,
    RefreshCw,
    RotateCcw,
    Star,
    Ticket,
    Wallet,
    Zap,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/shared/empty-state";
import { ServiceFrame } from "./service-frame";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { FeedbackState } from "@/components/shared/feedback-state";
import { formatDate, formatVND } from "@/lib/utils";
import { usePaymentHistory } from "../hooks/use-payment-history";
import { useSubscriptionPlans } from "../hooks/use-subscription-plans";
import {
    paymentHistoryStates,
    paymentProviderLabels,
} from "../payment-presentation";
import type { SubscriptionOrderState } from "../types";
import "./payment-history.css";

export function PaymentHistoryPage({
    page = 1,
    status,
}: {
    page?: number;
    status?: SubscriptionOrderState;
}) {
    const t = useTranslations("RecruiterServices");
    const router = useRouter();
    const query = usePaymentHistory({ page, pageSize: 10, status });
    const plans = useSubscriptionPlans();
    const go = (nextPage: number, nextStatus = status) => {
        const params = new URLSearchParams();
        if (nextPage > 1) params.set("page", String(nextPage));
        if (nextStatus) params.set("status", nextStatus);
        router.push(
            `/recruiter/payment-history${params.size ? `?${params}` : ""}`,
            { scroll: false },
        );
    };
    const reset = () =>
        router.push("/recruiter/payment-history", { scroll: false });

    return (
        <div className="payment-history-portal">
            <ServiceFrame active="payment-history">
                <header className="history-heading">
                    <div>
                        <PageTitle>{t("paymentHistoryTitle")}</PageTitle>
                        <PageDescription>{t("paymentHistorySubtitle")}</PageDescription>
                    </div>
                    <div className="history-receipt-art" aria-hidden="true">
                        <ReceiptText />
                        <span>
                            <CheckCircle2 />
                        </span>
                    </div>
                </header>
                <section
                    aria-label={t("paymentHistoryTitle")}
                    className="space-y-5"
                >
                    <div className="history-filters">
                        <div className="history-status-filter">
                            <label id="payment-status-label">
                                Trạng thái thanh toán
                            </label>
                            <div className="history-select">
                                <Layers3 size={20} aria-hidden="true" />
                                <Select
                                    aria-labelledby="payment-status-label"
                                    value={status ?? "ALL"}
                                    options={[
                                        {
                                            value: "ALL",
                                            label: "Tất cả trạng thái",
                                        },
                                        ...Object.entries(
                                            paymentHistoryStates,
                                        ).map(([value, label]) => ({
                                            value,
                                            label,
                                        })),
                                    ]}
                                    onValueChange={(value) => {
                                        if (value === "ALL") reset();
                                        else if (
                                            value &&
                                            Object.hasOwn(
                                                paymentHistoryStates,
                                                value,
                                            )
                                        )
                                            go(
                                                1,
                                                value as SubscriptionOrderState,
                                            );
                                    }}
                                />
                            </div>
                        </div>
                        <Button
                            className="history-refresh"
                            variant="outline"
                            loading={query.isFetching}
                            onClick={() => void query.refetch()}
                        >
                            <RefreshCw size={18} aria-hidden="true" />
                            Làm mới
                        </Button>
                    </div>
                    {query.isPending ? (
                        <div
                            role="status"
                            aria-label="Đang tải lịch sử thanh toán"
                            className="space-y-3"
                        >
                            {[1, 2, 3].map((key) => (
                                <Skeleton
                                    key={key}
                                    className="h-32 rounded-xl"
                                />
                            ))}
                        </div>
                    ) : query.isError ? (
                        <FeedbackState
                            kind="error"
                            title="Không thể tải lịch sử thanh toán"
                            description="Vui lòng kiểm tra phiên đăng nhập hoặc thử lại để xem giao dịch mới nhất."
                            action={
                                <Button
                                    variant="outline"
                                    onClick={() => void query.refetch()}
                                >
                                    Thử lại
                                </Button>
                            }
                        />
                    ) : !query.data?.items.length ? (
                        <EmptyState
                            headingAs="h2"
                            icon={<ReceiptText aria-hidden="true" />}
                            title={
                                status || page > 1
                                    ? "Không có giao dịch phù hợp"
                                    : "Chưa có giao dịch thanh toán"
                            }
                            description={
                                status || page > 1
                                    ? "Thử chọn trạng thái khác hoặc quay về trang đầu."
                                    : "Các đơn hàng của bạn sẽ xuất hiện tại đây sau khi đăng ký gói."
                            }
                            action={
                                status || page > 1 ? (
                                    <Button variant="outline" onClick={reset}>
                                        Xem tất cả giao dịch
                                    </Button>
                                ) : (
                                    <Link
                                        className="service-primary-link"
                                        href="/recruiter/pricing"
                                    >
                                        {t("paymentHistoryExplorePlans")}
                                        <ArrowRight
                                            size={16}
                                            aria-hidden="true"
                                        />
                                    </Link>
                                )
                            }
                        />
                    ) : (
                        <>
                            <div className="history-list-heading">
                                <p role="status">
                                    <strong>
                                        {query.data.meta.totalItems}
                                    </strong>{" "}
                                    giao dịch
                                    {status
                                        ? ` · ${paymentHistoryStates[status]}`
                                        : ""}
                                </p>
                                <nav
                                    className="history-pagination"
                                    aria-label="Phân trang"
                                >
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        aria-label="Trang trước"
                                        disabled={query.isFetching || page <= 1}
                                        onClick={() => go(page - 1)}
                                    >
                                        <ArrowLeft aria-hidden="true" />
                                    </Button>
                                    <span aria-live="polite">
                                        Trang <strong>{page}</strong> /{" "}
                                        {query.data.meta.totalPages}
                                    </span>
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        aria-label="Trang sau"
                                        disabled={
                                            query.isFetching ||
                                            page >= query.data.meta.totalPages
                                        }
                                        onClick={() => go(page + 1)}
                                    >
                                        <ArrowRight aria-hidden="true" />
                                    </Button>
                                </nav>
                            </div>
                            <ul
                                className="history-order-list"
                                aria-label="Danh sách giao dịch"
                            >
                                {query.data.items.map((order) => {
                                    const plan = plans.data?.find(
                                        (plan) => plan.id === order.itemId,
                                    );
                                    const name =
                                        plan?.name ||
                                        order.description?.trim() ||
                                        (order.itemType === "SUBSCRIPTION"
                                            ? "Đăng ký gói dịch vụ"
                                            : order.itemType === "JOB_BOOST"
                                              ? "Đẩy tin tuyển dụng"
                                              : "Lượt xem hồ sơ");
                                    const StatusIcon =
                                        order.status === "PAID"
                                            ? CheckCircle2
                                            : order.status === "PENDING" ||
                                                order.status === "CREATED"
                                              ? Clock3
                                              : order.status === "REFUNDED"
                                                ? RotateCcw
                                                : CircleX;
                                    const isPro =
                                        order.itemType === "SUBSCRIPTION" &&
                                        plan?.code === "PRO";
                                    const PlanIcon = isPro
                                        ? Crown
                                        : order.itemType === "SUBSCRIPTION"
                                          ? Zap
                                          : ReceiptText;
                                    return (
                                        <li key={order.orderId}>
                                            <article
                                                className={`history-order${isPro ? " history-order-pro" : ""}`}
                                            >
                                                {isPro && (
                                                    <span
                                                        className="history-pro-corner"
                                                        aria-hidden="true"
                                                    >
                                                        <Star />
                                                    </span>
                                                )}
                                                <div className="history-order-plan">
                                                    <span className="history-plan-icon">
                                                        <PlanIcon aria-hidden="true" />
                                                    </span>
                                                    <div>
                                                        <p>
                                                            {order.itemType ===
                                                            "SUBSCRIPTION"
                                                                ? "Gói dịch vụ tuyển dụng"
                                                                : "Giao dịch dịch vụ"}
                                                        </p>
                                                        <h2>{name}</h2>
                                                        {order.itemType ===
                                                            "SUBSCRIPTION" &&
                                                            plan && (
                                                                <span className="history-plan-code">
                                                                    {plan.code}
                                                                </span>
                                                            )}
                                                    </div>
                                                </div>
                                                <div className="history-order-details">
                                                    <dl className="history-order-meta">
                                                        <div>
                                                            <dt>
                                                                <Ticket aria-hidden="true" />
                                                                Mã đơn
                                                            </dt>
                                                            <dd>
                                                                {order.orderCode ??
                                                                    order.orderId}
                                                            </dd>
                                                        </div>
                                                        <div>
                                                            <dt>
                                                                <CalendarDays aria-hidden="true" />
                                                                Ngày tạo
                                                            </dt>
                                                            <dd>
                                                                {order.createdAt
                                                                    ? formatDate(
                                                                          order.createdAt,
                                                                      )
                                                                    : "Chưa có ngày tạo"}
                                                            </dd>
                                                        </div>
                                                        <div>
                                                            <dt>
                                                                <CreditCard aria-hidden="true" />
                                                                Phương thức
                                                            </dt>
                                                            <dd>
                                                                {order.paymentProvider
                                                                    ? (paymentProviderLabels[
                                                                          order
                                                                              .paymentProvider
                                                                      ] ??
                                                                      "Cổng thanh toán khác")
                                                                    : "Chưa xác định"}
                                                            </dd>
                                                        </div>
                                                    </dl>
                                                    <Badge
                                                        variant={
                                                            order.status ===
                                                            "PAID"
                                                                ? "new"
                                                                : order.status ===
                                                                        "PENDING" ||
                                                                    order.status ===
                                                                        "CREATED"
                                                                  ? "hot"
                                                                  : "neutral"
                                                        }
                                                        className={`history-order-status${order.status === "FAILED" ? " history-status-failed" : ""}`}
                                                    >
                                                        <StatusIcon aria-hidden="true" />
                                                        {
                                                            paymentHistoryStates[
                                                                order.status
                                                            ]
                                                        }
                                                    </Badge>
                                                </div>
                                                <div className="history-order-amount">
                                                    <div>
                                                        <p>Số tiền giao dịch</p>
                                                        <strong>
                                                            {order.currency ===
                                                            "VND"
                                                                ? formatVND(
                                                                      order.amount,
                                                                  )
                                                                : `${order.amount} ${order.currency}`}
                                                        </strong>
                                                    </div>
                                                    {order.itemType ===
                                                        "SUBSCRIPTION" && (
                                                        <Link
                                                            className="history-view-order"
                                                            href={`/recruiter/billing/result?orderId=${order.orderId}`}
                                                        >
                                                            Xem giao dịch
                                                            <ArrowRight
                                                                size={16}
                                                                aria-hidden="true"
                                                            />
                                                        </Link>
                                                    )}
                                                </div>
                                            </article>
                                        </li>
                                    );
                                })}
                            </ul>
                        </>
                    )}
                </section>
            </ServiceFrame>
        </div>
    );
}
