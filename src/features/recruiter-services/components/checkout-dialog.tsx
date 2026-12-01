"use client";
import { ActionFeedback } from '@/components/shared/action-feedback';

import Link from "next/link";
import { useState } from "react";
import { Clock3, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal, ModalContent } from "@/components/ui/modal";
import { RadioGroup } from "@/components/ui/radio-group";
import { formatVND } from "@/lib/utils";
import { useCheckout } from "../hooks/use-checkout";
import { readCheckoutAttempt } from "../checkout-storage";
import { planPrice } from "../plan-presentation";
import { useSubscriptionPlans } from "../hooks/use-subscription-plans";
import { useCurrentSubscription } from "../hooks/use-current-subscription";
import { getPlanAccess } from "../plan-access";
import { paymentProviderLabels } from "../payment-presentation";
import type { PaymentMethod, SubscriptionPlan } from "../types";

export function CheckoutDialog({
    plan,
    onClose,
}: {
    plan: SubscriptionPlan;
    onClose: () => void;
}) {
    const [method, setMethod] = useState<PaymentMethod>(() => {
        const attempt = readCheckoutAttempt();
        return attempt?.planId === plan.id ? attempt.method : "BANK";
    });
    const checkout = useCheckout();
    const plans = useSubscriptionPlans();
    const current = useCurrentSubscription();
    const previous = checkout.previousAttempt;
    const previousPlan = previous
        ? plans.data?.find((item) => item.id === previous.planId)
        : undefined;
    const canRegister = !current.isPending && !current.isError && getPlanAccess(plan, current.data) === 'available';
    const canResumePrevious = Boolean(previous?.orderId) || Boolean(previousPlan && !current.isPending && !current.isError && getPlanAccess(previousPlan, current.data) === 'available');
    const selectedAccess = getPlanAccess(previousPlan ?? plan, current.data);
    const blockedMessage = current.isError ? 'Chưa thể kiểm tra gói đang sử dụng. Vui lòng tải lại thông tin trước khi đăng ký.' : selectedAccess === 'current' ? 'Bạn đang sử dụng gói này. Chỉ có thể đăng ký nâng cấp lên gói cao hơn.' : selectedAccess === 'lower' ? 'Gói này thấp hơn gói đang sử dụng nên không thể đăng ký khi gói hiện tại còn hoạt động.' : 'Chưa xác định được quyền đăng ký gói này. Vui lòng tải lại thông tin gói.';
    const priceChanged =
        checkout.order &&
        (checkout.order.amount !== plan.price ||
            checkout.order.currency !== plan.currency);
    return (
        <Modal
            open
            onOpenChange={(open) => {
                if (!open && !checkout.pending) onClose();
            }}
        >
            <ModalContent
                title={
                    previous ? "Kiểm tra đăng ký trước" : "Xác nhận đăng ký gói"
                }
                description={
                    previous
                        ? "Kiểm tra đăng ký trước để tiếp tục hoặc chọn phương thức thanh toán khác."
                        : "Kiểm tra gói, giá và phương thức trước khi chuyển sang thanh toán."
                }
                footer={
                    <>
                        <Button
                            variant="outline"
                            disabled={checkout.pending}
                            onClick={onClose}
                        >
                            Quay lại
                        </Button>
                        {previous ? (
                            <Button
                                disabled={!canResumePrevious}
                                loading={
                                    checkout.pending ||
                                    checkout.checkingPrevious
                                }
                                onClick={() => { if (canResumePrevious) void checkout.resumePrevious(); }}
                            >
                                {checkout.checkingPrevious
                                    ? "Đang kiểm tra…"
                                    : previous.orderId
                                      ? "Xem giao dịch trước"
                                      : "Tiếp tục đăng ký trước"}
                            </Button>
                        ) : priceChanged ? (
                            <Button
                                disabled={!canRegister}
                                loading={checkout.pending}
                                onClick={() => { if (canRegister) checkout.proceed(); }}
                            >
                                Đồng ý giá mới và thanh toán
                            </Button>
                        ) : (
                            <Button
                                disabled={!canRegister}
                                loading={checkout.pending}
                                onClick={() => { if (canRegister) void checkout.submit(plan, method); }}
                            >
                                {checkout.pending
                                    ? "Đang tạo giao dịch…"
                                    : "Xác nhận và thanh toán"}
                            </Button>
                        )}
                    </>
                }
            >
                {!current.isPending && ((!previous && !canRegister) || (previous && !plans.isPending && !canResumePrevious)) && <div role="alert" className="mb-4 space-y-2 rounded-xl border border-border bg-secondary p-4 text-sm"><p>{blockedMessage}</p>{current.isError && <Button variant="outline" size="sm" onClick={() => void current.refetch()}>Tải lại thông tin gói</Button>}</div>}
                {previous && (
                    <section
                        role="status"
                        aria-label="Đăng ký cần xử lý"
                        className="mb-5 rounded-xl border border-primary/20 bg-secondary/50 p-4 text-sm"
                    >
                        <div className="flex items-start gap-3">
                            <Clock3
                                size={20}
                                className="mt-0.5 shrink-0 text-primary"
                                aria-hidden="true"
                            />
                            <div className="min-w-0 space-y-2">
                                <h3 className="font-semibold">
                                    {checkout.checkingPrevious
                                        ? "Đang kiểm tra trạng thái đơn…"
                                        : "Thông tin đăng ký trước"}
                                </h3>
                                <p className="leading-relaxed">
                                    {previousPlan?.name ??
                                        "Gói dịch vụ đã chọn trước"}{" "}
                                    ·{" "}
                                    {previous.method === "BANK"
                                        ? "VietQR / Chuyển khoản"
                                        : paymentProviderLabels[
                                              previous.method
                                          ]}
                                </p>
                                <p className="text-muted-foreground leading-relaxed">
                                    {previous.orderId
                                        ? "Bấm “Xem giao dịch trước” để kiểm tra trạng thái, tiếp tục thanh toán hoặc hủy đơn chưa thanh toán."
                                        : "Bấm “Tiếp tục đăng ký trước” để tìm lại đơn theo gói và phương thức ở trên. Bạn sẽ được xem trạng thái và số tiền trước khi thanh toán."}
                                </p>
                                <p className="text-muted-foreground leading-relaxed">
                                    Muốn đổi gói hoặc phương thức? Hãy xử lý đơn
                                    trước, rồi quay lại chọn đăng ký mới.
                                </p>
                                <Link
                                    className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4"
                                    href="/recruiter/payment-history"
                                >
                                    Xem lịch sử thanh toán
                                </Link>
                            </div>
                        </div>
                    </section>
                )}
                <div hidden={Boolean(previous)}>
                    <dl className="mb-6 space-y-3 rounded-xl border border-border bg-secondary/40 p-4 text-sm">
                        <div className="flex justify-between gap-4">
                            <dt>Gói dịch vụ</dt>
                            <dd className="text-right font-semibold">
                                {plan.name}
                            </dd>
                        </div>
                        <div className="flex justify-between gap-4">
                            <dt>Thời hạn</dt>
                            <dd>{plan.durationDays} ngày</dd>
                        </div>
                        <div className="flex flex-wrap justify-between gap-3 border-t border-border pt-3">
                            <dt>Tổng thanh toán</dt>
                            <dd className="text-lg font-bold text-primary">
                                {planPrice(plan)}
                            </dd>
                        </div>
                    </dl>
                    <RadioGroup
                        label="Phương thức thanh toán"
                        value={method}
                        disabled={
                            checkout.pending ||
                            Boolean(checkout.order) ||
                            Boolean(previous)
                        }
                        onValueChange={(value) => {
                            if (
                                value === "BANK" ||
                                value === "MOMO" ||
                                value === "ZALOPAY"
                            )
                                setMethod(value);
                        }}
                        className="[&_label]:min-h-11 [&_label]:rounded-lg [&_label]:border [&_label]:border-border [&_label]:p-3"
                        options={[
                            {
                                value: "BANK",
                                label: "VietQR / Chuyển khoản ngân hàng",
                                description: "Phương thức mặc định",
                            },
                            { value: "MOMO", label: "MoMo" },
                            { value: "ZALOPAY", label: "ZaloPay" },
                        ]}
                    />
                    <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                        <ShieldCheck
                            size={18}
                            className="shrink-0 text-primary"
                            aria-hidden="true"
                        />
                        Gói được kích hoạt sau khi hệ thống xác nhận thanh toán
                        thành công.
                    </p>
                </div>
                {priceChanged && (
                    <p
                        role="alert"
                        className="mt-4 rounded-xl border border-border bg-secondary p-4 text-sm"
                    >
                        Giá do hệ thống xác nhận đã thay đổi:{" "}
                        <strong>
                            {checkout.order?.currency === "VND"
                                ? formatVND(checkout.order.amount)
                                : `${checkout.order?.amount} ${checkout.order?.currency}`}
                        </strong>
                        . Vui lòng xác nhận giá mới để tiếp tục.
                    </p>
                )}
                {checkout.error && (
                    <div
                        className="mt-4 space-y-2 text-sm"
                    >
                        <ActionFeedback variant="error" title={checkout.error} />
                        {readCheckoutAttempt()?.orderId && (
                            <Link
                                className="inline-flex min-h-11 items-center underline"
                                href={`/recruiter/billing/result?orderId=${readCheckoutAttempt()?.orderId}`}
                            >
                                Mở giao dịch đang có
                            </Link>
                        )}
                        <Link
                            className="flex min-h-11 items-center font-medium text-primary underline underline-offset-4"
                            href="/recruiter/help"
                        >
                            Cần trợ giúp? Liên hệ hỗ trợ
                        </Link>
                    </div>
                )}
            </ModalContent>
        </Modal>
    );
}
