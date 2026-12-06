"use client";

import { useRef, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import "./admin-detail-dialog.css";

export function AdminDetailDialog({
    title,
    children,
    onClose,
    busy = false,
    closeLabel = "Đóng chi tiết",
    id,
    finalFocus,
    bodyClassName,
}: {
    title: string;
    children: ReactNode;
    onClose: () => void;
    busy?: boolean;
    closeLabel?: string;
    id?: string;
    finalFocus?: Dialog.Popup.Props["finalFocus"];
    bodyClassName?: string;
}) {
    const portal = useRef<HTMLDivElement>(null);
    const popup = useRef<HTMLDivElement>(null);
    return <>
        <div ref={portal} className="admin-detail-portal" />
        <Dialog.Root open onOpenChange={(open, details) => {
            if (!open) {
                if (busy) details.cancel();
                else onClose();
            }
        }}>
            {/* Keep the portal within the admin theme and font scope. */}
            <Dialog.Portal container={portal} className="admin-detail-portal">
                <Dialog.Backdrop className="admin-detail-backdrop" />
                <Dialog.Popup ref={popup} id={id} className="admin-detail-dialog" initialFocus={popup} finalFocus={finalFocus} aria-busy={busy || undefined}>
                    <div className="admin-detail-dialog-heading">
                        <Dialog.Title>{title}</Dialog.Title>
                        <Dialog.Close render={<Button variant="ghost" size="icon" disabled={busy} aria-label={closeLabel} />}>
                            <X size={18} aria-hidden="true" />
                        </Dialog.Close>
                    </div>
                    <div className={cn("admin-detail-dialog-body", bodyClassName)}>{children}</div>
                </Dialog.Popup>
            </Dialog.Portal>
        </Dialog.Root>
    </>;
}
