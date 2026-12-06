"use client";

import { useId, useState } from "react";

export function OtpInput({ value, onChange, disabled, error }: {
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
    error?: string;
}) {
    const id = useId();
    const [focused, setFocused] = useState(false);
    const [position, setPosition] = useState(0);

    return <div>
        <label htmlFor={id} className="sr-only">Mã OTP</label>
        <div className="relative mx-auto max-w-sm">
            <input
                id={id} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                value={value} disabled={disabled} aria-invalid={Boolean(error)}
                aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
                onChange={event => onChange(event.target.value.replace(/\D/g, "").slice(0, 6))}
                onPaste={event => {
                    event.preventDefault();
                    onChange(event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6));
                    setPosition(5);
                }}
                onFocus={() => { setFocused(true); setPosition(Math.min(value.length, 5)); }}
                onBlur={() => setFocused(false)}
                onSelect={event => setPosition(Math.min(event.currentTarget.selectionStart ?? value.length, 5))}
                className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0 disabled:cursor-not-allowed"
            />
            <div aria-hidden="true" className="grid grid-cols-6 gap-2 sm:gap-3">
                {Array.from({ length: 6 }, (_, index) => <span key={index} className={`flex h-14 min-w-0 items-center justify-center rounded-xl border bg-card text-xl font-semibold tabular-nums transition-colors ${error ? "border-destructive" : "border-border"} ${focused && index === position ? "border-primary ring-2 ring-primary/20" : ""} ${disabled ? "opacity-50" : ""}`}>
                    {value[index] ?? ""}
                </span>)}
            </div>
        </div>
        <p id={`${id}-hint`} className="sr-only">Nhập hoặc dán mã gồm 6 chữ số nhận qua email.</p>
        {error && <p id={`${id}-error`} role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    </div>;
}
