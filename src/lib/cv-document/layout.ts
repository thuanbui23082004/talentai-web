import type { components } from "@/lib/api/generated/schema";
import { cvTemplate } from "./templates";

type CvNode = components["schemas"]["CvEditorNode"];
export type CvLayout = components["schemas"]["CvEditorLayout"];
export type CvAvatarFrame = components["schemas"]["CvAvatarFrame"];
export const DEFAULT_LAYOUT: CvLayout = {
  mode: "one-column",
  leftWidthPercent: 35,
};
export const DEFAULT_AVATAR_FRAME: CvAvatarFrame = {
  widthPercent: 85,
  scale: 1,
  positionX: 50,
  positionY: 50,
};
export const CV_BLOCK_TYPES = ["cvHeader", "cvAvatar", "cvSection"];

export function documentBlocks(content: CvNode): CvNode[] {
  return (content.content ?? []).flatMap((node) =>
    node.type === "cvColumn" ? (node.content ?? []) : [node],
  );
}
export function visitCvNodes(content: CvNode, visitor: (node: CvNode) => void) {
  visitor(content);
  content.content?.forEach((node) => visitCvNodes(node, visitor));
}
export function avatarAssetIds(content: CvNode) {
  const ids = new Set<string>();
  visitCvNodes(content, (node) => {
    if (node.attrs?.avatarAssetId) ids.add(node.attrs.avatarAssetId);
  });
  return [...ids];
}
export function blockLabel(node: CvNode) {
  if (node.type === "cvHeader") return "Danh thiếp";
  if (node.type === "cvAvatar") return "Ảnh đại diện";
  return (
    node.content?.[0]?.content
      ?.map(
        (paragraph) =>
          paragraph.content?.map((text) => text.text ?? "").join("") ?? "",
      )
      .join("") || "Mục nội dung"
  );
}
export function columnLabel(key: string) {
  return key === "top"
    ? "Đầu trang"
    : key === "left"
      ? "Cột trái"
      : key === "right"
        ? "Cột phải"
        : "Nội dung CV";
}
export function hasProfileGroup(column: CvNode) {
  const leading: CvNode[] = [];
  for (const node of column.content ?? []) {
    if (!["card", "avatar", "basics"].includes(blockKind(node))) break;
    leading.push(node);
  }
  return (
    leading.some((node) => node.type === "cvHeader") &&
    leading.some((node) => node.attrs?.kind === "basics")
  );
}
function column(
  key: string,
  blocks: CvNode[],
  createId = () => crypto.randomUUID(),
): CvNode {
  return { type: "cvColumn", attrs: { id: createId(), key }, content: blocks };
}

function blockKind(node: CvNode) {
  return node.type === "cvHeader"
    ? "card"
    : node.type === "cvAvatar"
      ? "avatar"
      : node.attrs?.kind ?? "";
}

/** Used once when creating a CV. Opening a saved CV never reapplies a preset. */
export function applyTemplateLayout(content: CvNode): CvNode {
  const next = structuredClone(upgradeCvLayout(content));
  const template = cvTemplate(next.attrs!.templateId!);
  const blocks = documentBlocks(next);
  if (template.mode === "one-column") next.content = [column("main", blocks)];
  else {
    const top = template.top.flatMap((kind) =>
      blocks.filter((node) => blockKind(node) === kind),
    );
    const left = template.left.flatMap((kind) =>
      blocks.filter((node) => blockKind(node) === kind),
    );
    next.content = [
      ...(template.top.length ? [column("top", top)] : []),
      column("left", left),
      column(
        "right",
        blocks.filter((node) => !top.includes(node) && !left.includes(node)),
      ),
    ];
  }
  next.attrs!.layout = {
    mode: template.mode,
    leftWidthPercent: template.leftWidthPercent,
  };
  return next;
}

/** Old flat CVs keep their node IDs and photo reference. New wrapper IDs are stable. */
export function upgradeCvLayout(content: CvNode): CvNode {
  if (content.content?.every((node) => node.type === "cvColumn"))
    return content;
  const next = structuredClone(content);
  const ids = new Set<string>();
  visitCvNodes(next, (node) => {
    if (node.attrs?.id) ids.add(node.attrs.id);
  });
  const prefix = next.content![0].attrs!.id!.slice(0, 24);
  let sequence = 0;
  const createId = () => {
    let id: string;
    do id = `${prefix}${(0xf10000000000 + ++sequence).toString(16)}`;
    while (ids.has(id));
    ids.add(id);
    return id;
  };
  const header = next.content!.find((node) => node.type === "cvHeader")!;
  const avatar: CvNode = {
    type: "cvAvatar",
    attrs: {
      id: createId(),
      avatarAssetId: header.attrs?.avatarAssetId ?? null,
      frame: { ...DEFAULT_AVATAR_FRAME },
    },
  };
  delete header.attrs!.avatarAssetId;
  const blocks = next.content!;
  blocks.splice(blocks.indexOf(header) + 1, 0, avatar);
  next.content = [column("main", blocks, createId)];
  next.attrs = { ...next.attrs, layout: { ...DEFAULT_LAYOUT } };
  return next;
}

/** Change containers only. All existing block, item and field IDs remain intact. */
export function changeCvLayout(
  content: CvNode,
  mode: CvLayout["mode"],
): CvNode {
  const next = structuredClone(upgradeCvLayout(content));
  const previous = next.attrs?.layout ?? DEFAULT_LAYOUT;
  if (previous.mode === mode) return next;
  const blocks = documentBlocks(next);
  if (mode === "one-column") next.content = [column("main", blocks)];
  else {
    const template = cvTemplate(next.attrs!.templateId!);
    if (template.top.length) {
      const width = previous.leftWidthPercent;
      const arranged = applyTemplateLayout(next);
      arranged.attrs!.layout!.leftWidthPercent = width;
      return arranged;
    }
    const sidebarKinds = ["basics", "skills", "languages", "awards"];
    const left = blocks.filter(
      (node) =>
        node.type !== "cvSection" ||
        sidebarKinds.includes(node.attrs?.kind ?? ""),
    );
    next.content = [
      column("left", left),
      column(
        "right",
        blocks.filter((node) => !left.includes(node)),
      ),
    ];
  }
  next.attrs = { ...next.attrs, layout: { ...previous, mode } };
  return next;
}

export function avatarFrameStyles(frame: CvAvatarFrame = DEFAULT_AVATAR_FRAME) {
  return {
    width: `${frame.widthPercent}%`,
    objectPosition: `${frame.positionX}% ${frame.positionY}%`,
    transform: `scale(${frame.scale})`,
    transformOrigin: `${frame.positionX}% ${frame.positionY}%`,
  };
}
