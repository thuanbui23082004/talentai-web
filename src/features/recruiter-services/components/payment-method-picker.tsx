"use client";

import Image from "next/image";
import { useId } from "react";
import { cn } from "@/lib/utils";
import type { PaymentMethod } from "../types";
import { paymentInstructionMessages } from "../messages";

const PAYMENT_METHODS: { value: PaymentMethod; label: string; logo: string }[] = [
    { value: "BANK", label: "VietQR", logo: "/payment-logos/vietqr.png" },
    { value: "MOMO", label: "MoMo", logo: "/payment-logos/momo.svg" },
    { value: "ZALOPAY", label: "ZaloPay", logo: "/payment-logos/zalopay.svg" },
];

export function PaymentMethodPicker({
    value,
    onChange,
    disabled,
}: {
    value: PaymentMethod;
    onChange: (method: PaymentMethod) => void;
    disabled?: boolean;
}) {
    const name = useId();

    return (
        <fieldset disabled={disabled} className="min-w-0 disabled:opacity-60">
            <legend className="ui-label mb-3">{paymentInstructionMessages.methodLabel}</legend>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {PAYMENT_METHODS.map((method) => (
                    <label
                        key={method.value}
                        className={cn(
                            "relative flex min-w-0 cursor-pointer flex-col items-center gap-3 rounded-xl border px-2 pt-8 pb-3 text-xs font-medium transition-colors has-disabled:cursor-not-allowed has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary sm:text-sm",
                            value === method.value
                                ? "border-primary bg-secondary/50 text-primary"
                                : "border-border bg-card hover:border-primary/40",
                        )}
                    >
                        <span className="absolute top-2 right-2 inline-flex">
                            <input
                                type="radio"
                                name={name}
                                value={method.value}
                                checked={value === method.value}
                                onChange={() => onChange(method.value)}
                                className="ui-choice"
                            />
                        </span>
                        <span className="relative block h-8 w-20 max-w-full">
                            <Image
                                src={method.logo}
                                fill
                                sizes="80px"
                                alt=""
                                className="object-contain"
                            />
                        </span>
                        <span>{method.label}</span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
