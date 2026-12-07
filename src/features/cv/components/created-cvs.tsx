"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Copy, FilePlus2, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, Modal, ModalContent, useToast } from "@/components/ui";
import { ActionFeedback } from "@/components/shared/action-feedback";
import { ApiError } from "@/lib/api/errors";
import { buttonVariants } from "@/components/ui/button";
import { cvKeys } from "../query-keys";
import {
  deleteEditorDocument,
  duplicateEditorDocument,
  listEditorDocuments,
  openEditorDocument,
  saveEditorDocument,
} from "../services/cv-documents";
import type { components } from "@/lib/api/generated/schema";
import { usePublishEditorCv } from "../hooks/use-publish-editor-cv";
import { cvManagementMessages as messages } from "../messages";

type Summary = components["schemas"]["CvDocumentSummary"];
type DocumentAction = {
  type: "rename" | "duplicate" | "delete";
  document: Summary;
  requestId: string;
};

export function CreatedCvs({ userId }: { userId: string }) {
  const { toast } = useToast();
  const publish = usePublishEditorCv(userId);
  const publishing = useRef(false);
  const [page, setPage] = useState(1);
  const documents = useQuery({
    queryKey: cvKeys.editorList(userId, page),
    queryFn: () => listEditorDocuments(page),
    staleTime: 0,
    retry: false,
  });
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [action, setAction] = useState<DocumentAction>();
  const [title, setTitle] = useState("");
  async function addToApplications(document: Summary) {
    if (publishing.current || pending) return;
    publishing.current = true;
    try {
      await publish.mutateAsync(document);
      toast({ title: messages.published });
    } catch (error) {
      toast({
        variant: "error",
        title: messages.publishFailed,
        description: error instanceof ApiError && error.code !== "SERVICE_UNAVAILABLE"
          ? error.message : messages.publishUnconfirmed,
      });
    } finally {
      publishing.current = false;
    }
  }
  async function applyAction() {
    if (!action || pending || publishing.current || !title.trim()) return;
    setPending(true);
    setMessage("");
    try {
      if (action.type === "delete")
        await deleteEditorDocument(action.document.id, action.document.version);
      if (action.type === "duplicate")
        await duplicateEditorDocument(
          action.document.id,
          action.document.version,
          title.trim(),
          action.requestId,
        );
      if (action.type === "rename") {
        const document = await openEditorDocument(action.document.id);
        await saveEditorDocument(document.id, {
          title: title.trim(),
          schemaVersion: 1,
          expectedVersion: document.version,
          content: document.content,
        });
      }
      setAction(undefined);
      const refreshed = await documents.refetch();
      if (refreshed.data && page > Math.max(1, refreshed.data.meta.totalPages)) {
        setPage(Math.max(1, refreshed.data.meta.totalPages));
      }
    } catch {
      setMessage(
        "Không thực hiện được thao tác. CV có thể đã thay đổi ở tab khác. Hãy tải lại danh sách trước khi thử lại.",
      );
    } finally {
      setPending(false);
    }
  }
  function beginAction(type: DocumentAction["type"], document: Summary) {
    setTitle(
      type === "duplicate"
        ? `${document.title.slice(0, 135)} - bản sao`
        : document.title,
    );
    setAction({ type, document, requestId: crypto.randomUUID() });
    setMessage("");
  }
  return (
    <div className="space-y-8">
      {publish.isPending && <ActionFeedback variant="loading" title={messages.publishing} />}
      {message && (
        <ActionFeedback variant="error" title={message} actions={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void documents.refetch()}
          >
            Tải lại danh sách
          </Button>
        } />
      )}
      <section aria-labelledby="cv-editor-list-title" className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 id="cv-editor-list-title" className="text-lg font-semibold">
              {messages.draftsTitle}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {messages.draftsDescription}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-primary">
              {documents.data?.meta.totalItems ?? "—"} CV
            </span>
            <Link href="/candidate/cv/templates" className={buttonVariants()}>
              <Plus size={16} aria-hidden="true" /> Tạo CV từ mẫu
            </Link>
          </div>
        </div>
        {documents.isPending && (
          <p
            role="status"
            className="rounded-xl border border-border p-6 text-muted-foreground"
          >
            Đang tải CV…
          </p>
        )}
        {documents.isError && (
          <div role="alert" className="rounded-xl border border-border p-6">
            Không tải được CV tạo từ mẫu.
            <Button
              variant="outline"
              className="ml-3"
              onClick={() => void documents.refetch()}
            >
              Thử lại
            </Button>
          </div>
        )}
        {documents.data?.items.length === 0 && (
          <div className="rounded-2xl border border-dashed border-primary/25 bg-secondary/20 p-8 text-center">
            <FileText className="mx-auto mb-3 size-8 text-primary" />
            <h3 className="font-semibold">
              Bắt đầu câu chuyện nghề nghiệp của bạn
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Chọn một mẫu trong thư viện Mẫu CV để bắt đầu chỉnh sửa với nội dung gợi ý.
            </p>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {documents.data?.items.map((document) => (
            <article
              className="flex min-w-0 flex-col rounded-2xl border border-border bg-card p-5 shadow-card"
              key={document.id}
              aria-label={document.title}
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-xl bg-secondary text-primary">
                  <FileText size={20} />
                </span>
                <span className="text-xs text-muted-foreground">
                  Phiên bản {document.version}
                </span>
              </div>
              <h3 className="break-words font-semibold">
                <Link className="hover:text-primary" href={`/candidate/cv/editor/${document.id}`}>
                  {document.title}
                </Link>
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {messages.draftLabel} · Mẫu {document.templateId.slice(-1)}
              </p>
              <Button
                className="mt-5 w-full"
                loading={publish.isPending && publish.variables.id === document.id}
                disabled={publish.isPending || pending}
                onClick={() => void addToApplications(document)}
              >
                <FilePlus2 size={16} aria-hidden="true" />
                {messages.addToApplications}
              </Button>
              <div className="mt-5 flex items-center gap-1 border-t border-border pt-3">
                <Link
                  href={`/candidate/cv/editor/${document.id}`}
                  className="mr-auto flex min-h-10 items-center gap-2 text-sm font-medium text-primary"
                >
                  Chỉnh sửa <ArrowRight size={14} />
                </Link>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Đổi tên ${document.title}`}
                  disabled={publish.isPending || pending}
                  onClick={() => beginAction("rename", document)}
                >
                  <Pencil size={15} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Nhân bản ${document.title}`}
                  disabled={publish.isPending || pending}
                  onClick={() => beginAction("duplicate", document)}
                >
                  <Copy size={15} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Xóa ${document.title}`}
                  disabled={publish.isPending || pending}
                  onClick={() => beginAction("delete", document)}
                >
                  <Trash2 size={15} />
                </Button>
              </div>
            </article>
          ))}
        </div>
        {documents.data && documents.data.meta.totalPages > 1 && (
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="outline"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              Trước
            </Button>
            <span className="text-sm">Trang {page}</span>
            <Button
              variant="outline"
              disabled={page >= documents.data.meta.totalPages}
              onClick={() => setPage(page + 1)}
            >
              Sau
            </Button>
          </div>
        )}
      </section>
      <Modal
        open={!!action}
        onOpenChange={(open) => {
          if (!open && !pending) setAction(undefined);
        }}
      >
        <ModalContent
          title={
            action?.type === "delete"
              ? "Xóa CV?"
              : action?.type === "duplicate"
                ? "Nhân bản CV"
                : "Đổi tên CV"
          }
          description={
            action?.type === "delete"
              ? "CV này sẽ được xóa khỏi danh sách. Hành động không thể hoàn tác."
              : "Đặt tên rõ ràng để dễ tìm lại CV của bạn."
          }
          footer={
            <Button loading={pending} onClick={() => void applyAction()}>
              {action?.type === "delete" ? "Xóa CV" : "Xác nhận"}
            </Button>
          }
        >
          {action?.type !== "delete" && (
            <label className="block text-sm">
              Tên CV
              <input
                className="mt-2 h-11 w-full rounded-xl border border-border bg-card px-3"
                value={title}
                maxLength={150}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}
