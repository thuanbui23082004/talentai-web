import type { ReactNode } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { ChatConnection } from "@/features/chat";

export default function PublicLayout({ children }: { children: ReactNode }) {
    return (
        <ChatConnection>
            <SiteHeader />
            <div id="main-content">{children}</div>
            <SiteFooter />
        </ChatConnection>
    );
}
