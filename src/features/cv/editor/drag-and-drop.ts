import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { closeHistory } from "@tiptap/pm/history";
import { Plugin, PluginKey, Selection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import {
  canAddSection,
  createSection,
  SECTION_LABELS,
  type CvLocale,
} from "@/lib/cv-document/model";
import {
  CV_BLOCK_TYPES,
  DEFAULT_AVATAR_FRAME,
  documentBlocks,
} from "@/lib/cv-document/layout";
import { snapshotContent } from "@/lib/cv-document/renderer";

export type CvDragSource =
  | { kind: "new-section"; sectionKind: string }
  | { kind: "new-avatar" }
  | { kind: "move"; id: string };
type DragState = {
  source: CvDragSource;
  position: number | null;
  picking: boolean;
} | null;
type DropGroup = {
  node: ProseMirrorNode;
  position: number;
  blocks: { node: ProseMirrorNode; position: number }[];
};
const dragKey = new PluginKey<DragState>("cv-drag-and-drop");
const DRAG_TYPE = "application/talentai-cv";
const pointerSessions = new WeakMap<Editor, () => void>();

function findNode(editor: Editor, id: string) {
  let found: { node: ProseMirrorNode; position: number } | undefined;
  editor.state.doc.descendants((node, position) => {
    if (node.attrs.id === id) found = { node, position };
  });
  return found;
}
function blockElement(editor: Editor, position: number) {
  const element = editor.view.nodeDOM(position);
  if (!(element instanceof HTMLElement)) return null;
  // React's renderer wrapper is display:contents inside a column. Measure the
  // actual NodeViewWrapper rather than its zero-sized outer wrapper.
  const wrapper = element.firstElementChild;
  return wrapper instanceof HTMLElement &&
    wrapper.hasAttribute("data-node-view-wrapper")
    ? wrapper
    : element;
}
function canStart(editor: Editor, source: CvDragSource) {
  const content = snapshotContent(editor.getJSON());
  if (source.kind === "new-section")
    return canAddSection(content, source.sectionKind);
  if (source.kind === "new-avatar")
    return !documentBlocks(content).some((node) => node.type === "cvAvatar");
  return !!findNode(editor, source.id);
}
/** Items stay in their section; top-level blocks can move between columns. */
function dropGroups(editor: Editor, source: CvDragSource): DropGroup[] {
  const found =
    source.kind === "move" ? findNode(editor, source.id) : undefined;
  if (source.kind === "move" && !found) return [];
  const groups: DropGroup[] = [];
  const item = found?.node.type.name === "cvItem";
  const append = (node: ProseMirrorNode, position: number) => {
    const blocks: DropGroup["blocks"] = [];
    node.forEach((child, offset) => {
      if ((item ? ["cvItem"] : CV_BLOCK_TYPES).includes(child.type.name))
        blocks.push({ node: child, position: position + 1 + offset });
    });
    groups.push({ node, position, blocks });
  };
  if (item) {
    const resolved = editor.state.doc.resolve(found.position);
    append(resolved.parent, resolved.before());
  } else
    editor.state.doc.forEach((node, position) => {
      if (node.type.name === "cvColumn") append(node, position);
    });
  return groups;
}
function gaps(group: DropGroup) {
  return [
    ...group.blocks.map((block) => block.position),
    group.position + group.node.nodeSize - 1,
  ];
}
function insertAtGap(editor: Editor, source: CvDragSource, position: number) {
  if (
    !canStart(editor, source) ||
    !dropGroups(editor, source).some((group) => gaps(group).includes(position))
  )
    return;
  const transaction = closeHistory(editor.state.tr);
  if (source.kind === "move") {
    const found = findNode(editor, source.id)!;
    if (
      position === found.position ||
      position === found.position + found.node.nodeSize
    )
      return;
    transaction.delete(found.position, found.position + found.node.nodeSize);
    position = transaction.mapping.map(position);
    transaction.insert(position, found.node);
  } else {
    const node =
      source.kind === "new-avatar"
        ? {
            type: "cvAvatar",
            attrs: {
              id: crypto.randomUUID(),
              avatarAssetId: null,
              frame: { ...DEFAULT_AVATAR_FRAME },
            },
          }
        : createSection(
            source.sectionKind,
            editor.state.doc.attrs.locale as CvLocale,
          );
    transaction.insert(position, editor.schema.nodeFromJSON(node));
  }
  transaction.setSelection(
    Selection.near(transaction.doc.resolve(position + 1)),
  );
  editor.view.dispatch(transaction.setMeta(dragKey, null).scrollIntoView());
  editor.view.focus();
}
export function moveBlockToColumn(
  editor: Editor,
  id: string,
  columnKey: string,
  beforeId?: string,
) {
  const source: CvDragSource = { kind: "move", id };
  const group = dropGroups(editor, source).find(
    (group) => group.node.attrs.key === columnKey,
  );
  if (!group) return;
  const before = group.blocks.find((block) => block.node.attrs.id === beforeId);
  insertAtGap(editor, source, before?.position ?? gaps(group).at(-1)!);
}
export function sourceFromTransfer(
  transfer: DataTransfer,
): CvDragSource | undefined {
  try {
    const value: unknown = JSON.parse(transfer.getData(DRAG_TYPE));
    if (
      value &&
      typeof value === "object" &&
      "kind" in value &&
      value.kind === "move" &&
      "id" in value &&
      typeof value.id === "string"
    )
      return { kind: "move", id: value.id };
  } catch {
    /* External drops never become document mutations. */
  }
}
function begin(editor: Editor, source: CvDragSource, picking = false) {
  if (!canStart(editor, source)) return false;
  editor.view.dispatch(
    editor.state.tr.setMeta(dragKey, { source, position: null, picking }),
  );
  return true;
}
export function startCvDrag(
  editor: Editor,
  transfer: DataTransfer,
  source: CvDragSource,
) {
  if (!begin(editor, source)) return;
  transfer.setData(DRAG_TYPE, JSON.stringify(source));
  transfer.effectAllowed = source.kind === "move" ? "move" : "copy";
}
export function chooseSectionPosition(editor: Editor, sectionKind: string) {
  begin(editor, { kind: "new-section", sectionKind }, true);
}
export function chooseAvatarPosition(editor: Editor) {
  begin(editor, { kind: "new-avatar" }, true);
}

/** Shared hit-testing for HTML5 palette drops and pointer-based handles. */
function dragAtPoint(
  editor: Editor,
  x: number,
  y: number,
  target: Element | null,
) {
  const drag = dragKey.getState(editor.state);
  if (!drag || drag.picking) return;
  const group = dropGroups(editor, drag.source).find((group) => {
    const element = blockElement(editor, group.position);
    if (!(element instanceof HTMLElement)) return false;
    const rect = element.getBoundingClientRect();
    return (
      x >= rect.left &&
      x <= rect.right &&
      y >= rect.top - 12 &&
      y <= rect.bottom + 32
    );
  });
  if (!group) {
    if (drag.position !== null)
      editor.view.dispatch(
        editor.state.tr.setMeta(dragKey, { ...drag, position: null }),
      );
    return;
  }
  const hoveredGap = target?.closest<HTMLElement>(".cv-drop-slot");
  let position = hoveredGap
    ? Number(hoveredGap.dataset.position)
    : gaps(group).at(-1)!;
  const gapElement = editor.view.dom.querySelector(".cv-drop-slot");
  const gapRect = gapElement?.getBoundingClientRect();
  const gapPosition =
    gapElement instanceof HTMLElement
      ? Number(gapElement.dataset.position)
      : null;
  const gapInGroup = gapPosition !== null && gaps(group).includes(gapPosition);
  const height = gapInGroup ? (gapRect?.height ?? 0) : 0;
  const pointerY = gapInGroup && gapRect && y > gapRect.bottom ? y - height : y;
  if (!hoveredGap)
    for (const block of group.blocks) {
      const element = blockElement(editor, block.position);
      if (!(element instanceof HTMLElement)) continue;
      const rect = element.getBoundingClientRect();
      const top =
        gapInGroup && gapPosition !== null && block.position >= gapPosition
          ? rect.top - height
          : rect.top;
      if (pointerY < top + rect.height / 2) {
        position = block.position;
        break;
      }
    }
  if (position !== drag.position)
    editor.view.dispatch(
      editor.state.tr.setMeta(dragKey, { ...drag, position }),
    );
}

/** Contenteditable native selection cancels handle drags in some browsers.
 * Pointer handles use a threshold and the same drop engine as the palette.
 */
export function startCvPointerDrag(
  editor: Editor,
  event: PointerEvent,
  target: HTMLElement,
  source: CvDragSource,
) {
  if (event.button !== 0 || !canStart(editor, source)) return;
  event.preventDefault();
  event.stopPropagation();
  pointerSessions.get(editor)?.();
  const origin = { x: event.clientX, y: event.clientY };
  let point = origin,
    started = false,
    frame = 0;
  const cleanup = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", finish, true);
    window.removeEventListener("pointercancel", cancel, true);
    pointerSessions.delete(editor);
    if (target.hasPointerCapture(event.pointerId))
      target.releasePointerCapture(event.pointerId);
  };
  const tick = () => {
    if (!started || editor.isDestroyed) return;
    const canvas = editor.view.dom.closest(".cv-editor-canvas");
    if (canvas instanceof HTMLElement) {
      const rect = canvas.getBoundingClientRect();
      if (point.y < rect.top + 44) canvas.scrollTop -= 12;
      if (point.y > rect.bottom - 44) canvas.scrollTop += 12;
    }
    dragAtPoint(
      editor,
      point.x,
      point.y,
      document.elementFromPoint(point.x, point.y),
    );
    frame = requestAnimationFrame(tick);
  };
  const move = (next: PointerEvent) => {
    if (next.pointerId !== event.pointerId) return;
    point = { x: next.clientX, y: next.clientY };
    if (!started && Math.hypot(point.x - origin.x, point.y - origin.y) >= 6) {
      started = begin(editor, source);
      if (started) tick();
    }
    if (started) next.preventDefault();
  };
  const finish = (next: PointerEvent) => {
    if (next.pointerId !== event.pointerId) return;
    const drag = dragKey.getState(editor.state);
    cleanup();
    if (started && drag?.position !== null && drag?.position !== undefined)
      insertAtGap(editor, source, drag.position);
    if (!editor.isDestroyed)
      editor.view.dispatch(editor.state.tr.setMeta(dragKey, null));
  };
  const cancel = () => {
    cleanup();
    if (!editor.isDestroyed)
      editor.view.dispatch(editor.state.tr.setMeta(dragKey, null));
  };
  pointerSessions.set(editor, cleanup);
  target.setPointerCapture(event.pointerId);
  window.addEventListener("pointermove", move, {
    capture: true,
    passive: false,
  });
  window.addEventListener("pointerup", finish, true);
  window.addEventListener("pointercancel", cancel, true);
}

export function cvDragPlugin(editor: Editor) {
  const clear = () => {
    pointerSessions.get(editor)?.();
    if (!editor.isDestroyed && dragKey.getState(editor.state))
      editor.view.dispatch(editor.state.tr.setMeta(dragKey, null));
  };
  return new Plugin<DragState>({
    key: dragKey,
    state: {
      init: () => null,
      apply: (transaction, previous) =>
        transaction.getMeta(dragKey) !== undefined
          ? transaction.getMeta(dragKey)
          : transaction.docChanged
            ? null
            : previous,
    },
    props: {
      decorations(state) {
        const drag = dragKey.getState(state);
        if (!drag) return null;
        const positions = drag.picking
          ? dropGroups(editor, drag.source).flatMap(gaps)
          : drag.position === null
            ? []
            : [drag.position];
        const label =
          drag.source.kind === "new-section"
            ? SECTION_LABELS[drag.source.sectionKind].vi
            : drag.source.kind === "new-avatar"
              ? "Ảnh đại diện"
              : "Di chuyển mục đến đây";
        return DecorationSet.create(
          state.doc,
          positions.map((position) =>
            Decoration.widget(
              position,
              () => {
                const slot = document.createElement(
                  drag.picking ? "button" : "div",
                );
                slot.className = drag.picking
                  ? "cv-insert-target"
                  : "cv-drop-slot";
                slot.contentEditable = "false";
                slot.dataset.position = String(position);
                if (slot instanceof HTMLButtonElement) {
                  slot.type = "button";
                  slot.textContent = `+ Chèn ${label} tại đây`;
                  slot.addEventListener("click", () =>
                    insertAtGap(editor, drag.source, position),
                  );
                } else {
                  const indicator = document.createElement("div");
                  indicator.className = "cv-drop-indicator";
                  indicator.textContent = label;
                  slot.append(indicator);
                }
                return slot;
              },
              { side: -1, key: `cv-gap-${position}-${drag.picking}` },
            ),
          ),
        );
      },
      handleDOMEvents: {
        dragover(_view, event) {
          const drag = dragKey.getState(editor.state);
          if (!drag || drag.picking) return false;
          event.preventDefault();
          if (event.dataTransfer)
            event.dataTransfer.dropEffect =
              drag.source.kind === "move" ? "move" : "copy";
          dragAtPoint(
            editor,
            event.clientX,
            event.clientY,
            event.target as Element,
          );
          return true;
        },
        drop(_view, event) {
          const drag = dragKey.getState(editor.state);
          if (!drag || drag.picking) return false;
          event.preventDefault();
          event.stopPropagation();
          if (drag.position !== null)
            insertAtGap(editor, drag.source, drag.position);
          clear();
          return true;
        },
      },
    },
    view: () => {
      const escape = (event: KeyboardEvent) => {
        if (event.key === "Escape") clear();
      };
      window.addEventListener("keydown", escape);
      window.addEventListener("dragend", clear);
      window.addEventListener("drop", clear);
      return {
        destroy: () => {
          pointerSessions.get(editor)?.();
          window.removeEventListener("keydown", escape);
          window.removeEventListener("dragend", clear);
          window.removeEventListener("drop", clear);
        },
      };
    },
  });
}
