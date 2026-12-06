/** Template presentation is shared by the editor, preview and server PDF. */
const contactIcons: Record<string, string> = {
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 5.2 2 2 0 0 1 5.1 3h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L9 11a16 16 0 0 0 4 4l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2z",
  email: "M3 5h18v14H3z M3 5l9 7 9-7",
  website: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
  address: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  dateOfBirth: "M4 5h16v16H4z M16 3v4 M8 3v4 M4 11h16 M8 15h1 M12 15h1 M16 15h1 M8 18h1 M12 18h1",
  gender: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M5 21v-2a7 7 0 0 1 14 0v2z",
};

const contactIconCss = Object.entries(contactIcons)
  .map(([key, path]) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
    return `.cv-editor-paper [data-section-kind="basics"] [data-key="${key}"] { --cv-contact-icon: url("data:image/svg+xml,${encodeURIComponent(svg)}"); }`;
  })
  .join("\n");

const warmSectionIcons: Record<string, string> = {
  education: "M9 18h6 M10 21h4 M9 15a6 6 0 1 1 6 0v3H9z",
  experience: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
  projects: "M3 7h18v14H3z M8 7V3h8v4 M3 12h18 M10 12v3h4v-3",
  activities: "M12 3l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z",
};
const warmSectionIconCss = Object.entries(warmSectionIcons)
  .map(([kind, path]) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
    return `.cv-editor-paper[data-template="modern-5"] [data-section-kind="${kind}"] { --cv-section-icon: url("data:image/svg+xml,${encodeURIComponent(svg)}"); }`;
  })
  .join("\n");

export const CV_TEMPLATE_CSS = `
${contactIconCss}

/* Shared profile row: portrait, business card and contact details stay editable. */

.cv-editor-paper .cv-layout > .react-renderer {
  display: contents;
}

.cv-editor-paper .cv-section-content > [data-node-view-content-react],
.cv-editor-paper .cv-section-content > [data-node-view-content-react] > .react-renderer {
  display: contents;
}

.cv-editor-paper .cv-column[data-column="top"] {
  grid-column: 1 / -1;
}

.cv-editor-paper .cv-avatar-empty {
  display: block;
  width: 100%;
  height: 100%;
  background: #f2f3f3;
  position: relative;
  overflow: hidden;
}

.cv-editor-paper .cv-avatar-empty::before {
  content: "";
  position: absolute;
  width: 43%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: #a6adb2;
  top: 8%;
  left: 28.5%;
}

.cv-editor-paper .cv-avatar-empty::after {
  content: "";
  position: absolute;
  width: 110%;
  height: 65%;
  border-radius: 50% 50% 0 0;
  background: #a6adb2;
  bottom: -20%;
  left: -5%;
}

.cv-editor-paper .cv-avatar-empty > span {
  position: absolute;
  z-index: 1;
  bottom: 12%;
  left: 12%;
  right: 12%;
  padding: 4px;
  border-radius: 20px;
  background: white;
  color: #203040;
  font: 12px Inter, sans-serif;
}

.cv-editor-paper .cv-avatar-frame {
  border-radius: 0;
}

.cv-editor-paper .cv-column[data-profile="true"] .cv-column-content {
  grid-template-columns: 150px minmax(0, 1fr);
  gap: 0 24px;
}

.cv-editor-paper .cv-column[data-profile="true"] .cv-avatar-block {
  grid-column: 1;
  grid-row: 1 / 3;
  padding: 0;
}

.cv-editor-paper .cv-column[data-profile="true"] .cv-header {
  grid-column: 2;
  grid-row: 1;
  min-height: 0;
  padding: 0;
  margin: 0;
  border: 0;
}

.cv-editor-paper .cv-column[data-profile="true"] [data-section-kind="basics"] {
  grid-column: 2;
  grid-row: 2;
  margin-top: 0;
}

.cv-editor-paper .cv-column[data-profile="true"] [data-section-kind="basics"] [data-key="heading"] {
  display: none;
}

.cv-editor-paper [data-key="timeStart"] p,
.cv-editor-paper [data-key="timeEnd"] p {
  display: inline;
}

.cv-editor-paper .cv-column[data-profile="true"] [data-section-kind="basics"] .cv-item {
  margin-top: 0;
}

/* 01 — Charcoal sidebar, orange accents, compact dates at the right. */

.cv-editor-paper[data-template="modern-1"] {
  padding: 0;
  color: #111111;
  page: cv-sidebar;
  .cv-layout {
    gap: 0;
    min-height: 273mm;
  }
  .cv-column {
    padding: 24px 28px;
  }
  .cv-column[data-column="left"] {
    background: #353a3d;
    color: white;
    border-radius: 0;
  }
  .cv-column .cv-header {
    padding: 0;
    min-height: 0;
    border: 0;
    margin: 16px 0 26px;
    background: transparent;
    color: inherit;
  }
  [data-key="fullName"] {
    font-size: 26px;
    color: var(--cv-accent);
    letter-spacing: -0.4px;
  }
  [data-key="headline"] {
    font-size: 15px;
    color: var(--cv-accent);
    margin-top: 4px;
  }
  .cv-avatar-block {
    padding: 0;
  }
  .cv-avatar-frame {
    aspect-ratio: 1;
    max-width: 190px;
  }
  [data-key="heading"] {
    display: flex;
    align-items: center;
    gap: 12px;
    text-transform: none;
    letter-spacing: 0;
    border: 0;
    padding-bottom: 0;
    color: var(--cv-accent);
    font-size: 16px;
  }
  [data-key="heading"]::after {
    content: "";
    height: 1px;
    background: var(--cv-accent);
    flex: 1;
  }
  [data-key="heading"] p {
    flex-shrink: 0;
    max-width: 100%;
  }
  .cv-item-content:has([data-key="timeStart"]) {
    grid-template-columns: minmax(0, 1fr) auto auto;
    gap: 0 14px;
  }
  .cv-item-content [data-key="head"] {
    grid-column: 1;
    grid-row: 1;
  }
  .cv-item-content [data-key="timeStart"] {
    grid-column: 2;
    grid-row: 1;
    font-size: 12px;
    font-weight: 600;
  }
  .cv-item-content [data-key="timeEnd"] {
    grid-column: 3;
    grid-row: 1;
    font-size: 12px;
    font-weight: 600;
    color: inherit;
  }
  .cv-item-content [data-key="subhead"] {
    grid-column: 1 / -1;
    grid-row: 2;
    margin-top: 4px;
  }
  .cv-item-content [data-key="desc"] {
    grid-column: 1 / -1;
    grid-row: 3;
    margin-top: 8px;
  }
  .cv-column[data-column="left"] .cv-item-content {
    display: block;
  }
  .cv-column[data-column="left"] [data-key="timeEnd"]::before {
    position: static;
    margin-right: 4px;
  }
  .cv-column[data-column="left"] [data-key="timeStart"],
  .cv-column[data-column="left"] [data-key="timeEnd"] {
    display: inline-block;
  }
  .cv-column[data-column="left"] [data-key="timeEnd"]:has(p:empty) {
    display: none;
  }
  .cv-column[data-column="left"] [data-key="head"] {
    margin-top: 3px;
  }
  [data-section-kind="basics"] [data-key="heading"] {
    display: block;
  }
  [data-section-kind="basics"] [data-key="heading"]::after {
    display: none;
  }
  [data-section-kind="basics"] .cv-item-content [data-key] {
    display: flex;
    align-items: baseline;
    gap: 10px;
    margin: 5px 0;
  }
  [data-section-kind="basics"] [data-label]::before {
    content: "";
    flex: 0 0 13px;
    height: 13px;
    background: var(--cv-accent);
    mask: var(--cv-contact-icon) center / contain no-repeat;
  }
  .cv-column[data-column="left"] [data-section-kind="basics"] .cv-item-content {
    font-size: 12px;
  }
}

/* 02 — Round portrait, contact grid and full-width gray section bands. */

.cv-editor-paper[data-template="modern-2"] {
  padding: 26px 42px;
  color: #102b40;
  page: cv-bands;
  .cv-column[data-profile="true"] .cv-column-content {
    row-gap: 0;
  }
  .cv-avatar-frame {
    aspect-ratio: 1;
    border-radius: 50%;
  }
  .cv-header {
    text-align: left;
  }
  [data-key="fullName"] {
    font-size: 32px;
    letter-spacing: -0.5px;
  }
  [data-key="headline"] {
    color: inherit;
    font-size: 17px;
    margin-bottom: 8px;
  }
  [data-key="heading"] {
    text-align: center;
    border: 0;
    padding: 7px 12px;
    margin: 0 -42px 14px;
    background: #f4f4f4;
    color: inherit;
    letter-spacing: 0.6px;
    font-size: 18px;
    font-weight: 600;
  }
  [data-section-kind="basics"] .cv-item-content {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 7px 12px;
    font-size: 11px;
  }
  [data-section-kind="basics"] [data-label] {
    display: flex;
    gap: 7px;
    align-items: baseline;
  }
  [data-section-kind="basics"] [data-label]::before {
    content: "";
    flex: 0 0 12px;
    height: 12px;
    background: currentColor;
    mask: var(--cv-contact-icon) center / contain no-repeat;
  }
  .cv-item-content {
    grid-template-columns: 70px 70px minmax(0, 1fr);
    gap: 0 10px;
  }
  .cv-item-content [data-key="head"] {
    font-weight: 500;
  }
  .cv-item-content [data-key="timeEnd"] {
    color: inherit;
  }
  .cv-item-content [data-key="subhead"] {
    font-weight: 600;
  }
  [data-section-kind="skills"] .cv-section-content,
  [data-section-kind="skills"]:not(:has(.cv-section-content)) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 24px;
  }
  [data-section-kind="skills"] [data-key="heading"] {
    grid-column: 1 / -1;
  }
}

/* 03 — Turquoise introduction, raised portrait and a 60/40 body. */

.cv-editor-paper[data-template="modern-3"] {
  padding: 10px;
  color: #111111;
  page: cv-compact;
  .cv-layout {
    gap: 24px 34px;
  }
  .cv-column[data-column="top"] {
    background: linear-gradient(white 0 116px, var(--cv-accent) 116px);
    padding: 24px 28px 22px;
  }
  .cv-column[data-column="top"] .cv-column-content {
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
    gap: 16px 36px;
  }
  .cv-column[data-column="top"] .cv-header {
    grid-column: 1;
    grid-row: 1;
    padding: 0;
    margin: 0;
    min-height: 76px;
    border: 0;
    background: white;
    z-index: 1;
  }
  [data-key="fullName"] {
    color: var(--cv-accent);
    font-size: 26px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: -0.5px;
  }
  [data-key="headline"] {
    color: #8c9ba0;
    font-weight: 300;
    text-transform: uppercase;
    margin-top: 5px;
  }
  .cv-column[data-column="top"] .cv-avatar-block {
    grid-column: 2;
    grid-row: 1 / 3;
    padding: 0;
    align-self: start;
    z-index: 1;
  }
  .cv-column[data-column="top"] .cv-avatar-frame {
    max-width: 180px;
  }
  .cv-column[data-column="top"] .cv-section[data-section-kind="summary"] {
    grid-column: 1;
    grid-row: 2;
    color: white;
    margin-top: 12px;
  }
  .cv-column[data-column="top"] [data-section-kind="basics"] {
    grid-column: 1 / -1;
    grid-row: 3;
    color: white;
  }
  .cv-column[data-column="top"] .cv-section {
    grid-column: 1 / -1;
  }
  [data-key="heading"] {
    color: inherit;
    border-color: currentColor;
    font-size: 15px;
    letter-spacing: 0;
  }
  .cv-column[data-column="top"] [data-key="heading"] {
    border: 0;
    padding: 0;
  }
  [data-section-kind="basics"] [data-key="heading"] {
    display: none;
  }
  [data-section-kind="basics"] .cv-item-content {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px 18px;
  }
  [data-section-kind="basics"] [data-label] {
    display: flex;
    gap: 10px;
    align-items: baseline;
    font-size: 12px;
  }
  [data-section-kind="basics"] [data-label]::before {
    content: "";
    flex: 0 0 18px;
    height: 18px;
    background: currentColor;
    mask: var(--cv-contact-icon) center / contain no-repeat;
  }
  .cv-column:not([data-column="top"]) {
    padding: 0 18px 16px;
  }
  .cv-item-content:has([data-key="timeStart"]) {
    grid-template-columns: minmax(0, 1fr) auto auto;
    column-gap: 12px;
  }
  .cv-item-content [data-key="head"] {
    grid-column: 1;
    grid-row: 1;
  }
  .cv-item-content [data-key="timeStart"] {
    grid-column: 2;
    grid-row: 1;
  }
  .cv-item-content [data-key="timeEnd"] {
    grid-column: 3;
    grid-row: 1;
    color: inherit;
  }
  .cv-item-content [data-key="subhead"] {
    grid-column: 1 / -1;
    grid-row: 2;
    font-style: italic;
    margin-top: 7px;
  }
  .cv-item-content [data-key="desc"] {
    grid-column: 1 / -1;
    grid-row: 3;
    margin-top: 3px;
  }
}

/* 04 — Portrait and summary at the top; navy education block and right sidebar. */

.cv-editor-paper[data-template="modern-4"] {
  padding: 20px;
  color: #111111;
  page: cv-compact;
  .cv-layout {
    gap: 18px;
  }
  .cv-column[data-column="top"] .cv-column-content {
    display: grid;
    grid-template-columns: 210px minmax(0, 1fr);
    grid-template-rows: max-content minmax(0, 1fr);
    gap: 12px 28px;
  }
  .cv-column[data-column="top"] .cv-avatar-block {
    grid-column: 1;
    grid-row: 1 / 3;
    padding: 0;
  }
  .cv-column[data-column="top"] .cv-header {
    grid-column: 2;
    grid-row: 1;
    min-height: 0;
    margin: 0;
    padding: 0 0 0 12px;
    border: 0;
    border-left: 3px solid var(--cv-accent);
  }
  [data-key="fullName"] {
    font-size: 25px;
    letter-spacing: 0;
  }
  [data-key="headline"] {
    font-size: 15px;
    color: inherit;
    margin-top: 5px;
    margin-bottom: 0;
  }
  .cv-column[data-column="top"] .cv-section[data-section-kind="summary"] {
    grid-column: 2;
    grid-row: 2;
    background: #f0f1f2;
    padding: 12px;
    margin: 0;
    border-radius: 3px;
  }
  .cv-column[data-column="top"] [data-section-kind="summary"] [data-key="heading"] {
    display: none;
  }
  .cv-column[data-column="top"] [data-section-kind="summary"] .cv-item {
    margin: 0;
  }
  .cv-column[data-column="top"] .cv-section {
    grid-column: 1 / -1;
  }
  [data-key="heading"] {
    border: 0;
    color: var(--cv-accent);
    padding-bottom: 0;
    margin-bottom: 12px;
    letter-spacing: 0;
    font-size: 16px;
  }
  [data-key="heading"]::after {
    content: "";
    display: block;
    width: 170px;
    max-width: 100%;
    border-bottom: 2px solid currentColor;
    margin-top: 7px;
  }
  [data-section-kind="education"] {
    background: var(--cv-accent);
    color: white;
    padding: 18px;
    margin-top: 0;
  }
  [data-section-kind="education"] [data-key="heading"] {
    color: inherit;
  }
  .cv-item-content {
    display: flex !important;
    flex-wrap: wrap;
    gap: 4px 6px;
  }
  .cv-item-content [data-key="head"] {
    order: 0;
    flex-basis: 100%;
  }
  .cv-item-content [data-key="subhead"] {
    order: 1;
    font-weight: 600;
  }
  .cv-item-content [data-key="timeStart"] {
    order: 2;
  }
  .cv-item-content [data-key="timeStart"]::before {
    content: "(";
  }
  .cv-item-content [data-key="timeEnd"] {
    order: 3;
    color: inherit;
  }
  .cv-item-content [data-key="timeEnd"]::before {
    position: static;
    content: "- ";
  }
  .cv-item-content [data-key="timeEnd"]::after {
    content: ")";
  }
  .cv-item-content [data-key="desc"] {
    order: 4;
    flex-basis: 100%;
    margin-top: 5px;
  }
  .cv-column[data-column="right"] .cv-item-content {
    display: block !important;
  }
  [data-section-kind="basics"] [data-label] {
    display: flex;
    gap: 10px;
    align-items: baseline;
    margin: 7px 0;
  }
  [data-section-kind="basics"] [data-label]::before {
    content: "";
    flex: 0 0 13px;
    height: 13px;
    background: currentColor;
    mask: var(--cv-contact-icon) center / contain no-repeat;
  }
  .cv-column[data-column="right"] [data-key="timeStart"]::before,
  .cv-column[data-column="right"] [data-key="timeEnd"]::after {
    content: none;
  }
  .cv-column[data-column="right"] [data-key="timeStart"],
  .cv-column[data-column="right"] [data-key="timeEnd"] {
    display: inline-block;
  }
  .cv-column[data-column="right"] [data-key="timeEnd"]:has(p:empty) {
    display: none;
  }
}

/* 05 — Gray business card, cream main column and charcoal right sidebar. */

${warmSectionIconCss}

.cv-editor-paper[data-template="modern-5"] {
  padding: 0;
  background: #fcf8e1;
  color: #111111;
  border-radius: 26px 26px 0 0;
  page: cv-warm;
  .cv-layout {
    gap: 0;
    min-height: 273mm;
    grid-template-rows: auto 1fr;
  }
  .cv-column {
    padding: 28px;
  }
  .cv-column .cv-header {
    display: block;
    padding: 0;
    min-height: 0;
    margin: 0;
    border: 0;
  }
  .cv-column[data-column="top"] {
    background: #7c7a78;
    color: white;
    border-radius: 26px 26px 0 0;
    padding: 26px 28px;
    text-align: right;
  }
  .cv-column[data-column="left"] {
    background: #fcf8e1;
  }
  .cv-column[data-column="right"] {
    background: #353a3d;
    color: white;
    padding: 26px;
  }
  [data-key="fullName"] {
    font-size: 25px;
    letter-spacing: 0;
    line-height: 1.3;
  }
  [data-key="headline"] {
    font-size: 16px;
    color: inherit;
    margin: 8px 0 0;
  }
  .cv-column-content > .cv-section:first-child,
  .cv-column-content > [data-node-view-content-react] > .react-renderer:first-child .cv-section {
    margin-top: 0;
  }
  [data-key="heading"] {
    display: flex;
    align-items: center;
    gap: 14px;
    color: var(--cv-accent);
    text-transform: none;
    font-weight: 600;
    font-size: 16px;
    letter-spacing: 0;
    border: 0;
    padding: 0;
    margin-bottom: 16px;
  }
  [data-key="heading"]::before {
    content: "";
    flex: 0 0 30px;
    height: 30px;
    border-radius: 50%;
    background: var(--cv-accent) var(--cv-section-icon, none) center / 20px no-repeat;
  }
  [data-key="heading"]::after {
    content: "";
    flex: 1;
    height: 1px;
    background: currentColor;
  }
  [data-key="heading"] p {
    flex-shrink: 0;
    max-width: calc(100% - 44px);
  }
  [data-section-kind="summary"] [data-key="heading"] {
    display: block;
  }
  [data-section-kind="summary"] [data-key="heading"]::before,
  [data-section-kind="summary"] [data-key="heading"]::after {
    content: none;
  }
  .cv-item-content:has([data-key="timeStart"]) {
    grid-template-columns: minmax(0, 1fr) auto auto;
    gap: 0 12px;
  }
  .cv-item-content [data-key="head"] {
    grid-column: 1;
    grid-row: 1;
    font-weight: 700;
  }
  .cv-item-content [data-key="timeStart"] {
    grid-column: 2;
    grid-row: 1;
  }
  .cv-item-content [data-key="timeEnd"] {
    grid-column: 3;
    grid-row: 1;
    color: inherit;
  }
  .cv-item-content [data-key="subhead"] {
    grid-column: 1 / -1;
    grid-row: 2;
    margin-top: 10px;
  }
  .cv-item-content [data-key="desc"] {
    grid-column: 1 / -1;
    grid-row: 3;
    margin-top: 10px;
  }
  .cv-item-content [data-key="timeStart"],
  .cv-item-content [data-key="timeEnd"] {
    font-size: 12px;
  }
  [data-section-kind="summary"] [data-key="desc"] {
    margin-top: 0;
  }
  .cv-avatar-block {
    padding: 0;
    margin-bottom: 22px;
  }
  .cv-avatar-frame {
    aspect-ratio: 1;
    border-radius: 50%;
    max-width: 200px;
  }
  .cv-column[data-column="right"] [data-key="heading"] {
    color: inherit;
    font-size: 16px;
  }
  .cv-column[data-column="right"] [data-key="heading"]::before {
    content: none;
  }
  .cv-column[data-column="right"] [data-key="heading"] p {
    max-width: 100%;
  }
  .cv-column[data-column="right"] .cv-item-content {
    display: block;
  }
  .cv-column[data-column="right"] [data-key="timeStart"],
  .cv-column[data-column="right"] [data-key="timeEnd"] {
    display: inline-block;
  }
  .cv-column[data-column="right"] [data-key="timeEnd"]::before {
    position: static;
    margin: 0 5px;
  }
  .cv-column[data-column="right"] [data-key="timeEnd"]:has(p:empty) {
    display: none;
  }
  [data-section-kind="basics"] [data-key="heading"] {
    display: none;
  }
  [data-section-kind="basics"] .cv-item {
    margin-top: 0;
  }
  [data-section-kind="basics"] .cv-item-content,
  .cv-column[data-column="right"] [data-section-kind="basics"] .cv-item-content {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 5px;
    font-size: 12px;
    font-weight: 500;
  }
  [data-section-kind="basics"] [data-label] {
    display: flex;
    gap: 12px;
    align-items: center;
    position: relative;
    grid-column: 1;
  }
  [data-section-kind="basics"] [data-label]::before {
    content: "";
    flex: 0 0 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--cv-accent);
  }
  [data-section-kind="basics"] [data-label]::after {
    content: "";
    position: absolute;
    left: 4px;
    top: 50%;
    transform: translateY(-50%);
    width: 12px;
    height: 12px;
    background: white;
    mask: var(--cv-contact-icon) center / contain no-repeat;
  }
  [data-section-kind="basics"] [data-key="phone"] { grid-row: 1; }
  [data-section-kind="basics"] [data-key="email"] { grid-row: 2; }
  [data-section-kind="basics"] [data-key="website"] { grid-row: 3; }
  [data-section-kind="basics"] [data-key="address"] { grid-row: 4; }
  [data-section-kind="basics"] [data-key="dateOfBirth"] { grid-row: 5; }
  [data-section-kind="basics"] [data-key="gender"] { grid-row: 6; }
  [data-section-kind="skills"] .cv-item + .cv-item {
    margin-top: 20px;
  }
  [data-section-kind="skills"] [data-skill-level] [data-key="desc"] {
    background: linear-gradient(to right, var(--cv-accent) var(--cv-skill-level), #cecece var(--cv-skill-level));
    color: #203040;
    font-size: 10px;
    line-height: 12px;
    text-align: right;
    padding-right: 4px;
    margin-top: 7px;
    min-height: 12px;
  }
  &[data-layout="one-column"] .cv-column {
    padding: 28px;
  }
  &[data-layout="one-column"] .cv-layout {
    grid-template-rows: auto;
  }
  &[data-layout="one-column"] .cv-avatar-block {
    margin-top: 22px;
  }
}

/* The sixth existing skin remains available. */

.cv-editor-paper[data-template="modern-6"] .cv-header {
  background: #f1f7f8;
  padding: 20px;
}

@page cv-sidebar {
  size: A4;
  margin: 0;
}

@page cv-bands {
  size: A4;
  margin: 7mm 11mm;
}

@page cv-compact {
  size: A4;
  margin: 5mm;
}

@page cv-warm {
  size: A4;
  margin: 0;
}

@media print {
  .cv-editor-paper[data-template="modern-1"] .cv-layout {
    min-height: 297mm;
  }
  .cv-editor-paper[data-template="modern-5"] .cv-layout {
    min-height: 297mm;
  }
  .cv-editor-paper .cv-avatar-empty > span {
    display: none;
  }
}
`;
