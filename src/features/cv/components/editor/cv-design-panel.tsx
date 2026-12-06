"use client";
import { snapshotContent } from "@/lib/cv-document/renderer";
import { documentBlocks } from "@/lib/cv-document/layout";
import { useId } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { GripVertical, Upload, X } from "lucide-react";
import { Button } from "@/components/ui";
import {
  DEFAULT_DESIGN,
  SECTION_LABELS,
  canAddSection,
  type CvDesign,
  type CvLocale,
} from "@/lib/cv-document/model";
import {
  updateAvatar,
  updateDesign,
  updateLocale,
} from "../../editor/extensions";
import {
  chooseSectionPosition,
  chooseAvatarPosition,
  startCvDrag,
} from "../../editor/drag-and-drop";

export function CvDesignPanel({
  editor,
  panel,
  uploading,
  upload,
  onChoosePosition,
}: {
  editor: Editor;
  panel: "design" | "sections";
  uploading: boolean;
  upload: (file: File) => Promise<boolean | undefined>;
  onChoosePosition: () => void;
}) {
  const panelId = useId();
  const values = useEditorState({
    editor,
    selector: ({ editor }) => ({
      design: editor.state.doc.attrs.design as CvDesign,
      locale: editor.state.doc.attrs.locale as CvLocale,
      count: documentBlocks(snapshotContent(editor.getJSON())).filter(
        (node) => node.type === "cvSection",
      ).length,
      sections:
        documentBlocks(snapshotContent(editor.getJSON()))
          .filter((node) => node.type === "cvSection")
          .map((node) => ({
            id: String(node.attrs?.id),
            kind: String(node.attrs?.kind),
          })) ?? [],
      hasAvatar: documentBlocks(snapshotContent(editor.getJSON())).some(
        (node) => node.type === "cvAvatar",
      ),
    }),
  });
  const design = values.design ?? DEFAULT_DESIGN;
  if (panel === "sections")
    return (
      <div className="cv-panel-body">
        <p className="text-sm text-muted-foreground">
          Kéo mục vào khoảng giữa các mục trên CV. Hoặc chọn mục rồi nhấn vị trí
          chèn trên giấy.
        </p>
        <h3 className="mt-5 text-sm font-semibold">Mục có thể thêm</h3>
        <div className="mt-5 space-y-2">
          {!values.hasAvatar && (
            <button
              type="button"
              className="cv-section-choice"
              onClick={() => {
                chooseAvatarPosition(editor);
                onChoosePosition();
              }}
            >
              Ảnh đại diện
            </button>
          )}
          {Object.entries(SECTION_LABELS)
            .filter(([kind]) =>
              canAddSection(snapshotContent(editor.getJSON()), kind),
            )
            .map(([kind, labels]) => (
              <button
                className="cv-section-choice"
                key={kind}
                type="button"
                disabled={values.count >= 20}
                draggable={values.count < 20}
                onDragStart={(event) =>
                  startCvDrag(editor, event.dataTransfer, {
                    kind: "new-section",
                    sectionKind: kind,
                  })
                }
                onClick={() => {
                  chooseSectionPosition(editor, kind);
                  onChoosePosition();
                }}
              >
                <span>{labels.vi}</span>
                <GripVertical size={16} className="ml-auto" />
              </button>
            ))}
        </div>
        <h3 className="mb-3 mt-6 border-t border-border pt-5 text-sm font-semibold">
          Mục đã sử dụng
        </h3>
        <div className="space-y-2">
          <button
            type="button"
            className="cv-section-choice"
            onClick={() => {
              editor.state.doc.descendants((node, position) => {
                if (node.type.name === "cvHeader")
                  editor
                    .chain()
                    .focus()
                    .setTextSelection(position + 3)
                    .scrollIntoView()
                    .run();
              });
              onChoosePosition();
            }}
          >
            Danh thiếp
          </button>
          {values.hasAvatar && (
            <button
              type="button"
              className="cv-section-choice"
              onClick={() => {
                editor.state.doc.descendants((node, position) => {
                  if (node.type.name === "cvAvatar")
                    editor
                      .chain()
                      .focus()
                      .setNodeSelection(position)
                      .scrollIntoView()
                      .run();
                });
                onChoosePosition();
              }}
            >
              Ảnh đại diện
            </button>
          )}
          {values.sections.map((section) => (
            <button
              key={section.id}
              type="button"
              className="cv-section-choice"
              onClick={() => {
                editor.state.doc.descendants((node, position) => {
                  if (node.attrs.id === section.id)
                    editor
                      .chain()
                      .focus()
                      .setTextSelection(position + 3)
                      .scrollIntoView()
                      .run();
                });
                onChoosePosition();
              }}
            >
              {SECTION_LABELS[section.kind]?.vi}
            </button>
          ))}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Di chuyển hoặc xóa trọn mục bằng các nút trên giấy CV. Mọi thao tác
          đều có thể Hoàn tác.
        </p>
      </div>
    );
  return (
    <div className="cv-panel-body space-y-6">
      <div>
        <label htmlFor={panelId + "-locale"} className="cv-panel-label">
          Ngôn ngữ tiêu đề mục lớn
        </label>
        <select
          id={panelId + "-locale"}
          className="cv-panel-input"
          value={values.locale}
          onChange={(event) =>
            updateLocale(editor, event.target.value as CvLocale)
          }
        >
          <option value="vi">Tiếng Việt</option>
          <option value="en">Tiếng Anh</option>
          <option value="ja">Tiếng Nhật</option>
          <option value="zh">Tiếng Trung</option>
        </select>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          Đổi tiêu đề mục lớn và nhãn trong Thông tin cơ bản. Giữ nguyên nội
          dung bạn đã nhập.
        </p>
      </div>
      <div>
        <label className="cv-panel-label" htmlFor={panelId + "-font"}>
          Font toàn CV
        </label>
        <select
          id={panelId + "-font"}
          className="cv-panel-input"
          value={design.fontFamily}
          onChange={(event) =>
            updateDesign(editor, {
              fontFamily: event.target.value as CvDesign["fontFamily"],
            })
          }
        >
          {["Inter", "Arial", "Georgia"].map((font) => (
            <option key={font}>{font}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="cv-panel-label" htmlFor={panelId + "-size"}>
          Cỡ chữ <span>{design.fontSizePx}px</span>
        </label>
        <input
          id={panelId + "-size"}
          type="range"
          min="9"
          max="36"
          value={design.fontSizePx}
          onChange={(event) =>
            updateDesign(editor, { fontSizePx: Number(event.target.value) })
          }
          className="w-full accent-primary"
        />
      </div>
      <div>
        <label className="cv-panel-label" htmlFor={panelId + "-line-height"}>
          Khoảng cách dòng <span>{design.lineHeight.toFixed(1)}</span>
        </label>
        <input
          id={panelId + "-line-height"}
          type="range"
          min="1"
          max="2"
          step="0.1"
          value={design.lineHeight}
          onChange={(event) =>
            updateDesign(editor, { lineHeight: Number(event.target.value) })
          }
          className="w-full accent-primary"
        />
      </div>
      <div>
        <label className="cv-panel-label" htmlFor={panelId + "-spacing"}>
          Khoảng cách mục <span>{design.sectionSpacingPx}px</span>
        </label>
        <input
          id={panelId + "-spacing"}
          type="range"
          min="8"
          max="32"
          value={design.sectionSpacingPx}
          onChange={(event) =>
            updateDesign(editor, {
              sectionSpacingPx: Number(event.target.value),
            })
          }
          className="w-full accent-primary"
        />
      </div>
      <div>
        <label className="cv-panel-label" htmlFor={panelId + "-accent"}>
          Màu chủ đề
        </label>
        <div className="flex items-center gap-3">
          <input
            id={panelId + "-accent"}
            type="color"
            value={design.accentColor}
            onChange={(event) =>
              updateDesign(editor, { accentColor: event.target.value })
            }
          />
          <span className="text-sm text-muted-foreground">
            {design.accentColor.toUpperCase()}
          </span>
        </div>
      </div>
      <div className="border-t border-border pt-5">
        <p className="cv-panel-label">Ảnh đại diện</p>
        <label className="cv-upload-avatar">
          <Upload size={16} />
          {uploading ? "Đang tải ảnh…" : "Chọn ảnh đại diện"}
          <input
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={uploading || !values.hasAvatar}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
              event.target.value = "";
            }}
          />
        </label>
        {!values.hasAvatar && (
          <Button
            variant="outline"
            className="mt-2 w-full"
            onClick={() => {
              chooseAvatarPosition(editor);
              onChoosePosition();
            }}
          >
            Thêm mục ảnh vào CV
          </Button>
        )}
        <Button
          variant="ghost"
          className="mt-2 w-full"
          disabled={!values.hasAvatar || uploading}
          onClick={() => updateAvatar(editor, null)}
        >
          <X size={14} />
          Bỏ ảnh trên CV
        </Button>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          JPEG, PNG hoặc WebP • tối đa 2 MB. Nhấn Lưu để lưu thay đổi ảnh.
        </p>
      </div>
    </div>
  );
}
