"use client";
import { useEditorState, type Editor } from "@tiptap/react";
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  RemoveFormatting,
} from "lucide-react";

export function CvEditorToolbar({
  editor,
  disabled = false,
}: {
  editor: Editor;
  disabled?: boolean;
}) {
  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      bullet: editor.isActive("bulletList"),
      ordered: editor.isActive("orderedList"),
      inDescription: editor.isActive("cvField", { key: "desc" }),
      font: String(editor.getAttributes("textStyle").fontFamily ?? "Inter"),
      size: String(editor.getAttributes("textStyle").fontSize ?? "13px"),
      color: String(editor.getAttributes("textStyle").color ?? "#252134"),
    }),
  });
  const inDescription = active.inDescription;
  const button = (
    label: string,
    icon: React.ReactNode,
    action: () => void,
    pressed?: boolean,
    disabled = false,
  ) => (
    <button
      key={label}
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={action}
    >
      {icon}
    </button>
  );
  return (
    <div
      className="cv-format-toolbar"
      inert={disabled}
      role="toolbar"
      aria-label="Định dạng văn bản đang chọn"
    >
      <span className="cv-toolbar-hint">Văn bản</span>
      <select
        aria-label="Font văn bản đang chọn"
        value={active.font}
        onChange={(event) =>
          editor.chain().focus().setFontFamily(event.target.value).run()
        }
      >
        {["Inter", "Arial", "Georgia"].map((font) => (
          <option key={font}>{font}</option>
        ))}
      </select>
      <select
        aria-label="Cỡ chữ văn bản đang chọn"
        value={active.size}
        onChange={(event) =>
          editor.chain().focus().setFontSize(event.target.value).run()
        }
      >
        {[9, 10, 11, 12, 13, 14, 16, 18, 24, 30, 36].map((size) => (
          <option key={size} value={`${size}px`}>
            {size}px
          </option>
        ))}
      </select>
      <span className="cv-toolbar-divider" />
      {button(
        "In đậm",
        <Bold size={17} />,
        () => {
          editor.chain().focus().toggleBold().run();
        },
        active.bold,
      )}
      {button(
        "In nghiêng",
        <Italic size={17} />,
        () => {
          editor.chain().focus().toggleItalic().run();
        },
        active.italic,
      )}
      {button(
        "Gạch chân",
        <Underline size={17} />,
        () => {
          editor.chain().focus().toggleUnderline().run();
        },
        active.underline,
      )}
      <input
        aria-label="Màu chữ đang chọn"
        type="color"
        value={active.color}
        onChange={(event) =>
          editor.chain().focus().setColor(event.target.value).run()
        }
      />
      <span className="cv-toolbar-divider" />
      {button(
        "Danh sách dấu đầu dòng",
        <List size={18} />,
        () => {
          editor.chain().focus().toggleBulletList().run();
        },
        active.bullet,
        !inDescription,
      )}
      {button(
        "Danh sách đánh số",
        <ListOrdered size={18} />,
        () => {
          editor.chain().focus().toggleOrderedList().run();
        },
        active.ordered,
        !inDescription,
      )}
      {(
        [
          ["left", "Căn trái", AlignLeft],
          ["center", "Căn giữa", AlignCenter],
          ["right", "Căn phải", AlignRight],
          ["justify", "Căn đều", AlignJustify],
        ] as const
      ).map(([alignment, label, Icon]) =>
        button(label, <Icon size={17} />, () => {
          editor.chain().focus().setTextAlign(alignment).run();
        }),
      )}
      {button("Bỏ định dạng riêng", <RemoveFormatting size={17} />, () => {
        editor.chain().focus().unsetAllMarks().unsetTextAlign().run();
      })}
    </div>
  );
}
