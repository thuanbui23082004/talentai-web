"use client";

import Link from "next/link";
import { ChevronDown, Menu, MessagesSquare } from "lucide-react";
import { ModalTrigger } from "@/components/ui";
import { BrandLogo } from "@/components/shared/brand-logo";
import { NavigationDetails } from "@/components/shared/navigation-details";
import { AvailabilityButton } from "@/components/shared/availability-button";
import { CandidateAccountMenu } from "./candidate-account-menu";
import type { AuthUser } from "@/features/auth";
import { NotificationPopover } from "@/features/notifications";

export function CandidateHeader({ user }: { user: AuthUser }) {
    return (
        <header className="sticky top-0 z-[45] h-16 bg-brand-deep text-white shadow-card">
            <div className="mx-auto flex h-full w-full items-center gap-3 px-4 sm:gap-5 sm:px-6 lg:px-8">
                <ModalTrigger
                    type="button"
                    aria-label="Mở menu ứng viên"
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-white/20 hover:bg-white/10 lg:hidden"
                >
                    <Menu className="size-5" />
                </ModalTrigger>
                <Link prefetch={false}
                    href="/"
                    aria-label="TalentAI — Trang chủ"
                >
                    <BrandLogo light />
                </Link>
                <nav
                    aria-label="Điều hướng ứng viên"
                    className="hidden items-center gap-5 text-xs font-semibold lg:flex xl:gap-7"
                >
                    <NavigationDetails className="group relative">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden">
                            Việc làm
                            <ChevronDown className="size-3 group-open:rotate-180" />
                        </summary>
                        <div className="absolute top-full left-0 mt-1 w-56 rounded-xl border border-border bg-card p-2 text-foreground shadow-float">
                            <Link prefetch={false}
                                href="/jobs"
                                className="block rounded-lg px-3 py-3 hover:bg-secondary hover:text-primary"
                            >
                                Tìm việc làm
                            </Link>
                            <Link prefetch={false}
                                href="/candidate/applications"
                                className="block rounded-lg px-3 py-3 hover:bg-secondary hover:text-primary"
                            >
                                Việc làm đã ứng tuyển
                            </Link>
                        </div>
                    </NavigationDetails>
                    <NavigationDetails className="group relative">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden">
                            Công cụ
                            <ChevronDown className="size-3 group-open:rotate-180" />
                        </summary>
                        <div className="absolute top-full left-0 mt-1 w-56 rounded-xl border border-border bg-card p-2 text-foreground shadow-float">
                            <Link prefetch={false}
                                href="/candidate/cv"
                                className="block rounded-lg px-3 py-3 hover:bg-secondary hover:text-primary"
                            >
                                CV của tôi
                            </Link>
                            <Link prefetch={false}
                                href="/candidate/cv/templates"
                                className="block rounded-lg px-3 py-3 hover:bg-secondary hover:text-primary"
                            >
                                Mẫu CV
                            </Link>
                            <Link prefetch={false}
                                href="/candidate/matching"
                                className="block rounded-lg px-3 py-3 hover:bg-secondary hover:text-primary"
                            >
                                AI Job Matching
                            </Link>
                        </div>
                    </NavigationDetails>
                    <Link prefetch={false}
                        href="/companies"
                        className="flex min-h-11 items-center hover:text-white/80"
                    >
                        Công ty
                    </Link>
                    <Link prefetch={false}
                        href="/#news"
                        className="flex min-h-11 items-center hover:text-white/80"
                    >
                        Cẩm nang nghề nghiệp
                    </Link>
                    <Link prefetch={false}
                        href="/#companies"
                        className="hidden min-h-11 items-center hover:text-white/80 xl:flex"
                    >
                        HR Nexus
                    </Link>
                </nav>
                <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
                    <div className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-white/10 p-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] backdrop-blur-sm sm:flex">
                        <AvailabilityButton
                            title="Tin nhắn"
                            description="Khu vực tin nhắn đang được hoàn thiện."
                            className="group relative flex size-9 items-center justify-center rounded-full text-white/85 transition-[background-color,color,transform,box-shadow] hover:scale-105 hover:bg-white hover:text-primary hover:shadow-lg active:scale-95"
                        >
                            <MessagesSquare
                                aria-hidden="true"
                                className="size-[18px] stroke-[1.8] transition-transform group-hover:-rotate-3"
                            />
                            <span className="sr-only">Tin nhắn</span>
                            <span
                                aria-hidden="true"
                                className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-warning ring-2 ring-brand-deep group-hover:ring-white"
                            />
                        </AvailabilityButton>
                        <span
                            aria-hidden="true"
                            className="h-5 w-px bg-white/15"
                        />
                        <NotificationPopover />
                    </div>
                    <NotificationPopover mobile />
                    <CandidateAccountMenu user={user} />
                </div>
            </div>
        </header>
    );
}
