"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessagesSquare } from "lucide-react";
import { useSession } from "@/features/auth";
import { useUnread } from "../hooks/use-chat";

export function ChatLink({ className }: { className: string }) {
    const { user } = useSession();
    const pathname = usePathname();
    const enabled = user?.role === "candidate" || user?.role === "recruiter";
    const count = useUnread(enabled ? user.id : "").data?.totalUnreadMessages;
    if (!enabled) return null;
    const href = `/${user.role}/messages`;
    return <Link href={href} prefetch={false} aria-label="Tin nhắn" aria-current={pathname === href ? "page" : undefined}
        aria-description={count ? `${count} tin chưa đọc` : undefined} className={`relative ${className}`}>
        <MessagesSquare size={18} aria-hidden="true" />
        {!!count && <span className="absolute -top-1 -right-1 min-w-4 rounded-full bg-warning px-1 text-center text-[10px] leading-4 font-bold text-white ring-2 ring-brand-deep">{count > 99 ? "99+" : count}</span>}
    </Link>;
}
