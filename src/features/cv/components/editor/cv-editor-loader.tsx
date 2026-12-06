"use client";
import dynamic from "next/dynamic";

export const CvEditorPage = dynamic(
  () => import("./cv-editor-page").then((module) => module.CvEditorPage),
  {
    ssr: false,
    loading: () => (
      <p role="status" className="p-8 text-muted-foreground">
        Đang tải công cụ chỉnh sửa CV…
      </p>
    ),
  },
);
