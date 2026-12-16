"use client";

import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { RotateCw, Send } from "lucide-react";
import { Button } from "@/components/ui";
import { messageContent } from "../schemas/message";
import { sendError } from "../presentation";
import { chatKeys } from "../query-keys";
import type { Outgoing } from "../types";

export function Composer({ user, send, hint }: {
    user: string;
    send: (message: Outgoing) => Promise<void>;
    hint?: string;
}) {
    const [draft, setDraft] = useState("");
    const field = useRef<HTMLTextAreaElement>(null);
    const client = useQueryClient();
    const submit = useMutation({
        mutationFn: send,
        retry: false, networkMode: "always",
        onSuccess: () => {
            setDraft("");
            field.current?.focus();
        },
        onSettled: () => { void client.invalidateQueries({ queryKey: chatKeys.all(user) }); },
    });
    const content = draft.trim();
    const valid = messageContent.safeParse(content).success;
    const retry = submit.isError && submit.variables.content === content;
    function sendDraft() {
        if (!valid || submit.isPending) return;
        // An ambiguous network failure may follow a successful write. Reuse its idempotency key.
        submit.mutate(retry ? submit.variables : { clientMessageId: crypto.randomUUID(), content });
    }

    return <form className="space-y-2" onSubmit={event => { event.preventDefault(); sendDraft(); }}>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        {retry && <p role="alert" className="text-sm text-destructive">{sendError(submit.error)}</p>}
        <div className="flex items-end gap-2 rounded-2xl border border-border bg-background p-1.5 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10">
            <label className="sr-only" htmlFor="chat-content">Nội dung tin nhắn</label>
            <textarea id="chat-content" ref={field} rows={1} placeholder="Nhập tin nhắn…" maxLength={2000}
                value={draft} readOnly={submit.isPending} onChange={event => setDraft(event.target.value)}
                className="max-h-32 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-3 py-3 text-base leading-5 outline-none! [field-sizing:content] sm:text-sm"
                onKeyDown={event => {
                    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && !event.repeat) {
                        event.preventDefault();
                        sendDraft();
                    }
                }} />
            <Button type="submit" className="rounded-xl" size={retry ? "default" : "icon"}
                aria-label={retry ? "Gửi lại" : "Gửi tin nhắn"} disabled={!valid} loading={submit.isPending}>
                {retry ? <><RotateCw />Gửi lại</> : <Send />}
            </Button>
        </div>
        {draft.length >= 1800 && <p className="text-right text-xs text-muted-foreground">{draft.length}/2.000 ký tự</p>}
    </form>;
}
