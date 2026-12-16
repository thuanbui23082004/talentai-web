"use client";

import Link from "next/link";
import { ChevronDown, Menu } from "lucide-react";
import { ModalTrigger } from "@/components/ui";
import { BrandLogo } from "@/components/shared/brand-logo";
import { NavigationDetails } from "@/components/shared/navigation-details";
import { ChatLink } from "@/features/chat";
import { CandidateAccountMenu } from "./candidate-account-menu";
import type { AuthUser } from "@/features/auth";
import { NotificationPopover } from "@/features/notifications";

export function CandidateHeader({ user }: { user: AuthUser }) {
    return (
        <header className="sticky top-0 z-[45] h-16 bg-brand-deep text-white shadow-card">
            <div className="mx-auto flex h-full w-full items-center gap-2 px-3 min-[390px]:gap-3 min-[390px]:px-4 sm:gap-5 sm:px-6 lg:px-8">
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
                    className="max-[350px]:w-9 max-[350px]:overflow-hidden min-[350px]:max-[390px]:[zoom:0.8]"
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
                        href="/cam-nang-nghe-nghiep"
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
                        <ChatLink className="flex size-9 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white hover:text-primary" />
                        <span
                            aria-hidden="true"
                            className="h-5 w-px bg-white/15"
                        />
                        <NotificationPopover />
                    </div>
                    <ChatLink className="grid size-10 place-items-center rounded-full text-white sm:hidden" />
                    <NotificationPopover mobile />
                    <CandidateAccountMenu user={user} />
                </div>
            </div>
        </header>
    );
}
