"use client";
import { ActionFeedback } from "@/components/shared/action-feedback";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import {
  ArrowLeft,
  Check,
  Download,
  Eye,
  FileText,
  Palette,
  Columns2,
  Plus,
  Redo2,
  Save,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button, Modal, ModalContent } from "@/components/ui";
import {
  DEFAULT_DESIGN,
  TEMPLATE_NAMES,
  type CvDocument,
} from "@/lib/cv-document/model";
import {
  CV_DOCUMENT_CSS,
  designVariables,
  renderCvHtml,
  snapshotContent,
} from "@/lib/cv-document/renderer";
import { cvKeys } from "../../query-keys";
import { openEditorDocument } from "../../services/cv-documents";
import {
  cvEditorExtensions,
  CvAssetsContext,
  CvEditorActionsContext,
  updateAvatar,
  sanitizePastedHtml,
} from "../../editor/extensions";
import {
  createEditorSession,
  syncDirty,
  useEditorSession,
} from "../../editor/session";
import { CvEditorToolbar } from "./cv-editor-toolbar";
import { CvDesignPanel } from "./cv-design-panel";
import { CvLayoutPanel } from "./cv-layout-panel";
import { CvAvatarDialog } from "./cv-avatar-dialog";
import {
  DEFAULT_LAYOUT,
  DEFAULT_AVATAR_FRAME,
  documentBlocks,
  type CvLayout,
} from "@/lib/cv-document/layout";
import "./cv-editor.css";

export function CvEditorPage({ id, userId }: { id: string; userId: string }) {
  const query = useQuery({
    queryKey: cvKeys.editorDetail(userId, id),
    queryFn: () => openEditorDocument(id),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: Infinity,
    // Keep the live session stable, but fetch afresh when this CV is opened again.
    gcTime: 0,
  });
  if (query.isPending)
    return (
      <div className="rounded-2xl bg-card p-10" role="status">
        Đang mở CV của bạn…
      </div>
    );
  if (query.isError)
    return (
      <div role="alert" className="rounded-2xl bg-card p-8">
        <h1 className="text-xl font-semibold">Không thể mở CV</h1>
        <p className="my-3 text-muted-foreground">
          CV không tồn tại, không thuộc tài khoản hoặc kết nối đang gián đoạn.
        </p>
        <Button onClick={() => void query.refetch()}>Thử lại</Button>
      </div>
    );
  return <EditorWorkspace key={id} initial={query.data} userId={userId} />;
}
function EditorWorkspace({
  initial,
  userId,
}: {
  initial: CvDocument;
  userId: string;
}) {
  const [store] = useState(() => createEditorSession(initial));
  const router = useRouter();
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [paperWidth, setPaperWidth] = useState(900);
  const [previewWidth, setPreviewWidth] = useState(794);
  const previewViewportRef = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setPreviewWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const [design, setDesign] = useState(
    initial.content.attrs?.design ?? DEFAULT_DESIGN,
  );
  const [layout, setLayout] = useState<CvLayout>(
    initial.content.attrs?.layout ?? DEFAULT_LAYOUT,
  );
  const canvasRef = useRef<HTMLDivElement>(null);
  const editor = useEditor({
    extensions: cvEditorExtensions(),
    content: initial.content,
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    onUpdate: ({ editor }) => {
      syncDirty(store, editor);
      setLayout((previous) =>
        JSON.stringify(previous) ===
        JSON.stringify(editor.state.doc.attrs.layout)
          ? previous
          : editor.state.doc.attrs.layout,
      );
      setDesign((previous) =>
        JSON.stringify(previous) ===
        JSON.stringify(editor.state.doc.attrs.design)
          ? previous
          : editor.state.doc.attrs.design,
      );
    },
    editorProps: {
      attributes: {
        "aria-label": "Nội dung CV",
        spellcheck: "false",
        class: "cv-layout",
      },
      transformPastedHTML: sanitizePastedHtml,
    },
  });
  const session = useEditorSession(store, editor, userId);
  const { state } = session;
  const history = useEditorState({
    editor,
    selector: ({ editor }) => ({
      undo: editor?.can().undo() ?? false,
      redo: editor?.can().redo() ?? false,
    }),
  });
  useEffect(() => {
    const element = canvasRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setPaperWidth(entry.contentRect.width),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [editor]);
  const zoom =
    state.zoom ?? Math.min(0.85, Math.max(0.25, (paperWidth - 32) / 794));
  if (!editor) return <p role="status">Đang chuẩn bị editor…</p>;
  const panel =
    state.panel === "layout" ? (
      <CvLayoutPanel
        editor={editor}
        onChoosePosition={() => setMobilePanelOpen(false)}
      />
    ) : (
      <CvDesignPanel
        editor={editor}
        panel={state.panel ?? "design"}
        onChoosePosition={() => setMobilePanelOpen(false)}
      />
    );
  const panelTitle =
    state.panel === "layout"
      ? "Bố cục CV"
      : state.panel === "sections"
        ? "Thêm mục lớn"
        : "Thiết kế & Font";
  const avatarNode = documentBlocks(snapshotContent(editor.getJSON())).find(
    (node) => node.type === "cvAvatar",
  );
  const avatarAsset = state.assets.find(
    (asset) => asset.id === avatarNode?.attrs?.avatarAssetId,
  );
  const templateName =
    TEMPLATE_NAMES[Number(initial.content.attrs?.templateId?.slice(-1)) - 1];
  const leave = () => {
    if (
      !state.dirty ||
      window.confirm("CV có thay đổi chưa lưu. Bạn muốn rời editor?")
    )
      router.push("/candidate/cv");
  };
  return (
    <div className="cv-editor-app" data-exporting={state.exporting}>
      <style>{CV_DOCUMENT_CSS}</style>
      {(state.status === "saving" || state.uploading || state.exporting) && <ActionFeedback variant="loading" title={state.status === "saving" ? "Đang lưu CV…" : state.uploading ? "Đang tải ảnh lên…" : "Đang xuất PDF…"} />}
      <header className="cv-editor-header">
        <button
          type="button"
          aria-label="Trở về CV của tôi"
          className="cv-back-button"
          onClick={leave}
        >
          <ArrowLeft size={19} />
        </button>
        <div className="cv-editor-heading">
          <label className="sr-only" htmlFor="cv-title">
            Tên CV
          </label>
          <input
            id="cv-title"
            value={state.title}
            maxLength={150}
            onChange={(event) => {
              store.setState({ title: event.target.value });
              syncDirty(store, editor);
            }}
          />
          <p>
            <FileText size={11} />
            {templateName}
            <span>•</span>
            <span role="status">
              {state.status === "saving" ? (
                "Đang lưu…"
              ) : state.dirty ? (
                "Có thay đổi chưa lưu"
              ) : (
                <>
                  <Check size={12} /> Đã lưu
                </>
              )}
            </span>
          </p>
        </div>
        <div className="cv-history">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Hoàn tác"
            disabled={!history?.undo || state.exporting}
            onClick={() => editor.chain().focus().undo().run()}
          >
            <Undo2 />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Làm lại"
            disabled={!history?.redo || state.exporting}
            onClick={() => editor.chain().focus().redo().run()}
          >
            <Redo2 />
          </Button>
        </div>
        <Button
          variant="outline"
          aria-label="Xem trước CV"
          onClick={() => store.setState({ previewOpen: true })}
        >
          <Eye />
          <span className="hidden sm:inline">Xem trước</span>
        </Button>
        <Button
          variant="outline"
          loading={state.exporting}
          disabled={state.status !== "idle" || state.uploading}
          onClick={() => void session.exportPdf()}
        >
          <Download />
          <span className="hidden sm:inline">Tải PDF</span>
        </Button>
        <Button
          loading={state.status === "saving"}
          disabled={
            state.status !== "idle" || state.uploading || state.exporting
          }
          onClick={() => void session.save()}
        >
          <Save />
          Lưu
        </Button>
      </header>
      <div className="cv-editor-controls">
        <div className="cv-editor-subnav">
          <div className="flex gap-2">
            <button
              className={state.panel === "design" ? "active" : ""}
              onClick={() => {
                store.setState({ panel: "design" });
                setMobilePanelOpen(window.innerWidth < 1024);
              }}
            >
              <Palette size={16} />
              Thiết kế & Font
            </button>
            <button
              className={state.panel === "sections" ? "active" : ""}
              onClick={() => {
                store.setState({ panel: "sections" });
                setMobilePanelOpen(window.innerWidth < 1024);
              }}
            >
              <Plus size={16} />
              Thêm mục
            </button>
            <button
              className={state.panel === "layout" ? "active" : ""}
              onClick={() => {
                store.setState({ panel: "layout" });
                setMobilePanelOpen(window.innerWidth < 1024);
              }}
            >
              <Columns2 size={16} /> Bố cục CV
            </button>
          </div>
        </div>
        <CvEditorToolbar editor={editor} disabled={state.exporting} />
      </div>
      {state.message && (
        <ActionFeedback dismissible={!["conflict", "unknown"].includes(state.status)} title={state.message} variant={state.message.startsWith("Đã ") ? "success" : "error"} actions={["conflict", "unknown"].includes(state.status) && (
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void session.saveCopy()}>
                Lưu thành CV mới
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void session.reload()}
              >
                Nạp bản đã lưu
              </Button>
              {state.status === "unknown" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void session.checkSave()}
                >
                  Kiểm tra trạng thái lưu
                </Button>
              )}
            </div>
          )} />
      )}
      <div className="cv-editor-body" inert={state.exporting}>
        <aside className="cv-editor-sidebar">
          <div className="cv-panel-heading">
            {panelTitle}
            <span>Toàn CV</span>
          </div>
          {panel}
        </aside>
        <div ref={canvasRef} className="cv-editor-canvas">
          <div className="cv-canvas-caption">
            <span>CV CỦA BẠN</span>
            <span>A4 · Chỉnh sửa trực tiếp</span>
          </div>
          <div
            className="cv-editor-paper-shell"
            style={{ zoom } as CSSProperties}
          >
            <div
              className="cv-editor-paper"
              data-template={initial.content.attrs!.templateId}
              data-layout={layout.mode}
              style={
                {
                  ...designVariables(design),
                  "--cv-left-width": `${layout.leftWidthPercent}%`,
                } as CSSProperties
              }
            >
              <CvAssetsContext.Provider value={state.assets}>
                <CvEditorActionsContext.Provider
                  value={{ editAvatar: () => setAvatarOpen(true) }}
                >
                  <EditorContent editor={editor} />
                </CvEditorActionsContext.Provider>
              </CvAssetsContext.Provider>
            </div>
          </div>
          <div className="cv-canvas-footer">
            Thêm mục nhỏ bằng nút + Thêm trên từng mục lớn.
          </div>
        </div>
      </div>
      <div className="cv-zoom">
        <button
          aria-label="Thu nhỏ CV"
          onClick={() => store.setState({ zoom: Math.max(0.3, zoom - 0.1) })}
        >
          <ZoomOut size={17} />
        </button>
        <span>{Math.round(zoom * 100)}%</span>
        <button
          aria-label="Phóng to CV"
          onClick={() => store.setState({ zoom: Math.min(1.2, zoom + 0.1) })}
        >
          <ZoomIn size={17} />
        </button>
      </div>
      <Modal
        open={
          mobilePanelOpen &&
          typeof window !== "undefined" &&
          window.innerWidth < 1024
        }
        onOpenChange={setMobilePanelOpen}
      >
        <ModalContent title={panelTitle} className="cv-panel-dialog" bodyClassName="mt-4">{panel}</ModalContent>
      </Modal>
      {avatarOpen && avatarNode && (
        <CvAvatarDialog
          asset={avatarAsset}
          initialFrame={avatarNode.attrs?.frame ?? DEFAULT_AVATAR_FRAME}
          templateId={initial.content.attrs!.templateId!}
          uploading={state.uploading}
          onClose={() => setAvatarOpen(false)}
          onApply={async (file, frame) => {
            if (file) return !!(await session.upload(file, frame));
            updateAvatar(
              editor,
              avatarNode.attrs?.avatarAssetId ?? null,
              frame,
            );
            return true;
          }}
        />
      )}
      <Modal
        open={state.previewOpen}
        onOpenChange={(previewOpen) => store.setState({ previewOpen })}
      >
        <ModalContent
          title="Xem trước CV"
          className="cv-preview-dialog"
          headerClassName="sr-only"
          bodyClassName="cv-preview-body"
        >
          <div ref={previewViewportRef} className="cv-preview-viewport">
            <div
              className="cv-preview-paper"
              style={
                { zoom: Math.min(1, previewWidth / 794) } as CSSProperties
              }
              dangerouslySetInnerHTML={{
                __html: renderCvHtml(
                  snapshotContent(editor.getJSON()),
                  state.assets,
                ),
              }}
            />
          </div>
        </ModalContent>
      </Modal>
    </div>
  );
}
