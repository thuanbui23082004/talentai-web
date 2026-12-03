"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { ZodError } from "zod";
import { Avatar, Button } from "@/components/ui";
import { ActionFeedback } from '@/components/shared/action-feedback';
import { useCandidateAvatarActions, usePersonalProfile } from "@/features/profile";
import { candidateAvatarTypes } from "@/lib/api/candidate-avatar";
import { ApiError } from "@/lib/api/errors";

function avatarError(error: unknown) {
    if (error instanceof ZodError) return error.issues[0]?.message ?? "Ảnh chưa hợp lệ.";
    if (error instanceof ApiError && error.status === 422) return "Ảnh chưa hợp lệ. Vui lòng chọn ảnh JPG, PNG hoặc WebP tối đa 5 MB.";
    if (error instanceof ApiError && [401, 403, 429].includes(error.status)) return error.message;
    if (error instanceof ApiError && error.status >= 500 || error instanceof TypeError)
        return "Chưa xác nhận được kết quả cập nhật ảnh. Hãy kiểm tra ảnh đã lưu trước khi gửi lại.";
    return "Chưa thể cập nhật ảnh đại diện. Vui lòng thử lại.";
}

export function CandidateAvatarSettings({ userId, fullName, fallbackSrc }: { userId: string; fullName: string; fallbackSrc?: string }) {
    const profile = usePersonalProfile(userId);
    const actions = useCandidateAvatarActions(userId);
    const input = useRef<HTMLInputElement>(null);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [canCheckSavedImage, setCanCheckSavedImage] = useState(false);
    const busy = actions.upload.isPending || actions.remove.isPending;
    const disabled = busy || profile.isPending || profile.isError;

    async function changeAvatar(file?: File) {
        setError("");
        setNotice("");
        setCanCheckSavedImage(false);
        try {
            if (file) await actions.upload.mutateAsync(file);
            else await actions.remove.mutateAsync();
            setNotice(file ? "Đã cập nhật ảnh đại diện." : "Đã xóa ảnh đại diện.");
        } catch (failure) {
            setError(avatarError(failure));
            setCanCheckSavedImage(failure instanceof TypeError || failure instanceof ApiError && failure.status >= 500);
        }
    }

    return <section aria-labelledby="avatar-heading" aria-busy={busy || profile.isPending} className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
        <div className="flex items-start gap-4 sm:items-center">
            <Avatar name={fullName} src={profile.data?.avatarUrl || fallbackSrc} size="lg" className="size-20 text-2xl ring-0" />
            <div className="min-w-0 flex-1">
                <h2 id="avatar-heading" className="text-base font-semibold">Ảnh đại diện</h2>
                <p id="avatar-hint" className="mt-1 text-xs leading-5 text-muted-foreground">JPG, PNG hoặc WebP. Tối đa 5 MB.</p>
                <input ref={input} type="file" accept={candidateAvatarTypes.join(",")} className="sr-only" tabIndex={-1} disabled={disabled} aria-label="Chọn ảnh đại diện" aria-describedby="avatar-hint" onChange={event => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void changeAvatar(file);
                }} />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button variant="outline" disabled={disabled} loading={actions.upload.isPending} onClick={() => input.current?.click()}><Upload aria-hidden="true" className="size-4" />Thay đổi ảnh</Button>
                    <Button variant="ghost" className="text-destructive hover:text-destructive" disabled={disabled || !profile.data?.avatarUrl} loading={actions.remove.isPending} onClick={() => void changeAvatar()}>Xóa ảnh</Button>
                </div>
            </div>
        </div>
        {profile.isPending && <p role="status" className="mt-3 text-sm text-muted-foreground">Đang tải ảnh đại diện…</p>}
        {profile.isError && <div role="alert" className="mt-3 text-sm"><p>Chưa tải được ảnh đại diện.</p><Button variant="outline" className="mt-2" onClick={() => void profile.refetch()}>Thử lại</Button></div>}
        {error && <ActionFeedback variant="error" title={error} />}
        {canCheckSavedImage && <Button variant="outline" className="mt-3" disabled={profile.isFetching} loading={profile.isFetching} onClick={async () => {
            const result = await profile.refetch();
            if (result.isSuccess) {
                setError("");
                setCanCheckSavedImage(false);
                setNotice("Đã tải lại ảnh hiện tại từ hệ thống. Bạn có thể kiểm tra ảnh ở trên.");
            }
        }}>Kiểm tra ảnh đã lưu</Button>}
        {busy && <p role="status" className="mt-3 text-sm text-muted-foreground">{actions.upload.isPending ? "Đang tối ưu và tải ảnh lên…" : "Đang xóa ảnh đại diện…"}</p>}
        {notice && <ActionFeedback title={notice} />}
    </section>;
}
