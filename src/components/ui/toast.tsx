"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { Toast } from "@base-ui/react/toast";
import { CheckCircle2, CircleAlert, Info, LoaderCircle, X } from "lucide-react";

export type ToastOptions = {
    title: string;
    description?: string;
    variant?: "success" | "error" | "info" | "loading";
    actions?: ReactNode;
    progress?: number;
    timeout?: number;
    onClose?: () => void;
    dismissible?: boolean;
};

type ToastData = Pick<ToastOptions, "actions" | "progress" | "dismissible">;
type ToastApi = {
    toast: (options: ToastOptions, id?: string) => string;
    dismiss: (id?: string) => void;
};
const ToastApiContext = createContext<ToastApi | null>(null);

export function useToast() {
    const api = useContext(ToastApiContext);
    if (!api) throw new Error("useToast requires ToastProvider");
    return api;
}

function ToastActionsProvider({ children }: { children: ReactNode }) {
    // Viewport updates must not re-render forms that publish notifications.
    const { add, close } = Toast.useToastManager<ToastData>();
    const toast = useCallback(
        ({ title, description, variant = "success", actions, progress, timeout, onClose, dismissible = true }: ToastOptions, id?: string) =>
            add({
                id,
                title,
                description,
                type: variant,
                priority: variant === "error" ? "high" : "low",
                timeout: timeout ?? (variant === "loading" || actions ? 0 : 5000),
                data: { actions, progress, dismissible },
                onClose,
            }),
        [add],
    );
    const api = useMemo(() => ({ toast, dismiss: close }), [toast, close]);
    return <ToastApiContext.Provider value={api}>{children}</ToastApiContext.Provider>;
}

function ToastViewport() {
    const { toasts } = Toast.useToastManager<ToastData>();
    return (
        <Toast.Portal>
            <Toast.Viewport
                className="fixed right-4 bottom-4 z-[80] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3 outline-none"
                aria-label="Thông báo"
            >
                {toasts.map((toast) => {
                    const Icon =
                        toast.type === "error"
                            ? CircleAlert
                            : toast.type === "success"
                              ? CheckCircle2
                              : toast.type === "loading"
                                ? LoaderCircle
                                : Info;
                    return (
                        <Toast.Root
                            key={toast.id}
                            toast={toast}
                            aria-hidden={false}
                            className="ui-toast"
                        >
                            <Icon
                                aria-hidden="true"
                                className={`mt-0.5 size-5 shrink-0 ${toast.type === "loading" ? "text-primary motion-safe:animate-spin" : ""}`}
                            />
                            <Toast.Content className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                                <Toast.Title className="text-sm font-semibold" />
                                <Toast.Description className="mt-1 text-xs leading-relaxed" />
                                {toast.data?.progress !== undefined && (
                                    <div
                                        role="progressbar"
                                        className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-secondary"
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                        aria-valuenow={toast.data.progress}
                                        aria-label={typeof toast.title === "string" ? toast.title : "Tiến trình"}
                                    >
                                        <div className="h-full rounded-full bg-primary" style={{ width: `${toast.data.progress}%` }} />
                                    </div>
                                )}
                                {toast.data?.actions && <div className="mt-3 flex flex-wrap gap-2">{toast.data.actions}</div>}
                            </Toast.Content>
                            {toast.data?.dismissible !== false && (
                                <Toast.Close
                                    aria-hidden={false}
                                    aria-label="Đóng thông báo"
                                    className="flex size-6 shrink-0 items-center justify-center rounded-md text-current opacity-70 hover:bg-foreground/5 hover:opacity-100"
                                >
                                    <X className="size-4" />
                                </Toast.Close>
                            )}
                        </Toast.Root>
                    );
                })}
            </Toast.Viewport>
        </Toast.Portal>
    );
}

export function ToastProvider({ children }: { children: ReactNode }) {
    return (
        <Toast.Provider timeout={5000} limit={3}>
            <ToastActionsProvider>{children}</ToastActionsProvider>
            <ToastViewport />
        </Toast.Provider>
    );
}
