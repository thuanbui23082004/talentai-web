"use client";

import { ActionFeedback } from "@/components/shared/action-feedback";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { ApiError } from "@/lib/api/errors";
import { useForgotPassword, useVerifyOtp } from "../hooks/use-password-recovery";
import { verifyOtpSchema } from "../schemas/password-recovery";
import { OtpInput } from "./otp-input";

const RESEND_DELAY_SECONDS = 60;

export function OtpVerificationForm({ email, initialError, onVerified, onCancel }: {
    email?: string;
    initialError?: string;
    onVerified: (token: string) => void;
    onCancel?: () => void;
}) {
    const verify = useVerifyOtp();
    const resend = useForgotPassword();
    const lock = useRef(false);
    const [token, setToken] = useState("");
    const [error, setError] = useState(initialError);
    const [resendAt, setResendAt] = useState(() => Date.now() + RESEND_DELAY_SECONDS * 1000);
    const [remaining, setRemaining] = useState(RESEND_DELAY_SECONDS);
    const busy = verify.isPending || resend.isPending;

    useEffect(() => {
        const timer = window.setInterval(() => setRemaining(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000))), 1000);
        return () => window.clearInterval(timer);
    }, [resendAt]);

    function verifyCode(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (lock.current) return;
        const parsed = verifyOtpSchema.safeParse({ token });
        if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
        lock.current = true;
        setError(undefined);
        verify.mutate(parsed.data, {
            onSuccess: () => onVerified(parsed.data.token),
            onSettled: () => { lock.current = false; },
        });
    }

    function resendCode() {
        if (!email || remaining > 0 || lock.current) return;
        lock.current = true;
        setError(undefined);
        verify.reset();
        resend.mutate({ email }, {
            onSuccess: () => {
                setToken("");
                setResendAt(Date.now() + RESEND_DELAY_SECONDS * 1000);
                setRemaining(RESEND_DELAY_SECONDS);
            },
            onSettled: () => { lock.current = false; },
        });
    }

    const codeError = error ?? (verify.error instanceof ApiError && verify.error.code === "INVALID_RESET_TOKEN" ? verify.error.message : undefined);
    const requestError = resend.error ?? verify.error;

    return <div>
        <h1 className="text-2xl font-bold tracking-tight">Xác thực OTP</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Nhập mã 6 chữ số được gửi đến email của bạn để tiếp tục đặt lại mật khẩu. Mã có hiệu lực trong 5 phút.</p>
        <form noValidate onSubmit={verifyCode} className="mt-8">
            <OtpInput value={token} onChange={value => { setToken(value); setError(undefined); verify.reset(); }} disabled={busy} error={codeError} />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {email ? <>
                    <span>{remaining > 0 ? <>Gửi lại sau <strong className="font-semibold text-primary">{Math.floor(remaining / 60).toString().padStart(2, "0")}:{(remaining % 60).toString().padStart(2, "0")}</strong></> : "Bạn chưa nhận được mã?"}</span>
                    <Button type="button" variant="link" className="min-h-11 px-0 text-xs" disabled={busy || remaining > 0} onClick={resendCode}>Gửi lại mã</Button>
                </> : <Link href="/forgot-password" className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline">Chưa nhận được mã? Yêu cầu gửi lại</Link>}
            </div>
            {resend.isSuccess && <ActionFeedback title="Nếu email đã đăng ký, mã OTP mới đã được gửi. Hãy dùng mã mới nhất." />}
            {(verify.isError && !codeError || resend.isError) && <ActionFeedback variant="error" title="Chưa thể thực hiện yêu cầu" description={requestError instanceof ApiError ? requestError.message : "Kết nối đang gián đoạn. Vui lòng thử lại."} />}
            <Button type="submit" className="mt-6 w-full rounded-full" loading={busy}>{verify.isPending ? "Đang xác thực…" : resend.isPending ? "Đang gửi mã…" : "Xác nhận OTP"}</Button>
            {onCancel ? <Button type="button" variant="outline" className="mt-3 w-full rounded-full" disabled={busy} onClick={onCancel}>Hủy</Button> : <Link href="/login" className="mt-3 flex min-h-11 items-center justify-center rounded-full border border-primary px-4 text-sm font-semibold text-primary hover:bg-secondary">Hủy</Link>}
        </form>
    </div>;
}
