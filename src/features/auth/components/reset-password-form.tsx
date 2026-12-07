"use client";

import { ActionFeedback } from "@/components/shared/action-feedback";

import { useEffect, useRef, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button, FormField, Input } from "@/components/ui";
import { ApiError } from "@/lib/api/errors";
import { useResetPassword } from "../hooks/use-password-recovery";
import { resetPasswordSchema } from "../schemas/password-recovery";
import { OtpVerificationForm } from "./otp-verification-form";

export function ResetPasswordForm({ email, onCancel }: { email?: string; onCancel?: () => void }) {
    // Java validates and consumes the OTP on reset. Reloading requires verification
    // again; never persist the OTP or a client-side "verified" flag.
    const [verifiedToken, setVerifiedToken] = useState<string>();
    const [otpError, setOtpError] = useState<string>();

    useEffect(() => {
        const url = new URL(window.location.href);
        if (!url.searchParams.has("token")) return;
        url.searchParams.delete("token");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }, []);

    if (!verifiedToken) return <OtpVerificationForm email={email} initialError={otpError} onCancel={onCancel} onVerified={setVerifiedToken} />;
    return <NewPasswordForm token={verifiedToken} onExpired={message => { setOtpError(message); setVerifiedToken(undefined); }} onBack={() => { setOtpError(undefined); setVerifiedToken(undefined); }} />;
}

function NewPasswordForm({ token, onExpired, onBack }: { token: string; onExpired: (message: string) => void; onBack: () => void }) {
    const mutation = useResetPassword();
    const lock = useRef(false);
    const { register, handleSubmit, setError, formState: { errors } } = useForm<z.infer<typeof resetPasswordSchema>>({
        resolver: zodResolver(resetPasswordSchema), mode: "onTouched",
        defaultValues: { token, newPassword: "", confirmPassword: "" },
    });

    function submit(values: z.infer<typeof resetPasswordSchema>) {
        if (lock.current) return;
        lock.current = true;
        mutation.mutate(values, {
            onSuccess: () => window.location.replace("/login?reason=password-reset"),
            onError: error => {
                if (!(error instanceof ApiError)) return;
                if (error.code === "INVALID_RESET_TOKEN") {
                    onExpired(error.message);
                    return;
                }
                for (const field of error.fieldErrors ?? []) {
                    if (field.field === "newPassword" || field.field === "confirmPassword")
                        setError(field.field, { type: "server", message: field.message });
                }
            },
            onSettled: () => { lock.current = false; },
        });
    }

    return <div>
        <h1 className="text-2xl font-bold tracking-tight">Đặt mật khẩu mới</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Mã OTP đã được xác thực. Nhập mật khẩu mới và xác nhận để hoàn tất.</p>
        <form noValidate className="mt-6 space-y-5" onSubmit={event => { void handleSubmit(submit)(event); }}>
            <FormField label="Mật khẩu mới" required error={errors.newPassword?.message} description="Mật khẩu dài từ 8 đến 100 ký tự.">
                {field => <Input {...field} {...register("newPassword")} type="password" autoComplete="new-password" placeholder="Nhập mật khẩu mới" leadingIcon={<LockKeyhole aria-hidden="true" />} disabled={mutation.isPending} />}
            </FormField>
            <FormField label="Xác nhận mật khẩu mới" required error={errors.confirmPassword?.message}>
                {field => <Input {...field} {...register("confirmPassword")} type="password" autoComplete="new-password" placeholder="Nhập lại mật khẩu mới" leadingIcon={<LockKeyhole aria-hidden="true" />} disabled={mutation.isPending} />}
            </FormField>
            {mutation.isError && <ActionFeedback variant="error" title="Chưa thể đặt lại mật khẩu" description={mutation.error instanceof ApiError ? mutation.error.message : "Kết nối đang gián đoạn. Vui lòng thử lại."} />}
            <Button type="submit" className="w-full rounded-full" loading={mutation.isPending}>{mutation.isPending ? "Đang cập nhật…" : "Đặt lại mật khẩu"}</Button>
            <Button type="button" variant="outline" className="w-full rounded-full" disabled={mutation.isPending} onClick={onBack}>Nhập lại mã OTP</Button>
        </form>
    </div>;
}
