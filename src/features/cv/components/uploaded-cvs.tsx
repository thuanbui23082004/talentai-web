"use client";

import { ActionFeedback } from "@/components/shared/action-feedback";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Alert, Button, Input, Modal, ModalContent, Pagination } from "@/components/ui";
import { LoadingState } from "@/components/shared/loading-state";
import { EmptyState } from "@/components/shared/empty-state";
import { ApiError } from "@/lib/api/errors";
import { useCvActions, useCvs } from "../hooks/use-cvs";
import type { UploadedCv } from "../types";
import { CvDetailModal } from "./cv-detail-modal";
import { UploadedCvCard } from "./uploaded-cv-card";
import { UploadedCvUpdateModal, type CvUpdateMode } from "./uploaded-cv-update-modal";
import { cvManagementMessages as messages } from "../messages";

const PAGE_SIZE = 2;
export function UploadedCvs({ userId, onUpload, uploading = false }: {
    userId: string;
    onUpload: () => void;
    uploading?: boolean;
}) {
    const query = useCvs(userId);
    const actions = useCvActions(userId);
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [detailId, setDetailId] = useState<string>();
    const [deleting, setDeleting] = useState<UploadedCv>();
    const [editing, setEditing] = useState<{ cv: UploadedCv; mode: CvUpdateMode }>();
    const editTrigger = useRef<HTMLButtonElement | null>(null);
    const [error, setError] = useState("");
    const [deleteError, setDeleteError] = useState("");
    const [notice, setNotice] = useState("");
    const busy = uploading || actions.setDefault.isPending || actions.remove.isPending || actions.rename.isPending || actions.replace.isPending;
    const items = query.data ?? [];
    const keyword = search.trim().toLocaleLowerCase("vi");
    const filteredItems = items
        .filter(cv => [cv.cvTitle, cv.fileName].some(value => value?.toLocaleLowerCase("vi").includes(keyword)))
        .sort((first, second) => Number(second.isDefault) - Number(first.isDefault));
    const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    function openUpdate(cv: UploadedCv, mode: CvUpdateMode) {
        editTrigger.current = document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;
        actions.rename.reset(); actions.replace.reset();
        setNotice(""); setError(""); setEditing({ cv, mode });
    }
    function closeUpdate() {
        setEditing(undefined);
        actions.replace.reset();
        requestAnimationFrame(() => {
            if (editTrigger.current?.isConnected) editTrigger.current.focus();
            else document.getElementById("uploaded-cvs-heading")?.focus();
        });
    }
    async function setDefault(id: string) {
        setError(""); setNotice("");
        try { await actions.setDefault.mutateAsync(id); setPage(1); setNotice("Đã đặt CV mặc định."); }
        catch (error) { setError(error instanceof ApiError ? error.message : "Không thể đặt CV mặc định. Vui lòng thử lại."); }
    }
    async function remove() {
        if (!deleting) return;
        setDeleteError(""); setNotice("");
        try { await actions.remove.mutateAsync(deleting.id); setDeleting(undefined); setNotice("Đã xóa CV."); }
        catch (error) { setDeleteError(error instanceof ApiError ? error.message : "Không thể xóa CV. Vui lòng thử lại."); }
    }
    return <section aria-labelledby="uploaded-cvs-heading" className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-7">
        <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="min-w-0">
                <h2 id="uploaded-cvs-heading" tabIndex={-1} className="text-base font-semibold">{messages.readyTitle}</h2>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{messages.readyDescription}</p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3 xl:shrink-0">
                <label htmlFor="uploaded-cvs-search" className="sr-only">{messages.searchLabel}</label>
                <Input id="uploaded-cvs-search" type="search" placeholder={messages.searchPlaceholder} className="w-full sm:w-64" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} />
                <Button onClick={onUpload} loading={uploading} disabled={busy}><Upload aria-hidden="true" />{messages.upload}</Button>
            </div>
        </div>
        {notice && <ActionFeedback title={notice} />}
        {error && <ActionFeedback variant="error" title="Chưa thể cập nhật CV" description={error} />}
        {query.isPending ? <LoadingState title="Đang tải danh sách CV" /> : query.isError ? <Alert variant="error" title="Không tải được danh sách CV"><Button variant="outline" onClick={() => void query.refetch()}>Thử lại</Button></Alert> : !items.length ? <EmptyState title="Bạn chưa có CV nào" description="Tải lên PDF, DOCX hoặc thêm bản hoàn chỉnh từ CV đang được tạo từ mẫu." /> : <>
            {!filteredItems.length && <EmptyState title={messages.searchEmptyTitle} description={messages.searchEmptyDescription} />}
            <div className="grid gap-5 lg:grid-cols-2">{filteredItems.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE).map(cv => <UploadedCvCard key={cv.id} cv={cv} busy={busy} refreshing={query.isFetching} onView={() => setDetailId(cv.id)} onSetDefault={() => void setDefault(cv.id)} onDelete={() => { setDeleteError(""); setDeleting(cv); }} onRename={() => openUpdate(cv, "rename")} onReplace={() => openUpdate(cv, "replace")} />)}</div>
            {totalPages > 1 && <Pagination className="mt-6" page={currentPage} totalPages={totalPages} onPageChange={setPage} />}
        </>}
        {detailId && <CvDetailModal userId={userId} id={detailId} onClose={() => setDetailId(undefined)} />}
        {editing && <UploadedCvUpdateModal key={`${editing.cv.id}-${editing.mode}`} cv={editing.cv} mode={editing.mode}
            busy={actions.rename.isPending || actions.replace.isPending} finalFocus={editTrigger} onClose={closeUpdate}
            onRename={async title => { await actions.rename.mutateAsync({ id: editing.cv.id, title }); setNotice(messages.renamed); closeUpdate(); }}
            onReplace={async file => { await actions.replace.mutateAsync({ id: editing.cv.id, file }); setNotice(messages.replaced); closeUpdate(); }} />}
        <Modal open={!!deleting} onOpenChange={open => { if (!open && !actions.remove.isPending) setDeleting(undefined); }}>
            <ModalContent title="Xóa CV?" description={`Bạn muốn xóa “${deleting?.fileName ?? ""}” khỏi tài khoản? Nếu xóa CV mặc định, hệ thống sẽ chọn CV còn lại gần nhất.`} footer={<><Button variant="outline" disabled={actions.remove.isPending} onClick={() => setDeleting(undefined)}>Hủy</Button><Button variant="destructive" loading={actions.remove.isPending} onClick={() => void remove()}>Xóa CV</Button></>}>
                {deleteError && <ActionFeedback variant="error" title="Chưa thể xóa CV" description={deleteError} />}
            </ModalContent>
        </Modal>
    </section>;
}
