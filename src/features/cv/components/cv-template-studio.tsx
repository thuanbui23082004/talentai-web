"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Copy, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, Modal, ModalContent } from "@/components/ui";
import { cvKeys } from "../query-keys";
import {
  createEditorDocument,
  deleteEditorDocument,
  duplicateEditorDocument,
  listEditorDocuments,
  listEditorTemplates,
  openEditorDocument,
  saveEditorDocument,
} from "../services/cv-documents";
import type { components } from "@/lib/api/generated/schema";
import { CV_DOCUMENT_CSS } from "@/lib/cv-document/renderer";

type Summary = components["schemas"]["CvDocumentSummary"];
type DocumentAction = {
  type: "rename" | "duplicate" | "delete";
  document: Summary;
  requestId: string;
};

export function CvTemplateStudio({ userId }: { userId: string }) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const documents = useQuery({
    queryKey: cvKeys.editorList(userId, page),
    queryFn: () => listEditorDocuments(page),
    retry: false,
  });
  const templates = useQuery({
    queryKey: cvKeys.templates(),
    queryFn: listEditorTemplates,
    retry: false,
  });
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [action, setAction] = useState<DocumentAction>();
  const [title, setTitle] = useState("");
  const creation = useRef<{ templateId: string; requestId: string } | null>(
    null,
  );

  async function chooseTemplate(templateId: string) {
    if (pending) return;
    if (creation.current?.templateId !== templateId)
      creation.current = { templateId, requestId: crypto.randomUUID() };
    setPending(true);
    setMessage("");
    try {
      const document = await createEditorDocument({
        clientRequestId: creation.current!.requestId,
        title: "CV của tôi",
        source: { kind: "template", templateId, locale: "vi" },
      });
      router.push(`/candidate/cv/editor/${document.id}`);
    } catch {
      setMessage(
        "Chưa tạo được CV. Nhấn Dùng mẫu lần nữa để thử lại cùng yêu cầu, tránh tạo trùng.",
      );
      setPending(false);
    }
  }
  async function applyAction() {
    if (!action || pending || !title.trim()) return;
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
      <style>{CV_DOCUMENT_CSS}</style>
      {message && (
        <div
          role="alert"
          className="rounded-xl border border-primary/20 bg-secondary p-4 text-sm"
        >
          {message}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void documents.refetch()}
          >
            Tải lại danh sách
          </Button>
        </div>
      )}
      <section aria-labelledby="cv-editor-list-title" className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 id="cv-editor-list-title" className="text-lg font-semibold">
              CV tạo từ mẫu
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Chỉnh sửa và quản lý các bản CV của riêng bạn.
            </p>
          </div>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-primary">
            {documents.data?.meta.totalItems ?? "—"} CV
          </span>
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
              Chọn một mẫu bên dưới. Nội dung gợi ý đã sẵn sàng để bạn chỉnh
              sửa.
            </p>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {documents.data?.items.map((document) => (
            <article
              className="rounded-2xl border border-border bg-card p-5 shadow-card"
              key={document.id}
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-xl bg-secondary text-primary">
                  <FileText size={20} />
                </span>
                <span className="text-xs text-muted-foreground">
                  Phiên bản {document.version}
                </span>
              </div>
              <Link
                className="font-semibold hover:text-primary"
                href={`/candidate/cv/editor/${document.id}`}
              >
                {document.title}
              </Link>
              <p className="mt-1 text-xs text-muted-foreground">
                CV trực tuyến · Mẫu {document.templateId.slice(-1)}
              </p>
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
                  onClick={() => beginAction("rename", document)}
                >
                  <Pencil size={15} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Nhân bản ${document.title}`}
                  onClick={() => beginAction("duplicate", document)}
                >
                  <Copy size={15} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Xóa ${document.title}`}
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
      <section
        id="cv-template-library"
        aria-labelledby="cv-template-heading"
        className="scroll-mt-24 space-y-5"
      >
        <div className="flex items-center gap-4 rounded-2xl bg-primary p-6 text-white">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/15">
            <Plus size={24} />
          </span>
          <div>
            <h2 id="cv-template-heading" className="text-lg font-semibold">
              Một khởi đầu chuyên nghiệp
            </h2>
            <p className="mt-1 text-sm text-white/85">
              6 mẫu CV có sẵn nội dung. Chọn mẫu, viết câu chuyện của bạn.
            </p>
          </div>
        </div>
        {templates.isPending && <p role="status">Đang tải mẫu CV…</p>}
        {templates.isError && (
          <div role="alert">
            Không tải được mẫu.
            <Button variant="outline" onClick={() => void templates.refetch()}>
              Thử lại
            </Button>
          </div>
        )}
        {templates.data?.items.length === 0 && <p>Chưa có mẫu CV khả dụng.</p>}
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {templates.data?.items.map((template, index) => (
            <article
              key={template.id}
              className="group overflow-hidden rounded-2xl border border-border bg-card shadow-card"
            >
              <TemplateThumbnail templateId={template.id} />
              <div className="flex items-center justify-between gap-2 p-4">
                <div>
                  <h3 className="text-sm font-semibold">{template.name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Mẫu 0{index + 1} · Có nội dung gợi ý
                  </p>
                </div>
                <Button
                  variant="secondary"
                  disabled={pending}
                  onClick={() => void chooseTemplate(template.id)}
                >
                  Dùng mẫu <ArrowRight size={14} />
                </Button>
              </div>
            </article>
          ))}
        </div>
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
          {message && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {message}
            </p>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}

function TemplateThumbnail({ templateId }: { templateId: string }) {
  return (
    <div className="bg-secondary/40 p-6" aria-hidden="true">
      <div className="mx-auto h-60 max-w-48 overflow-hidden rounded-sm bg-white shadow-card">
        <article
          className="cv-editor-paper"
          data-template={templateId}
          style={
            {
              zoom: 0.24,
              "--cv-accent": "var(--primary)",
            } as React.CSSProperties
          }
        >
          <header className="cv-header">
            <div data-key="fullName">Nguyễn Minh An</div>
            <div data-key="headline">Frontend Developer</div>
            <p>minhan@example.com</p>
            <p>Đà Nẵng, Việt Nam</p>
            <div className="cv-avatar" />
          </header>
          {[
            "Mục tiêu nghề nghiệp",
            "Học vấn",
            "Kinh nghiệm làm việc",
            "Kỹ năng",
            "Dự án",
          ].map((label) => (
            <section className="cv-section" key={label}>
              <div data-key="heading">{label}</div>
              <div className="cv-item">
                <div className="cv-item-content">
                  <div data-key="head">Nội dung CV của bạn</div>
                  <div data-key="desc">
                    Trình bày kinh nghiệm, học vấn và những điểm mạnh của bạn
                    một cách rõ ràng, chuyên nghiệp.
                  </div>
                </div>
              </div>
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}
