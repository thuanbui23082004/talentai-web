"use client";
import { useEffect, useRef } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { ArrowLeftRight, GripVertical, ImagePlus } from "lucide-react";
import { closeHistory } from "@tiptap/pm/history";
import { blockLabel, columnLabel, DEFAULT_LAYOUT } from "@/lib/cv-document/layout";
import type { CvNode } from "@/lib/cv-document/model";
import { snapshotContent } from "@/lib/cv-document/renderer";
import { updateLayout } from "../../editor/extensions";
import {
  chooseAvatarPosition,
  moveBlockToColumn,
  sourceFromTransfer,
  startCvDrag,
} from "../../editor/drag-and-drop";

export function CvLayoutPanel({
  editor,
  onChoosePosition,
}: {
  editor: Editor;
  onChoosePosition: () => void;
}) {
  const cleanupResize = useRef<() => void>(() => {});
  useEffect(() => () => cleanupResize.current(), []);
  const values = useEditorState({
    editor,
    selector: ({ editor }) => {
      const content = snapshotContent(editor.getJSON());
      return {
        layout: content.attrs?.layout ?? DEFAULT_LAYOUT,
        columns: content.content ?? [],
      };
    },
  });
  const twoColumns = values.layout.mode === "two-column";
  const topColumn = values.columns.find((column) => column.attrs?.key === "top");
  const setWidth = (width: number) =>
    updateLayout(editor, {
      leftWidthPercent: Math.min(75, Math.max(25, Math.round(width))),
    });
  return (
    <div className="cv-panel-body cv-layout-panel">
      <p className="text-sm leading-6 text-muted-foreground">
        Xem thứ tự các khối trên CV. Kéo thẻ để sắp xếp hoặc chuyển sang cột
        khác.
      </p>
      <div className="cv-layout-modes">
        {(
          [
            ["one-column", "Một cột"],
            ["two-column", "Hai cột"],
          ] as const
        ).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            aria-pressed={values.layout.mode === mode}
            onClick={() => updateLayout(editor, { mode })}
          >
            {label}
          </button>
        ))}
      </div>
      {twoColumns && (
        <label className="cv-panel-label">
          Độ rộng cột trái{" "}
          <span>
            {values.layout.leftWidthPercent}% /{" "}
            {100 - values.layout.leftWidthPercent}%
          </span>
          <input
            type="range"
            aria-label="Tỷ lệ độ rộng cột trái"
            min={25}
            max={75}
            value={values.layout.leftWidthPercent}
            onPointerDown={() =>
              editor.view.dispatch(closeHistory(editor.state.tr))
            }
            onChange={(event) => setWidth(Number(event.target.value))}
            onPointerUp={() =>
              editor.view.dispatch(closeHistory(editor.state.tr))
            }
          />
        </label>
      )}
      {topColumn && (
        <LayoutColumn column={topColumn} columns={values.columns} editor={editor} />
      )}
      <div
        className="cv-layout-map"
        style={{
          gridTemplateColumns: twoColumns
            ? `${values.layout.leftWidthPercent}% minmax(0, 1fr)`
            : "minmax(0, 1fr)",
        }}
      >
        {values.columns
          .filter((column) => column.attrs?.key !== "top")
          .map((column) => (
            <LayoutColumn
              key={column.attrs!.id}
              column={column}
              columns={values.columns}
              editor={editor}
            />
          ))}
        {twoColumns && (
          <div
            className="cv-layout-divider"
            role="separator"
            aria-orientation="vertical"
            aria-label="Điều chỉnh độ rộng cột"
            aria-valuemin={25}
            aria-valuemax={75}
            aria-valuenow={values.layout.leftWidthPercent}
            tabIndex={0}
            style={{ left: `${values.layout.leftWidthPercent}%` }}
            onKeyDown={(event) => {
              if (
                ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              ) {
                event.preventDefault();
                setWidth(
                  event.key === "Home"
                    ? 25
                    : event.key === "End"
                      ? 75
                      : values.layout.leftWidthPercent +
                        (event.key === "ArrowRight" ? 1 : -1),
                );
              }
            }}
            onPointerDown={(event) => {
              event.preventDefault();
              const bounds =
                event.currentTarget.parentElement!.getBoundingClientRect();
              cleanupResize.current();
              editor.view.dispatch(closeHistory(editor.state.tr));
              const move = (next: PointerEvent) =>
                setWidth(((next.clientX - bounds.left) / bounds.width) * 100);
              const finish = () => {
                window.removeEventListener("pointermove", move);
                window.removeEventListener("pointerup", finish);
                window.removeEventListener("pointercancel", finish);
                if (!editor.isDestroyed)
                  editor.view.dispatch(closeHistory(editor.state.tr));
              };
              cleanupResize.current = finish;
              window.addEventListener("pointermove", move);
              window.addEventListener("pointerup", finish);
              window.addEventListener("pointercancel", finish);
            }}
          >
            <span />
          </div>
        )}
      </div>
      {!values.columns.some((column) =>
        column.content?.some((block) => block.type === "cvAvatar"),
      ) && (
        <button
          className="cv-section-choice mt-5"
          type="button"
          onClick={() => {
            chooseAvatarPosition(editor);
            onChoosePosition();
          }}
        >
          <ImagePlus size={16} /> Thêm ảnh đại diện
        </button>
      )}
      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        Nút chuyển cột và phím mũi tên trên thanh chia cột hỗ trợ thao tác bằng
        bàn phím. Xem trước để kiểm tra bố cục trước khi tải PDF.
      </p>
    </div>
  );
}

function LayoutColumn({
  column,
  columns,
  editor,
}: {
  column: CvNode;
  columns: CvNode[];
  editor: Editor;
}) {
  const key = column.attrs!.key!;
  return (
    <div
      className="cv-layout-list"
      data-column={key}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation();
        const source = sourceFromTransfer(event.dataTransfer);
        if (source?.kind === "move") moveBlockToColumn(editor, source.id, key);
      }}
    >
      <p className="cv-layout-column-label">{columnLabel(key)}</p>
      {column.content?.map((block) => (
        <div
          key={block.attrs!.id}
          className="cv-layout-node"
          draggable
          onDragStart={(event) =>
            startCvDrag(editor, event.dataTransfer, {
              kind: "move",
              id: block.attrs!.id!,
            })
          }
          onDragOver={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          onDrop={(event) => {
            event.preventDefault();
            event.stopPropagation();
            const source = sourceFromTransfer(event.dataTransfer);
            if (source?.kind === "move")
              moveBlockToColumn(editor, source.id, key, block.attrs!.id!);
          }}
        >
          <GripVertical size={12} />
          <span title={blockLabel(block)}>{blockLabel(block)}</span>
          <div className="cv-layout-node-actions">
          {columns
            .filter((target) => target.attrs!.key !== key)
            .map((target) => (
              <button
                key={target.attrs!.key}
                type="button"
                aria-label={`Chuyển ${blockLabel(block)} sang ${columnLabel(target.attrs!.key!).toLowerCase()}`}
                title={columnLabel(target.attrs!.key!)}
                onClick={() =>
                  moveBlockToColumn(editor, block.attrs!.id!, target.attrs!.key!)
                }
              >
                <ArrowLeftRight size={13} />
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
