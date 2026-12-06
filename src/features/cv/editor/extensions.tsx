"use client";

import { createContext, useContext, type CSSProperties } from "react";
import Image from "next/image";
import { closeHistory, isHistoryTransaction } from "@tiptap/pm/history";
import { Node, type Editor, mergeAttributes } from "@tiptap/core";
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TextStyleKit } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import Document from "@tiptap/extension-document";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { Fragment, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Selection } from "@tiptap/pm/state";
import {
  changeCvLayout,
  CV_BLOCK_TYPES,
  DEFAULT_AVATAR_FRAME,
  DEFAULT_LAYOUT,
  documentBlocks,
  hasProfileGroup,
  type CvAvatarFrame,
  type CvLayout,
} from "@/lib/cv-document/layout";
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";
import {
  changeLocale,
  contactLabel,
  contentSchema,
  createItem,
  DEFAULT_DESIGN,
  FIELD_PLACEHOLDERS,
  CONTACT_LABELS,
  fieldPlaceholder,
  nodeText,
  skillLevelPercent,
  type CvNode,
  type CvAsset,
  type CvDesign,
  type CvLocale,
} from "@/lib/cv-document/model";
import { snapshotContent } from "@/lib/cv-document/renderer";
import { cvDragPlugin, startCvDrag, startCvPointerDrag } from "./drag-and-drop";

export const CvAssetsContext = createContext<CvAsset[]>([]);
export const CvEditorActionsContext = createContext({ editAvatar: () => {} });

/** Pasted content keeps text, emphasis and lists, never foreign layouts or inline CSS. */
export function sanitizePastedHtml(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  template.content
    .querySelectorAll(
      "script,style,iframe,img,svg,math,object,embed,video,audio,link,meta",
    )
    .forEach((element) => element.remove());
  for (const element of template.content.querySelectorAll("*")) {
    for (const attribute of Array.from(element.attributes))
      element.removeAttribute(attribute.name);
  }
  return template.innerHTML;
}

function findNode(editor: Editor, id: string) {
  let found: { node: ProseMirrorNode; position: number } | undefined;
  editor.state.doc.descendants((node, position) => {
    if (node.attrs.id === id) found = { node, position };
  });
  return found;
}

/** All structural controls share this one transaction; IDs and field groups stay intact. */
export function changeStructure(
  editor: Editor,
  id: string,
  action: "up" | "down" | "delete" | "add" | string,
) {
  const found = findNode(editor, id);
  if (!found) return;
  if (action === "delete" && found.node.type.name === "cvHeader") return;
  editor.view.dispatch(closeHistory(editor.state.tr));
  if (action === "add") {
    if (found.node.attrs.kind === "basics") return;
    const item = editor.schema.nodeFromJSON(
      createItem(String(found.node.attrs.kind)),
    );
    editor.view.dispatch(
      editor.state.tr.insert(found.position + found.node.nodeSize - 1, item),
    );
    return;
  }
  const resolved = editor.state.doc.resolve(found.position);
  const siblings: ProseMirrorNode[] = [];
  resolved.parent.forEach((child) => siblings.push(child));
  const index = siblings.findIndex((node) => node.attrs.id === id);
  const target =
    action === "up"
      ? index - 1
      : action === "down"
        ? index + 1
        : siblings.findIndex((node) => node.attrs.id === action);
  if (
    action !== "delete" &&
    (target < 0 ||
      target >= siblings.length ||
      (found.node.type.name === "cvItem"
        ? siblings[target].type.name !== "cvItem"
        : !CV_BLOCK_TYPES.includes(siblings[target].type.name)))
  )
    return;
  siblings.splice(index, 1);
  if (action !== "delete") siblings.splice(target, 0, found.node);
  const start = resolved.start();
  editor.view.dispatch(
    editor.state.tr
      .replaceWith(
        start,
        start + resolved.parent.content.size,
        Fragment.fromArray(siblings),
      )
      .scrollIntoView(),
  );
}
export function updateDesign(editor: Editor, changes: Partial<CvDesign>) {
  editor.view.dispatch(closeHistory(editor.state.tr));
  editor.view.dispatch(
    editor.state.tr.setDocAttribute("design", {
      ...editor.state.doc.attrs.design,
      ...changes,
    }),
  );
}
export function updateLocale(editor: Editor, locale: CvLocale) {
  editor.view.dispatch(closeHistory(editor.state.tr));
  const translated = changeLocale(snapshotContent(editor.getJSON()), locale);
  const headings = new Map(
    documentBlocks(translated)
      .filter((node) => node.type === "cvSection")
      .map((node) => [node.content![0].attrs!.id, node.content![0]]),
  );
  const transaction = editor.state.tr
    .setDocAttribute("locale", locale)
    .setMeta("cvSystem", true);
  const replacements: { position: number; node: ProseMirrorNode }[] = [];
  editor.state.doc.descendants((node, position) => {
    if (headings.has(node.attrs.id)) replacements.push({ position, node });
  });
  for (const { node, position } of replacements.reverse()) {
    const next = headings.get(node.attrs.id)!;
    if (node.textContent !== nodeText(next))
      transaction.replaceWith(
        position + 1,
        position + node.nodeSize - 1,
        Fragment.fromJSON(editor.schema, next.content),
      );
  }
  editor.view.dispatch(transaction);
}
export function updateAvatar(
  editor: Editor,
  assetId: string | null,
  frame?: CvAvatarFrame,
) {
  let avatar: { node: ProseMirrorNode; position: number } | undefined;
  editor.state.doc.descendants((node, position) => {
    if (node.type.name === "cvAvatar") avatar = { node, position };
  });
  if (!avatar) return;
  editor.view.dispatch(
    closeHistory(editor.state.tr).setNodeMarkup(avatar.position, undefined, {
      ...avatar.node.attrs,
      avatarAssetId: assetId,
      ...(frame ? { frame } : {}),
    }),
  );
}
export function updateLayout(editor: Editor, changes: Partial<CvLayout>) {
  const current = snapshotContent(editor.getJSON());
  const previous = current.attrs?.layout ?? DEFAULT_LAYOUT;
  if (changes.mode && changes.mode !== previous.mode) {
    const next = changeCvLayout(current, changes.mode);
    const transaction = closeHistory(editor.state.tr)
      .replaceWith(
        0,
        editor.state.doc.content.size,
        Fragment.fromJSON(editor.schema, next.content),
      )
      .setDocAttribute("layout", next.attrs!.layout);
    editor.view.dispatch(
      transaction.setSelection(Selection.near(transaction.doc.resolve(2))),
    );
  } else
    editor.view.dispatch(
      editor.state.tr.setDocAttribute("layout", { ...previous, ...changes }),
    );
}

function BlockActions({
  node,
  editor,
}: {
  node: ProseMirrorNode;
  editor: Editor;
}) {
  const section = node.type.name === "cvSection";
  const basics = section && node.attrs.kind === "basics";
  return (
    <div className="cv-node-actions" contentEditable={false}>
      <button
        type="button"
        onPointerDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
          startCvPointerDrag(editor, event.nativeEvent, event.currentTarget, {
            kind: "move",
            id: node.attrs.id as string,
          });
        }}
        aria-label={
          section
            ? "Kéo để di chuyển mục lớn"
            : node.type.name === "cvItem"
              ? "Kéo để di chuyển mục nhỏ"
              : `Kéo để di chuyển ${node.type.name === "cvHeader" ? "Danh thiếp" : "Ảnh đại diện"}`
        }
        draggable={false}
        className="cv-drag-handle"
        onDragStart={(event) => {
          event.stopPropagation();
          startCvDrag(editor, event.dataTransfer, {
            kind: "move",
            id: node.attrs.id as string,
          });
        }}
      >
        <GripVertical size={13} />
      </button>
      <button
        type="button"
        aria-label={section ? "Đưa mục lên" : "Đưa mục nhỏ lên"}
        onClick={() => changeStructure(editor, node.attrs.id as string, "up")}
      >
        <ArrowUp size={13} />
      </button>
      <button
        type="button"
        aria-label={section ? "Đưa mục xuống" : "Đưa mục nhỏ xuống"}
        onClick={() => changeStructure(editor, node.attrs.id as string, "down")}
      >
        <ArrowDown size={13} />
      </button>
      {basics && <ContactSettings node={node} editor={editor} />}
      {section && !basics && (
        <button
          type="button"
          onClick={() =>
            changeStructure(editor, node.attrs.id as string, "add")
          }
        >
          <Plus size={13} /> Thêm
        </button>
      )}
      {node.type.name !== "cvHeader" && (
        <button
          type="button"
          aria-label={
            section
              ? "Xóa mục lớn"
              : node.type.name === "cvAvatar"
                ? "Xóa ảnh đại diện"
                : "Xóa mục nhỏ"
          }
          onClick={() => {
            if (
              !node.textContent.trim() ||
              window.confirm(
                section
                  ? "Xóa mục lớn và toàn bộ mục nhỏ bên trong? Có thể Hoàn tác."
                  : "Xóa mục nhỏ này? Có thể Hoàn tác.",
              )
            )
              changeStructure(editor, node.attrs.id as string, "delete");
          }}
        >
          <Trash2 size={13} />
        </button>
      )}
    </div>
  );
}
function GroupView({ node, editor, decorations }: NodeViewProps) {
  const section = node.type.name === "cvSection";
  const skillLevel = section
    ? undefined
    : skillLevelPercent(node.toJSON() as CvNode);
  const contactItem =
    !section &&
    Object.hasOwn(CONTACT_LABELS, String(node.firstChild?.attrs.key));
  const active = decorations.some(
    (decoration) => decoration.spec.cvActive === true,
  );
  return (
    <NodeViewWrapper
      className={`${section ? "cv-section" : "cv-item"}${active ? " cv-active" : ""}`}
      data-node-id={node.attrs.id as string}
      data-section-kind={section ? (node.attrs.kind as string) : undefined}
      data-skill-level={skillLevel}
      style={
        skillLevel === undefined
          ? undefined
          : { "--cv-skill-level": `${skillLevel}%` } as CSSProperties
      }
    >
      {!contactItem && <BlockActions node={node} editor={editor} />}
      <NodeViewContent
        className={section ? "cv-section-content" : "cv-item-content"}
      />
    </NodeViewWrapper>
  );
}
function ContactSettings({
  node,
  editor,
}: {
  node: ProseMirrorNode;
  editor: Editor;
}) {
  const fields: ProseMirrorNode[] = [];
  node.child(1).forEach((child) => fields.push(child));
  return (
    <details className="cv-contact-settings">
      <summary aria-label="Tùy chỉnh thông tin cơ bản">
        <Settings2 size={14} /> Các trường hiển thị
      </summary>
      <div className="cv-contact-options">
        {fields.map((field) => (
          <label key={field.attrs.id as string}>
            <input
              type="checkbox"
              checked={field.attrs.hidden !== true}
              onChange={(event) => {
                const found = findNode(editor, field.attrs.id as string);
                if (found)
                  editor.view.dispatch(
                    closeHistory(editor.state.tr).setNodeMarkup(
                      found.position,
                      undefined,
                      { ...found.node.attrs, hidden: !event.target.checked },
                    ),
                  );
              }}
            />
            {CONTACT_LABELS[field.attrs.key as string]}
          </label>
        ))}
      </div>
    </details>
  );
}
function HeaderView({ node, editor, decorations }: NodeViewProps) {
  return (
    <NodeViewWrapper
      className={`cv-header${decorations.some((decoration) => decoration.spec.cvActive === true) ? " cv-active" : ""}`}
      data-node-id={node.attrs.id as string}
    >
      <BlockActions node={node} editor={editor} />
      <span className="cv-block-label" contentEditable={false}>
        Danh thiếp
      </span>
      <NodeViewContent className="cv-header-content" />
    </NodeViewWrapper>
  );
}
function AvatarView({ node, editor, decorations }: NodeViewProps) {
  const assets = useContext(CvAssetsContext);
  const actions = useContext(CvEditorActionsContext);
  const asset = assets.find((item) => item.id === node.attrs.avatarAssetId);
  const frame = node.attrs.frame as CvAvatarFrame;
  return (
    <NodeViewWrapper
      className={`cv-avatar-block${decorations.some((decoration) => decoration.spec.cvActive === true) ? " cv-active" : ""}`}
      data-node-id={node.attrs.id as string}
      contentEditable={false}
    >
      <BlockActions node={node} editor={editor} />
      <button
        type="button"
        className="cv-avatar-edit"
        aria-label="Cập nhật ảnh đại diện"
        onClick={actions.editAvatar}
      >
        <div
          className="cv-avatar-frame"
          style={{ width: frame.widthPercent + "%" }}
        >
          {asset ? (
            <Image
              unoptimized
              width={asset.width}
              height={asset.height}
              className="cv-avatar"
              src={asset.url}
              alt="Ảnh đại diện CV"
              style={{
                objectPosition: frame.positionX + "% " + frame.positionY + "%",
                transform: "scale(" + frame.scale + ")",
                transformOrigin: frame.positionX + "% " + frame.positionY + "%",
              }}
            />
          ) : (
            <span className="cv-avatar-empty">
              <span>Thêm ảnh</span>
            </span>
          )}
        </div>
        <span className="cv-avatar-edit-label">Sửa ảnh</span>
      </button>
    </NodeViewWrapper>
  );
}
function ColumnView({ node, editor }: NodeViewProps) {
  const profile =
    editor.state.doc.attrs.templateId === "modern-2" &&
    hasProfileGroup(node.toJSON());
  return (
    <NodeViewWrapper
      className="cv-column"
      data-column={node.attrs.key as string}
      data-empty={node.childCount === 0}
      data-profile={profile}
    >
      <NodeViewContent className="cv-column-content" />
    </NodeViewWrapper>
  );
}
const Column = Node.create({
  name: "cvColumn",
  content: "(cvHeader | cvAvatar | cvSection)*",
  isolating: true,
  addAttributes: () => ({ id: { default: null }, key: { default: "main" } }),
  parseHTML: () => [{ tag: "div[data-column]" }],
  renderHTML: ({ node, HTMLAttributes }) => [
    "div",
    mergeAttributes(HTMLAttributes, {
      class: "cv-column",
      "data-column": node.attrs.key,
    }),
    0,
  ],
  addNodeView: () => ReactNodeViewRenderer(ColumnView),
});
const Avatar = Node.create({
  name: "cvAvatar",
  group: "block",
  atom: true,
  selectable: true,
  addAttributes: () => ({
    id: { default: null },
    avatarAssetId: { default: null },
    frame: { default: DEFAULT_AVATAR_FRAME },
  }),
  parseHTML: () => [{ tag: "div[data-cv-avatar]" }],
  renderHTML: ({ HTMLAttributes }) => [
    "div",
    mergeAttributes(HTMLAttributes, {
      class: "cv-avatar-block",
      "data-cv-avatar": "",
    }),
  ],
  addNodeView: () =>
    ReactNodeViewRenderer(AvatarView, {
      update: ({ updateProps }) => {
        updateProps();
        return true;
      },
    }),
});
const Header = Node.create({
  name: "cvHeader",
  content: "cvField+",
  isolating: true,
  addAttributes: () => ({
    id: { default: null },
    avatarAssetId: { default: null },
  }),
  parseHTML: () => [{ tag: "header[data-cv-header]" }],
  renderHTML: ({ HTMLAttributes }) => [
    "header",
    mergeAttributes(HTMLAttributes, {
      "data-cv-header": "",
      class: "cv-header",
    }),
    0,
  ],
  addNodeView: () =>
    ReactNodeViewRenderer(HeaderView, {
      // This Tiptap release skips React updates for decoration-only changes.
      // The group border depends on those changes when the caret moves.
      update: ({ updateProps }) => {
        updateProps();
        return true;
      },
    }),
});
const Section = Node.create({
  name: "cvSection",
  content: "cvField cvItem*",
  isolating: true,
  addAttributes: () => ({ id: { default: null }, kind: { default: "custom" } }),
  parseHTML: () => [{ tag: "section[data-cv-section]" }],
  renderHTML: ({ HTMLAttributes }) => [
    "section",
    mergeAttributes(HTMLAttributes, {
      "data-cv-section": "",
      class: "cv-section",
    }),
    0,
  ],
  addNodeView: () =>
    ReactNodeViewRenderer(GroupView, {
      update: ({ updateProps }) => {
        updateProps();
        return true;
      },
    }),
});
const Item = Node.create({
  name: "cvItem",
  content: "cvField+",
  isolating: true,
  addAttributes: () => ({ id: { default: null } }),
  parseHTML: () => [{ tag: "div[data-cv-item]" }],
  renderHTML: ({ HTMLAttributes }) => [
    "div",
    mergeAttributes(HTMLAttributes, { "data-cv-item": "", class: "cv-item" }),
    0,
  ],
  addNodeView: () =>
    ReactNodeViewRenderer(GroupView, {
      update: ({ updateProps }) => {
        updateProps();
        return true;
      },
    }),
});
const Field = Node.create({
  name: "cvField",
  content: "(paragraph | bulletList | orderedList)+",
  isolating: true,
  addAttributes: () => ({
    id: { default: null },
    key: { default: "desc" },
    labelKey: { default: null },
    labelMode: { default: null },
    hidden: { default: null, renderHTML: () => ({}) },
  }),
  parseHTML: () => [{ tag: "div[data-key]" }],
  renderHTML: ({ node, HTMLAttributes }) => [
    "div",
    mergeAttributes(HTMLAttributes, {
      class: "cv-field",
      "data-key": node.attrs.key as string,
      "data-placeholder": FIELD_PLACEHOLDERS[node.attrs.key as string],
      "data-label": CONTACT_LABELS[node.attrs.key as string],
      "data-hidden": node.attrs.hidden === true ? "true" : undefined,
      role: "textbox",
      "aria-label": FIELD_PLACEHOLDERS[node.attrs.key as string],
    }),
    0,
  ],
  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const selection = this.editor.state.selection;
        for (let depth = selection.$from.depth; depth > 0; depth--)
          if (selection.$from.node(depth).type.name === "cvField")
            return selection.$from.node(depth).attrs.key !== "desc";
        return false;
      },
    };
  },
});
const CvRoot = Document.extend({
  content: "cvColumn+",
  addAttributes: () => ({
    templateId: { default: "modern-5" },
    locale: { default: "vi" },
    design: { default: DEFAULT_DESIGN },
    layout: { default: DEFAULT_LAYOUT },
  }),
  addProseMirrorPlugins() {
    return [
      cvDragPlugin(this.editor),
      new Plugin({
        props: {
          decorations: (state) => {
            const decorations: Decoration[] = [];
            for (let depth = 1; depth <= state.selection.$from.depth; depth++) {
              const node = state.selection.$from.node(depth);
              if (
                [
                  "cvField",
                  "cvItem",
                  "cvSection",
                  "cvHeader",
                  "cvAvatar",
                ].includes(node.type.name)
              ) {
                const position = state.selection.$from.before(depth);
                decorations.push(
                  Decoration.node(
                    position,
                    position + node.nodeSize,
                    { class: "cv-active" },
                    { cvActive: true },
                  ),
                );
              }
            }
            // Resolve against this transaction's document. editor.state can still be
            // the previous document while ProseMirror computes decorations after a move.
            state.doc.descendants((node, position) => {
              if (
                node.type.name === "cvField" &&
                Object.hasOwn(CONTACT_LABELS, node.attrs.key as string)
              ) {
                decorations.push(
                  Decoration.node(position, position + node.nodeSize, {
                    "data-label": contactLabel(
                      node.attrs.key as string,
                      state.doc.attrs.locale as CvLocale,
                    )!,
                  }),
                );
              }
              if (node.type.name !== "paragraph" || node.content.size) return;
              const resolved = state.doc.resolve(position);
              let key = "desc",
                kind = "";
              for (let depth = resolved.depth; depth > 0; depth--) {
                const ancestor = resolved.node(depth);
                if (ancestor.type.name === "cvField") {
                  if (ancestor.textContent) return;
                  key = String(ancestor.attrs.key);
                }
                if (ancestor.type.name === "cvSection")
                  kind = String(ancestor.attrs.kind);
              }
              decorations.push(
                Decoration.node(position, position + node.nodeSize, {
                  class: "is-empty",
                  "data-placeholder":
                    state.doc.attrs.templateId === "modern-5" &&
                    kind === "skills" && key === "desc"
                      ? "Mức độ, ví dụ: 80%"
                      : fieldPlaceholder(key, kind),
                }),
              );
            });
            return DecorationSet.create(state.doc, decorations);
          },
        },
        filterTransaction: (transaction) =>
          !transaction.docChanged ||
          contentSchema.safeParse(snapshotContent(transaction.doc.toJSON()))
            .success,
        appendTransaction: (transactions, oldState, newState) => {
          if (
            !transactions.some((transaction) => transaction.docChanged) ||
            transactions.some(
              (transaction) =>
                transaction.getMeta("cvSystem") ||
                isHistoryTransaction(transaction),
            )
          )
            return null;
          const previous = new Map<string, string>();
          oldState.doc.descendants((node) => {
            if (node.type.name === "cvField" && node.attrs.key === "heading")
              previous.set(node.attrs.id as string, node.textContent);
          });
          const transaction = newState.tr;
          newState.doc.descendants((node, position) => {
            if (
              node.type.name === "cvField" &&
              node.attrs.key === "heading" &&
              previous.has(node.attrs.id as string) &&
              previous.get(node.attrs.id as string) !== node.textContent &&
              node.attrs.labelMode !== "custom"
            )
              transaction.setNodeMarkup(position, undefined, {
                ...node.attrs,
                labelMode: "custom",
              });
          });
          return transaction.docChanged
            ? transaction.setMeta("cvSystem", true)
            : null;
        },
      }),
    ];
  },
});
export function cvEditorExtensions() {
  return [
    CvRoot,
    Column,
    Avatar,
    Header,
    Section,
    Item,
    Field,
    StarterKit.configure({
      document: false,
      heading: false,
      blockquote: false,
      codeBlock: false,
      code: false,
      strike: false,
      link: false,
      horizontalRule: false,
      trailingNode: false,
      dropcursor: false,
      undoRedo: { depth: 100 },
    }),
    TextStyleKit.configure({ backgroundColor: false, lineHeight: false }),
    TextAlign.configure({ types: ["paragraph"], defaultAlignment: null }),
  ];
}
