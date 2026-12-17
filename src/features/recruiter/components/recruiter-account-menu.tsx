"use client";

import Link from "next/link";
import Image from "next/image";
import { useId, useState } from "react";
import {
    ArrowRight,
    Building2,
    ChevronDown,
    ContactRound,
    Gem,
    LogOut,
    ShieldAlert,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { NavigationDetails } from "@/components/shared/navigation-details";
import { useAccount } from "@/features/account";
import { LogoutButton } from "@/features/auth";
import { useCompany } from "@/features/company";
import { useCurrentSubscription } from "@/features/recruiter-services";
import { formatDate } from "@/lib/utils";

export function RecruiterAccountMenu() {
    const summaryId = useId();
    const t = useTranslations("Recruiter");
    const settings = useTranslations("Settings");
    const account = useAccount();
    const company = useCompany();
    const companyName = company.data?.name.trim();
    const name = companyName || t("account");
    const initials =
        companyName?.split(/\s+/)
            .slice(0, 2)
            .map((word) => word[0])
            .join("").toUpperCase() ?? "";
    const avatar = company.data?.logoUrl;
    const [failedLogo, setFailedLogo] = useState<string>();
    const current = useCurrentSubscription();
    const subscription = current.data;
    const activePlan =
        subscription?.status === "ACTIVE" ? subscription.plan : undefined;
    const inactiveLabel =
        subscription?.status === "EXPIRED"
            ? "Gói đã hết hạn"
            : subscription?.status === "CANCELLED"
              ? "Gói đã hủy"
              : "Chưa có gói hoạt động";
    const planLabel = current.isPending
        ? "Đang tải gói…"
        : current.isError
          ? "Chưa tải được gói"
          : (activePlan?.name ?? inactiveLabel);
    const planCode = subscription?.plan?.code?.trim().toUpperCase();
    const isStarterPlan = planCode === "FREE";
    const showPlanName = Boolean(
        activePlan && (planCode === "PRO" || planCode === "PREMIUM"),
    );
    let headerLabel: string | undefined = planLabel;
    if (!current.isPending && !current.isError) {
        if (isStarterPlan) {
            headerLabel = company.isPending
                ? t("verificationLoading")
                : company.isError
                  ? t("verificationLoadFailed")
                  : company.data?.verificationStatus === "verified"
                    ? undefined
                    : settings("companyStatuses.unverified");
        } else if (activePlan && !showPlanName) {
            headerLabel = undefined;
        }
    }

    return (
        <NavigationDetails className="recruiter-account-menu group relative">
            <summary
                role="button"
                className="recruiter-user min-h-11 cursor-pointer list-none [&::-webkit-details-marker]:hidden"
                aria-label={t("accountMenu")}
                aria-describedby={summaryId}
            >
                <span className="user-avatar" aria-hidden="true">
                    {avatar && avatar !== failedLogo &&
                    (/^https?:\/\//i.test(avatar) ||
                        /^\/(?!\/)/.test(avatar)) ? (
                        <Image
                            src={avatar}
                            width={36}
                            height={36}
                            alt=""
                            onError={() => setFailedLogo(avatar)}
                            unoptimized
                        />
                    ) : (
                        initials || <Building2 size={18} />
                    )}
                </span>
                <span id={summaryId} className="account-summary">
                    <strong title={name}>{name}</strong>
                    {headerLabel && (
                        <small
                            className="account-plan"
                            data-active={showPlanName && !current.isError}
                        >
                            {isStarterPlan && !current.isError ? (
                                <ShieldAlert size={12} aria-hidden="true" />
                            ) : (
                                <Gem size={12} aria-hidden="true" />
                            )}
                            <span>{headerLabel}</span>
                        </small>
                    )}
                </span>
                <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className="account-chevron shrink-0 group-open:rotate-180"
                />
            </summary>
            <nav
                aria-label={t("accountMenu")}
                className="absolute top-full right-0 z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-2 text-foreground shadow-float"
            >
                <div className="px-3 pt-2 pb-3">
                    <p className="break-words text-sm font-semibold">{name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        {account.data
                            ? settings(`roles.${account.data.role}`)
                            : t("account")}
                    </p>
                </div>
                <section
                    aria-label="Gói dịch vụ hiện tại"
                    className="mb-2 rounded-[20px] border border-primary/15 bg-linear-to-br from-secondary/50 to-secondary/80 p-3"
                >
                    <div className="flex items-center gap-3 py-1">
                        <div className="shrink-0 border-r border-primary/15 pr-3">
                            <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                                <Gem
                                    size={27}
                                    strokeWidth={1.8}
                                    aria-hidden="true"
                                />
                            </span>
                        </div>
                        <div className="min-w-0">
                            <p
                                className="break-words text-sm leading-snug font-semibold text-foreground"
                                role="status"
                            >
                                {planLabel}
                            </p>
                            {!current.isPending &&
                                !current.isError &&
                                activePlan &&
                                subscription?.expiresAt && (
                                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                        Hiệu lực đến{" "}
                                        {formatDate(subscription.expiresAt)}
                                    </p>
                                )}
                        </div>
                    </div>
                    {current.isError ? (
                        <button
                            type="button"
                            onClick={() => void current.refetch()}
                            className="mt-3 flex min-h-11 w-full items-center justify-center rounded-xl bg-primary/10 px-3 text-sm font-semibold text-primary transition-colors hover:bg-primary/15"
                        >
                            Thử tải lại gói
                        </button>
                    ) : (
                        <Link
                            href="/recruiter/pricing"
                            className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary/10 px-3 text-sm font-semibold text-primary transition-colors hover:bg-primary/15"
                        >
                            Quản lý gói
                            <ArrowRight size={18} aria-hidden="true" />
                        </Link>
                    )}
                </section>
                <Link
                    href="/recruiter/account"
                    className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm hover:bg-secondary hover:text-primary focus-visible:bg-secondary"
                >
                    <ContactRound size={16} aria-hidden="true" />
                    {t("account")}
                </Link>
                <LogoutButton className="min-h-11 w-full justify-start rounded-lg px-3 text-sm text-foreground hover:bg-secondary hover:text-primary focus-visible:bg-secondary">
                    <LogOut size={16} aria-hidden="true" />
                    {t("logout")}
                </LogoutButton>
            </nav>
        </NavigationDetails>
    );
}
