import { snapshotContent } from "@/lib/cv-document/renderer";
import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { closeHistory } from "@tiptap/pm/history";
import { Plugin, PluginKey, Selection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import {
  createSection,
  canAddSection,
  SECTION_LABELS,
  type CvLocale,
} from "@/lib/cv-document/model";

type DragSource =
  { kind: "new-section"; sectionKind: string } | { kind: "move"; id: string };
type DragState = {
  source: DragSource;
  position: number | null;
  picking: boolean;
} | null;
const dragKey = new PluginKey<DragState>("cv-drag-and-drop");
const DRAG_TYPE = "application/talentai-cv";

function findBlock(editor: Editor, id: string) {
  let result: { node: ProseMirrorNode; position: number } | undefined;
  editor.state.doc.descendants((node, position) => {
    if (node.attrs.id === id) result = { node, position };
  });
  return result;
}

/** New sections use root gaps; items can only move inside their original section. */
function allowedBlocks(editor: Editor, source: DragSource) {
  const found =
    source.kind === "move" ? findBlock(editor, source.id) : undefined;
  if (source.kind === "move" && !found) return [];
  const isItem = found?.node.type.name === "cvItem";
  const parent = isItem
    ? editor.state.doc.resolve(found.position).parent
    : editor.state.doc;
  const start = isItem ? editor.state.doc.resolve(found.position).start() : 0;
  const blocks: { position: number; node: ProseMirrorNode }[] = [];
  parent.forEach((node, offset) => {
    if (node.type.name === (isItem ? "cvItem" : "cvSection"))
      blocks.push({ node, position: start + offset });
  });
  return blocks;
}

function gapPositions(editor: Editor, source: DragSource) {
  const blocks = allowedBlocks(editor, source);
  if (!blocks.length) return [editor.state.doc.firstChild!.nodeSize];
  const last = blocks[blocks.length - 1];
  return [
    ...blocks.map((block) => block.position),
    last.position + last.node.nodeSize,
  ];
}

function insertAtGap(editor: Editor, source: DragSource, position: number) {
  if (!gapPositions(editor, source).includes(position)) return;
  const transaction = closeHistory(editor.state.tr);
  if (source.kind === "new-section") {
    if (!canAddSection(snapshotContent(editor.getJSON()), source.sectionKind))
      return;
    transaction.insert(
      position,
      editor.schema.nodeFromJSON(
        createSection(
          source.sectionKind,
          editor.state.doc.attrs.locale as CvLocale,
        ),
      ),
    );
  } else {
    const found = findBlock(editor, source.id);
    if (
      !found ||
      position === found.position ||
      position === found.position + found.node.nodeSize
    )
      return;
    transaction.delete(found.position, found.position + found.node.nodeSize);
    position = transaction.mapping.map(position);
    transaction.insert(position, found.node);
  }
  transaction.setSelection(
    Selection.near(transaction.doc.resolve(position + 1)),
  );
  editor.view.dispatch(transaction.setMeta(dragKey, null).scrollIntoView());
  editor.view.focus();
}

export function startCvDrag(
  editor: Editor,
  dataTransfer: DataTransfer,
  source: DragSource,
) {
  if (
    source.kind === "new-section" &&
    !canAddSection(snapshotContent(editor.getJSON()), source.sectionKind)
  )
    return;
  dataTransfer.setData(DRAG_TYPE, JSON.stringify(source));
  dataTransfer.effectAllowed = source.kind === "move" ? "move" : "copy";
  editor.view.dispatch(
    editor.state.tr.setMeta(dragKey, {
      source,
      position: null,
      picking: false,
    }),
  );
}

/** Click/keyboard alternative to dragging, including touch screens. */
export function chooseSectionPosition(editor: Editor, sectionKind: string) {
  if (!canAddSection(snapshotContent(editor.getJSON()), sectionKind)) return;
  editor.view.dispatch(
    editor.state.tr.setMeta(dragKey, {
      source: { kind: "new-section", sectionKind },
      position: null,
      picking: true,
    }),
  );
}

export function cvDragPlugin(editor: Editor) {
  const clear = () => {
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
          ? gapPositions(editor, drag.source)
          : drag.position === null
            ? []
            : [drag.position];
        const label =
          drag.source.kind === "new-section"
            ? SECTION_LABELS[drag.source.sectionKind].vi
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
      handleKeyDown: (_view, event) => {
        if (event.key !== "Escape" || !dragKey.getState(editor.state))
          return false;
        clear();
        return true;
      },
      handleDOMEvents: {
        dragover(view, event) {
          const drag = dragKey.getState(view.state);
          if (!drag || drag.picking) return false;
          const blocks = allowedBlocks(editor, drag.source);
          const found =
            drag.source.kind === "move"
              ? findBlock(editor, drag.source.id)
              : undefined;
          if (found?.node.type.name === "cvItem") {
            const element = view.nodeDOM(found.position);
            const section =
              element instanceof Element
                ? element.closest(".cv-section")
                : null;
            if (!section?.contains(event.target as globalThis.Node)) {
              if (drag.position !== null)
                view.dispatch(
                  view.state.tr.setMeta(dragKey, { ...drag, position: null }),
                );
              return false;
            }
          }
          event.preventDefault();
          if (event.dataTransfer)
            event.dataTransfer.dropEffect =
              drag.source.kind === "move" ? "move" : "copy";
          const hoveredGap = (event.target as Element).closest?.(
            ".cv-drop-slot",
          );
          let position = hoveredGap
            ? Number((hoveredGap as HTMLElement).dataset.position)
            : gapPositions(editor, drag.source).at(-1)!;
          const gapRect = view.dom
            .querySelector(".cv-drop-slot")
            ?.getBoundingClientRect();
          const gapHeight = gapRect?.height ?? 0;
          const pointerY =
            gapRect && event.clientY > gapRect.bottom
              ? event.clientY - gapHeight
              : event.clientY;
          if (!hoveredGap)
            for (const block of blocks) {
              const element = view.nodeDOM(block.position);
              if (!(element instanceof HTMLElement)) continue;
              const rect = element.getBoundingClientRect();
              const top =
                drag.position !== null && block.position >= drag.position
                  ? rect.top - gapHeight
                  : rect.top;
              if (pointerY < top + rect.height / 2) {
                position = block.position;
                break;
              }
            }
          if (position !== drag.position)
            view.dispatch(
              view.state.tr.setMeta(dragKey, { ...drag, position }),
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
      const cancelOnEscape = (event: KeyboardEvent) => {
        if (event.key === "Escape") clear();
      };
      window.addEventListener("dragend", clear);
      window.addEventListener("drop", clear);
      window.addEventListener("keydown", cancelOnEscape);
      return {
        destroy: () => {
          window.removeEventListener("dragend", clear);
          window.removeEventListener("drop", clear);
          window.removeEventListener("keydown", cancelOnEscape);
        },
      };
    },
  });
}
