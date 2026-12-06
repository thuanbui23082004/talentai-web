import {
  DEFAULT_DESIGN,
  contactLabel,
  skillLevelPercent,
  upgradeLegacyCvContent,
  type CvLocale,
  type CvAsset,
  type CvDesign,
  type CvNode,
} from "./model";
import {
  DEFAULT_AVATAR_FRAME,
  DEFAULT_LAYOUT,
  hasProfileGroup,
  upgradeCvLayout,
} from "./layout";
import { CV_TEMPLATE_CSS } from "./template-styles";

export const CV_DOCUMENT_CSS = `

.cv-editor-paper {
  background: white;
  color: #252134;
  font-family: Inter, Arial, sans-serif;
  width: 210mm;
  min-height: 273mm;
  padding: 12mm;
  box-sizing: border-box;
  font-size: var(--cv-font-size, 13px);
  line-height: var(--cv-line-height, 1.5);
  overflow-wrap: anywhere;
}
.cv-editor-paper * {
  box-sizing: border-box;
}
/* Tiptap stores the public font name; Next self-hosts Inter under its generated name. */
.cv-editor-paper [style*="font-family: Inter"],
.cv-editor-paper [style*="font-family:Inter"] {
  font-family: var(--font-inter, Inter), Arial, sans-serif !important;
}
.cv-editor-paper p {
  margin: 0;
}
.cv-editor-paper ul {
  list-style: disc;
  padding-left: 19px;
  margin: 3px 0;
}
.cv-editor-paper ol {
  list-style: decimal;
  padding-left: 19px;
  margin: 3px 0;
}
.cv-editor-paper .cv-header {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-height: 110px;
  padding-right: 130px;
  padding-bottom: 22px;
  border-bottom: 2px solid var(--cv-accent);
  margin-bottom: 24px;
}
.cv-editor-paper .cv-header-content,
.cv-editor-paper .cv-header-content > [data-node-view-content-react] { display: contents; }
.cv-editor-paper .cv-header [data-key="fullName"] { grid-row: 1; }
.cv-editor-paper .cv-header [data-key="headline"] { grid-row: 2; }
.cv-editor-paper .cv-header [data-key="dateOfBirth"] { grid-row: 3; }
.cv-editor-paper .cv-header [data-key="gender"] { grid-row: 4; }
.cv-editor-paper .cv-header [data-key="phone"] { grid-row: 5; }
.cv-editor-paper .cv-header [data-key="email"] { grid-row: 6; }
.cv-editor-paper .cv-header [data-key="website"] { grid-row: 7; }
.cv-editor-paper .cv-header [data-key="address"] { grid-row: 8; }
.cv-editor-paper .cv-header .cv-field { grid-column: 1; }
.cv-editor-paper [data-label]::before {
  content: attr(data-label) ": ";
  font-weight: 600;
}
.cv-editor-paper [data-label] p { display: inline; }
.cv-editor-paper [data-section-kind="basics"] .cv-item-content {
  display: block;
}
.cv-editor-paper [data-hidden="true"] { display: none; }
.cv-editor-paper [data-key="fullName"] {
  font-size: 28px;
  font-weight: 700;
  letter-spacing: -0.6px;
}
.cv-editor-paper [data-key="headline"] {
  font-size: 16px;
  color: var(--cv-accent);
  margin-bottom: 10px;
}
.cv-editor-paper .cv-avatar {
  position: absolute;
  right: 0;
  top: 0;
  width: 90px;
  height: 108px;
  object-fit: cover;
  border-radius: 8px;
  background: #f3f0f8;
}
.cv-editor-paper .cv-section {
  position: relative;
  margin-top: var(--cv-section-spacing, 20px);
}
.cv-editor-paper [data-key="heading"] {
  font-weight: 700;
  text-transform: uppercase;
  color: var(--cv-accent);
  border-bottom: 1px solid var(--cv-accent);
  padding-bottom: 5px;
  margin-bottom: 10px;
  letter-spacing: 0.5px;
}
.cv-editor-paper .cv-item {
  position: relative;
  margin-top: 12px;
}
.cv-editor-paper .cv-item-content {
  display: grid;
  grid-template-columns: 60px 60px minmax(0, 1fr);
  column-gap: 10px;
  align-items: start;
}
.cv-editor-paper .cv-item-content [data-key="timeStart"] {
  grid-column: 1;
  grid-row: 1;
}
.cv-editor-paper .cv-item-content [data-key="timeEnd"] {
  grid-column: 2;
  grid-row: 1;
  position: relative;
  color: #6c687d;
}
.cv-editor-paper .cv-item-content [data-key="head"] {
  grid-column: 3;
  grid-row: 1;
  font-weight: 700;
}
.cv-editor-paper .cv-item-content [data-key="subhead"] {
  grid-column: 3;
  grid-row: 2;
  font-weight: 500;
}
.cv-editor-paper .cv-item-content [data-key="desc"] {
  grid-column: 3;
  grid-row: 3;
}
.cv-editor-paper .cv-item-content:not(:has([data-key="timeStart"])) {
  display: block;
}
.cv-editor-paper .cv-field {
  min-width: 0;
}
.cv-editor-paper .cv-item-content > [data-node-view-content-react] {
  display: contents;
}
.cv-editor-paper .cv-item-content [data-key="timeEnd"]:before {
  content: "-";
  position: absolute;
  left: -9px;
  top: 0;
}
@page {
  size: A4;
  margin: 12mm;
}
.cv-editor-paper .cv-layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; align-items: stretch; }
.cv-editor-paper .cv-column { min-width: 0; position: relative; }
.cv-editor-paper .cv-column-content { display: grid; grid-template-columns: minmax(0, 1fr) 120px; column-gap: 20px; align-items: start; }
.cv-editor-paper .cv-column-content > [data-node-view-content-react] { display: contents; }
.cv-editor-paper .cv-column-content > [data-node-view-content-react] > .react-renderer { display: contents; }
.cv-editor-paper .cv-column-content .cv-section { grid-column: 1 / -1; }
.cv-editor-paper .cv-column-content .cv-header { grid-column: 1; padding: 18px; min-height: 128px; }
.cv-editor-paper .cv-avatar-block { position: relative; min-width: 0; grid-column: 2; padding: 0 4px 12px; }
.cv-editor-paper .cv-avatar-frame { aspect-ratio: 4 / 5; overflow: hidden; margin-inline: auto; position: relative; background: #f3f0f8; border-radius: 6px; }
.cv-editor-paper .cv-avatar-block .cv-avatar { position: static; width: 100%; height: 100%; object-fit: cover; border-radius: 0; display: block; transform: none; }
.cv-editor-paper .cv-column-content .cv-drop-slot,
.cv-editor-paper .cv-column-content .cv-insert-target { grid-column: 1 / -1; }
.cv-editor-paper[data-layout="two-column"] .cv-layout { grid-template-columns: minmax(0, var(--cv-left-width)) minmax(0, 1fr); }
.cv-editor-paper[data-layout="two-column"] .cv-column-content { display: block; }
.cv-editor-paper[data-layout="two-column"] .cv-header { min-height: 0; padding: 12px 0; margin-bottom: 12px; }
.cv-editor-paper[data-layout="two-column"] .cv-avatar-block { padding-top: 8px; }
.cv-editor-paper[data-layout="two-column"] .cv-item-content:has([data-key="timeStart"]) { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.cv-editor-paper[data-layout="two-column"] .cv-item-content [data-key="timeStart"] { grid-column: 1; grid-row: 1; }
.cv-editor-paper[data-layout="two-column"] .cv-item-content [data-key="timeEnd"] { grid-column: 2; grid-row: 1; }
.cv-editor-paper[data-layout="two-column"] .cv-item-content [data-key="head"] { grid-column: 1 / -1; grid-row: 2; }
.cv-editor-paper[data-layout="two-column"] .cv-item-content [data-key="subhead"] { grid-column: 1 / -1; grid-row: 3; }
.cv-editor-paper[data-layout="two-column"] .cv-item-content [data-key="desc"] { grid-column: 1 / -1; grid-row: 4; }
@media print {
  .cv-editor-paper {
    width: auto;
    min-height: 0;
    padding: 0;
    box-shadow: none !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .cv-section [data-key="heading"] {
    break-after: avoid;
    break-inside: avoid;
  }
  .cv-section:not(:has(> .cv-item ~ .cv-item)) {
    break-inside: avoid;
  }
  .cv-section:has(.cv-long-item) {
    break-inside: auto;
  }
  .cv-item {
    break-inside: avoid;
  }
  .cv-item.cv-long-item {
    break-inside: auto;
  }
}

` + CV_TEMPLATE_CSS;

export function designVariables(
  design: CvDesign = DEFAULT_DESIGN,
): Record<string, string> {
  return {
    "--cv-accent": design.accentColor,
    "--cv-font-size": `${design.fontSizePx}px`,
    "--cv-line-height": String(design.lineHeight),
    "--cv-section-spacing": `${design.sectionSpacingPx}px`,
    fontFamily:
      design.fontFamily === "Inter"
        ? "var(--font-inter, Inter), Arial, sans-serif"
        : `${design.fontFamily}, Arial, sans-serif`,
  };
}
export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ]!,
  );
}
export function renderCvHtml(content: CvNode, assets: CvAsset[] = []): string {
  const normalized = upgradeCvLayout(upgradeLegacyCvContent(content));
  const locale = normalized.attrs?.locale as CvLocale;
  function render(node: CvNode): string {
    const children = (node.content ?? []).map(render).join("");
    if (node.type === "text") {
      let value = escapeHtml(node.text ?? "");
      for (const mark of node.marks ?? []) {
        if (mark.type === "bold") value = `<strong>${value}</strong>`;
        if (mark.type === "italic") value = `<em>${value}</em>`;
        if (mark.type === "underline") value = `<u>${value}</u>`;
        if (mark.type === "textStyle") {
          const style = [
            mark.attrs?.color && `color:${mark.attrs.color}`,
            mark.attrs?.fontSize && `font-size:${mark.attrs.fontSize}`,
            mark.attrs?.fontFamily && `font-family:${mark.attrs.fontFamily}`,
          ]
            .filter(Boolean)
            .join(";");
          value = `<span style="${escapeHtml(style)}">${value}</span>`;
        }
      }
      return value;
    }
    if (node.type === "hardBreak") return "<br>";
    const tags: Record<string, string> = {
      paragraph: "p",
      bulletList: "ul",
      orderedList: "ol",
      listItem: "li",
    };
    if (tags[node.type])
      return `<${tags[node.type]}${node.attrs?.textAlign ? ` style="text-align:${node.attrs.textAlign}"` : ""}>${children}</${tags[node.type]}>`;
    if (node.type === "cvField") {
      if (node.attrs?.hidden) return "";
      const key = node.attrs?.key ?? "";
      const label = contactLabel(key, locale);
      return `<div class="cv-field" data-key="${escapeHtml(key)}"${label ? ` data-label="${escapeHtml(label)}" aria-label="${escapeHtml(label)}"` : ""}>${children}</div>`;
    }
    if (node.type === "cvItem") {
      const level = skillLevelPercent(node);
      const meter = level === undefined ? "" : ` data-skill-level="${level}" style="--cv-skill-level:${level}%"`;
      return `<div class="cv-item"${meter}><div class="cv-item-content">${children}</div></div>`;
    }
    if (node.type === "cvSection")
      return `<section class="cv-section" data-section-kind="${escapeHtml(node.attrs?.kind ?? "")}">${children}</section>`;
    if (node.type === "cvColumn") {
      const profile = normalized.attrs!.templateId === "modern-2" && hasProfileGroup(node);
      return `<div class="cv-column" data-column="${escapeHtml(node.attrs?.key ?? "main")}" data-profile="${profile}"><div class="cv-column-content">${children}</div></div>`;
    }
    if (node.type === "cvAvatar") {
      const asset = assets.find(
        (item) => item.id === node.attrs?.avatarAssetId,
      );
      const frame = node.attrs?.frame ?? DEFAULT_AVATAR_FRAME;
      return `<div class="cv-avatar-block"><div class="cv-avatar-frame" style="width:${frame.widthPercent}%">${asset ? `<img class="cv-avatar" alt="Ảnh đại diện" src="${escapeHtml(asset.url)}" style="object-position:${frame.positionX}% ${frame.positionY}%;transform:scale(${frame.scale});transform-origin:${frame.positionX}% ${frame.positionY}%">` : '<div class="cv-avatar-empty"></div>'}</div></div>`;
    }
    if (node.type === "cvHeader") {
      const asset = assets.find(
        (item) => item.id === node.attrs?.avatarAssetId,
      );
      return `<header class="cv-header">${children}${asset ? `<img class="cv-avatar" alt="Ảnh đại diện" src="${escapeHtml(asset.url)}">` : ""}</header>`;
    }
    const style = Object.entries(designVariables(node.attrs?.design))
      .map(
        ([key, value]) =>
          `${key === "fontFamily" ? "font-family" : key}:${value}`,
      )
      .join(";");
    const layout = node.attrs?.layout ?? DEFAULT_LAYOUT;
    return `<article class="cv-editor-paper" data-template="${escapeHtml(node.attrs?.templateId ?? "modern-5")}" data-layout="${layout.mode}" style="${escapeHtml(style)};--cv-left-width:${layout.leftWidthPercent}%"><div class="cv-layout">${children}</div></article>`;
  }
  return render(normalized);
}

/** Tiptap stores unset mark attributes as null; the API stores only explicit overrides. */
export function snapshotContent(value: unknown): CvNode {
  return JSON.parse(
    JSON.stringify(value, (key, entry) =>
      entry === null && key !== "avatarAssetId"
        ? undefined
        : entry,
    ),
    (key, entry: unknown) =>
      key === "attrs" &&
      entry &&
      typeof entry === "object" &&
      Object.keys(entry).length === 0
        ? undefined
        : entry,
  ) as CvNode;
}

export function contentFingerprint(value: unknown): string {
  return JSON.stringify(snapshotContent(value), (_key, entry: unknown) => {
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      return Object.fromEntries(
        Object.entries(entry).sort(([left], [right]) =>
          left.localeCompare(right),
        ),
      );
    }
    return entry;
  });
}
