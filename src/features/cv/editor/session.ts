"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { cvKeys } from "../query-keys";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { Editor } from "@tiptap/core";
import { ApiError } from "@/lib/api/errors";
import {
  contentSchema,
  assetSchema,
  type CvAsset,
  type CvDocument,
} from "@/lib/cv-document/model";
import {
  contentFingerprint,
  snapshotContent,
} from "@/lib/cv-document/renderer";
import {
  createEditorDocument,
  downloadEditorPdf,
  openEditorDocument,
  saveEditorDocument,
  uploadEditorAvatar,
} from "../services/cv-documents";
import { updateAvatar } from "./extensions";
import type { CvAvatarFrame } from "@/lib/cv-document/layout";

type SessionState = {
  baseline: CvDocument;
  title: string;
  assets: CvAsset[];
  dirty: boolean;
  status: "idle" | "saving" | "conflict" | "unknown";
  message: string;
  previewOpen: boolean;
  panel: "design" | "sections" | "layout" | null;
  zoom: number | null;
  exporting: boolean;
  uploading: boolean;
};
export function createEditorSession(document: CvDocument) {
  return createStore<SessionState>(() => ({
    baseline: document,
    title: document.title,
    assets: document.assets,
    dirty: false,
    status: "idle",
    message: "",
    previewOpen: false,
    panel: "design",
    zoom: null,
    exporting: false,
    uploading: false,
  }));
}
type SessionStore = ReturnType<typeof createEditorSession>;
function writeRecoveryDraft(store: SessionStore, editor: Editor, key: string) {
  const current = store.getState();
  try {
    if (current.dirty)
      sessionStorage.setItem(
        key,
        JSON.stringify({
          baseVersion: current.baseline.version,
          title: current.title,
          content: snapshotContent(editor.getJSON()),
          assets: current.assets,
        }),
      );
    else sessionStorage.removeItem(key);
  } catch {
    /* Storage quota must never interrupt typing or navigation. */
  }
}
export function syncDirty(store: SessionStore, editor: Editor) {
  const state = store.getState();
  const dirty =
    state.title !== state.baseline.title ||
    contentFingerprint(editor.getJSON()) !==
      contentFingerprint(state.baseline.content);
  if (dirty !== state.dirty) store.setState({ dirty });
}

/** IO is explicit. This hook never saves from onUpdate, preview or undo. */
export function useEditorSession(
  store: SessionStore,
  editor: Editor | null,
  userId: string,
) {
  const state = useStore(store);
  const router = useRouter();
  const queryClient = useQueryClient();
  const recoveryKey = `talentai:cv:${userId}:${state.baseline.id}`;
  const pendingSave = useRef<{
    title: string;
    content: CvDocument["content"];
    expectedVersion: number;
  } | null>(null);
  const copyRequestId = useRef(crypto.randomUUID());
  useEffect(() => {
    if (!editor) return;
    let timer: ReturnType<typeof setTimeout>;
    const backup = () => {
      clearTimeout(timer);
      timer = setTimeout(
        () => writeRecoveryDraft(store, editor, recoveryKey),
        700,
      );
    };
    const unsubscribe = store.subscribe(backup);
    editor.on("update", backup);
    try {
      const raw = sessionStorage.getItem(recoveryKey);
      if (raw) {
        const draft: unknown = JSON.parse(raw);
        if (
          draft &&
          typeof draft === "object" &&
          "content" in draft &&
          "title" in draft &&
          typeof draft.title === "string" &&
          "baseVersion" in draft &&
          contentSchema.safeParse(draft.content).success &&
          contentSchema.parse(draft.content).attrs?.templateId ===
            store.getState().baseline.content.attrs?.templateId &&
          window.confirm(
            "Có bản nháp chưa lưu trong tab này. Bạn muốn khôi phục?",
          )
        ) {
          editor.commands.setContent(contentSchema.parse(draft.content));
          store.setState({
            assets:
              "assets" in draft
                ? assetSchema.array().parse(draft.assets)
                : store.getState().assets,
            title: draft.title,
            dirty: true,
            status:
              draft.baseVersion === store.getState().baseline.version
                ? "idle"
                : "conflict",
            message:
              draft.baseVersion === store.getState().baseline.version
                ? "Đã khôi phục bản nháp trên thiết bị."
                : "Bản nháp dựa trên phiên bản cũ. Hãy lưu thành CV mới để giữ nội dung.",
          });
        }
      }
    } catch {
      /* An invalid local draft is ignored; the server document stays available. */
    }
    const beforeUnload = (event: BeforeUnloadEvent) => {
      writeRecoveryDraft(store, editor, recoveryKey);
      if (store.getState().dirty) event.preventDefault();
    };
    const guardNavigation = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a[href]");
      if (
        link &&
        store.getState().dirty &&
        !window.confirm(
          "CV có thay đổi chưa lưu. Rời trang và giữ bản nháp trên tab này?",
        )
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", guardNavigation, true);
    return () => {
      if (!editor.isDestroyed) writeRecoveryDraft(store, editor, recoveryKey);
      clearTimeout(timer);
      unsubscribe();
      editor.off("update", backup);
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", guardNavigation, true);
    };
    // A server response updates baseline but must never rehydrate a live editor.
  }, [editor, recoveryKey, store]);

  async function save(): Promise<CvDocument | undefined> {
    if (!editor || editor.view.composing || store.getState().status !== "idle")
      return;
    const current = store.getState();
    const content = snapshotContent(editor.getJSON());
    if (
      !current.title.trim() ||
      current.title.trim().length > 150 ||
      !contentSchema.safeParse(content).success
    ) {
      store.setState({
        message: "Kiểm tra tên CV (1–150 ký tự) và nội dung trước khi lưu.",
      });
      return;
    }
    store.setState({ status: "saving", message: "" });
    pendingSave.current = {
      title: current.title.trim(),
      content,
      expectedVersion: current.baseline.version,
    };
    try {
      const saved = await saveEditorDocument(current.baseline.id, {
        expectedVersion: current.baseline.version,
        schemaVersion: 1,
        title: current.title.trim(),
        content,
      });
      store.setState({
        baseline: saved,
        ...(store.getState().title === current.title
          ? { title: saved.title }
          : {}),
        status: "idle",
        message: "Đã lưu CV vào tài khoản.",
      });
      syncDirty(store, editor);
      if (!store.getState().dirty) {
        try {
          sessionStorage.removeItem(recoveryKey);
        } catch {
          /* Optional local storage. */
        }
      }
      queryClient.setQueryData(cvKeys.editorDetail(userId, saved.id), saved);
      await queryClient.invalidateQueries({
        queryKey: ["cv-editor", userId, "list"],
      });
      pendingSave.current = null;
      return saved;
    } catch (error) {
      const status =
        error instanceof ApiError && error.status === 409
          ? "conflict"
          : error instanceof ApiError
            ? "idle"
            : "unknown";
      store.setState({
        status,
        message:
          status === "conflict"
            ? "CV đã thay đổi ở tab khác. Bản đang chỉnh vẫn được giữ nguyên."
            : status === "unknown"
              ? "Chưa xác định server đã lưu hay chưa. Kiểm tra trạng thái trước khi lưu tiếp."
              : error instanceof Error
                ? error.message
                : "Không thể lưu CV. Vui lòng thử lại.",
      });
    }
  }
  async function reload() {
    if (
      !editor ||
      (store.getState().dirty &&
        !window.confirm(
          "Nạp bản đã lưu sẽ thay thế nội dung đang chỉnh. Bạn đồng ý?",
        ))
    )
      return;
    try {
      const document = await openEditorDocument(state.baseline.id);
      sessionStorage.removeItem(recoveryKey);
      store.setState({ dirty: false });
      // Reload intentionally starts a new editor session, resetting history.
      window.location.reload();
      return document;
    } catch {
      store.setState({
        message: "Không tải được bản đã lưu. Bản đang chỉnh vẫn còn.",
      });
    }
  }
  async function checkSave() {
    if (!editor) return;
    try {
      const remote = await openEditorDocument(state.baseline.id);
      const sent = pendingSave.current;
      const matches =
        sent &&
        remote.version === sent.expectedVersion + 1 &&
        remote.title === sent.title &&
        contentFingerprint(remote.content) === contentFingerprint(sent.content);
      if (matches) {
        store.setState({
          baseline: remote,
          status: "idle",
          message: "Đã xác nhận bản trên server.",
        });
        syncDirty(store, editor);
        pendingSave.current = null;
      } else if (remote.version === state.baseline.version)
        store.setState({
          status: "idle",
          message: "Server chưa có bản mới. Bạn có thể thử Lưu lại.",
        });
      else
        store.setState({
          status: "conflict",
          message:
            "Server có bản khác. Hãy giữ bản này bằng cách lưu thành CV mới.",
        });
    } catch {
      store.setState({
        message: "Chưa kết nối được server. Hãy kiểm tra lại sau.",
      });
    }
  }
  async function saveCopy() {
    if (!editor) return;
    try {
      const document = await createEditorDocument({
        clientRequestId: copyRequestId.current,
        title: `${store.getState().title.slice(0, 135)} - bản sao`,
        source: {
          kind: "content",
          schemaVersion: 1,
          content: snapshotContent(editor.getJSON()),
        },
      });
      store.setState({ dirty: false });
      router.push(`/candidate/cv/editor/${document.id}`);
    } catch {
      store.setState({
        message: "Không tạo được bản sao. Bản đang chỉnh vẫn được giữ.",
      });
    }
  }
  async function upload(file: File, frame?: CvAvatarFrame) {
    if (!editor) return;
    if (
      !file.size ||
      file.size > 2 * 1024 * 1024 ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    ) {
      store.setState({ message: "Chọn ảnh JPEG/PNG/WebP không quá 2 MB." });
      return;
    }
    store.setState({ uploading: true, message: "" });
    try {
      const asset = await uploadEditorAvatar(state.baseline.id, file);
      store.setState({ assets: [...store.getState().assets, asset] });
      updateAvatar(editor, asset.id, frame);
      return true;
    } catch {
      store.setState({
        message:
          "Không tải được ảnh. Ảnh cũ được giữ nguyên; hãy chọn lại để thử.",
      });
      return false;
    } finally {
      store.setState({ uploading: false });
    }
  }
  async function exportPdf() {
    if (
      !editor ||
      store.getState().exporting ||
      store.getState().status !== "idle"
    )
      return;
    if (
      store.getState().dirty &&
      !window.confirm("Lưu các thay đổi và tải PDF của bản vừa lưu?")
    )
      return;
    store.setState({ exporting: true });
    editor.setEditable(false);
    try {
      const saved = store.getState().dirty
        ? await save()
        : store.getState().baseline;
      if (!saved) return;
      const blob = await downloadEditorPdf(saved.id, saved.version);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${saved.title.replace(/[<>:"/\\|?*]/g, "_")}.pdf`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      store.setState({
        message: "Xuất PDF thất bại. CV đã lưu vẫn được giữ; vui lòng thử lại.",
      });
    } finally {
      store.setState({ exporting: false });
      editor.setEditable(true);
    }
  }
  return { state, save, reload, checkSave, saveCopy, upload, exportPdf };
}
