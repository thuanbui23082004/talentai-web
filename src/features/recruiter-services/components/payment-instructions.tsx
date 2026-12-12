"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { safePaymentUrl, safeQrImage, shouldDisplayInlineQr } from "../payment-presentation";
import { paymentInstructionMessages as messages } from "../messages";

type PaymentInstructionsProps = {
    paymentProvider?: string | null;
    paymentUrl?: string | null;
    qrCodeUrl?: string | null;
    expiresAt?: string | null;
    onReload: () => void;
};

export function PaymentInstructions({ paymentProvider, paymentUrl, qrCodeUrl, expiresAt, onReload }: PaymentInstructionsProps) {
    const [failedQr, setFailedQr] = useState<string>();
    const url = typeof window === "undefined" ? undefined : safePaymentUrl(paymentUrl, window.location.origin);
    const qr = safeQrImage(qrCodeUrl);
    const imageFailed = Boolean(qr && failedQr === qr);
    const inlineQr = shouldDisplayInlineQr({ paymentProvider, paymentUrl, qrCodeUrl });
    const isVnpay = paymentProvider?.toUpperCase() === "VNPAY";
    const heading = inlineQr ? messages.vietQrTitle : isVnpay ? messages.vnpayTitle : messages.title;
    const continueLabel = isVnpay ? messages.continueVnpay : messages.continue;
    const missingInstructions = !qr && (inlineQr || !url);

    return (
        <section className="mt-6 space-y-4 rounded-xl border border-border bg-secondary/30 p-5 text-sm" aria-label="Hướng dẫn thanh toán">
            <h2 className="font-semibold">{heading}</h2>
            {qr && !imageFailed && (
                <div className="flex justify-center rounded-xl bg-card p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element -- Provider QR URLs and raster data URIs must retain their original pixels. */}
                    <img
                        src={qr}
                        alt="Mã QR thanh toán của đơn hàng"
                        width={240}
                        height={240}
                        className="max-w-full object-contain"
                        referrerPolicy="no-referrer"
                        onError={() => setFailedQr(qr)}
                    />
                </div>
            )}
            {inlineQr && qr && (
                <>
                    <p className="leading-relaxed">{messages.scan}</p>
                    <p className="leading-relaxed text-muted-foreground">{messages.verify}</p>
                    <a href={qr} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">
                        {messages.openQr}
                    </a>
                </>
            )}
            {imageFailed && <p role="alert">{messages.imageError}</p>}
            {!inlineQr && url && <Button className="w-full" onClick={() => window.location.assign(url)}>{continueLabel}</Button>}
            {(imageFailed || missingInstructions) && (
                <div className="space-y-3">
                    {!imageFailed && <p role="status">{messages.unavailable}</p>}
                    <Button variant="outline" onClick={() => { setFailedQr(undefined); onReload(); }}>{messages.reload}</Button>
                </div>
            )}
            {expiresAt && <p className="text-xs text-muted-foreground">{messages.expires} {formatDate(expiresAt)}</p>}
        </section>
    );
}
