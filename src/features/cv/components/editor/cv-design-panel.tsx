"use client";
import { useId } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { Plus, Upload, X } from "lucide-react";
import { Button } from "@/components/ui";
import {
  DEFAULT_DESIGN,
  SECTION_LABELS,
  type CvDesign,
  type CvLocale,
} from "@/lib/cv-document/model";
import {
  addSection,
  updateAvatar,
  updateDesign,
  updateLocale,
} from "../../editor/extensions";

export function CvDesignPanel({
  editor,
  panel,
  uploading,
  upload,
}: {
  editor: Editor;
  panel: "design" | "sections";
  uploading: boolean;
  upload: (file: File) => Promise<void>;
}) {
  const panelId = useId();
  const values = useEditorState({
    editor,
    selector: ({ editor }) => ({
      design: editor.state.doc.attrs.design as CvDesign,
      locale: editor.state.doc.attrs.locale as CvLocale,
      count: editor.state.doc.childCount - 1,
    }),
  });
  const design = values.design ?? DEFAULT_DESIGN;
  if (panel === "sections")
    return (
      <div className="cv-panel-body">
        <p className="text-sm text-muted-foreground">
          Thêm mục lớn vào cuối CV. Trong từng mục, nhấn <strong>+ Thêm</strong>{" "}
          để tạo mục nhỏ.
        </p>
        <div className="mt-5 space-y-2">
          {Object.entries(SECTION_LABELS).map(([kind, labels]) => (
            <button
              className="cv-section-choice"
              key={kind}
              type="button"
              disabled={values.count >= 20}
              onClick={() => addSection(editor, kind)}
            >
              <Plus size={16} />
              <span>{labels.vi}</span>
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
          Chỉ đổi Học vấn, Kinh nghiệm… Giữ nguyên thời gian và nội dung của
          bạn.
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
            disabled={uploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
              event.target.value = "";
            }}
          />
        </label>
        <Button
          variant="ghost"
          className="mt-2 w-full"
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
