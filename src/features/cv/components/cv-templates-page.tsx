"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import { Button } from "@/components/ui";
import { buttonVariants } from "@/components/ui/button";
import { CandidatePageTitle } from "@/components/layout/candidate/candidate-page-title";
import { PageDescription } from "@/components/shared/page-heading";
import { cn } from "@/lib/utils";
import { cvTemplate } from "@/lib/cv-document/templates";
import { cvKeys } from "../query-keys";
import { createEditorDocument, listEditorTemplates } from "../services/cv-documents";

export function CvTemplatesPage() {
  const router = useRouter();
  const templates = useQuery({
    queryKey: cvKeys.templates(),
    queryFn: listEditorTemplates,
    retry: false,
  });
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const creation = useRef<{ templateId: string; requestId: string } | null>(
    null,
  );

  async function chooseTemplate(templateId: string) {
    if (pending) return;
    if (creation.current?.templateId !== templateId)
      creation.current = { templateId, requestId: crypto.randomUUID() };
    setPending(true);
    setMessage("");
    try {
      const document = await createEditorDocument({
        clientRequestId: creation.current!.requestId,
        title: "CV của tôi",
        source: { kind: "template", templateId, locale: "vi" },
      });
      router.push(`/candidate/cv/editor/${document.id}`);
    } catch {
      setMessage(
        "Chưa tạo được CV. Nhấn Dùng mẫu lần nữa để thử lại cùng yêu cầu, tránh tạo trùng.",
      );
      setPending(false);
    }
  }

  return (
    <div className="candidate-page space-y-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <CandidatePageTitle>Mẫu CV</CandidatePageTitle>
          <PageDescription className="mt-1.5">
            Chọn bố cục phù hợp và chỉnh sửa trực tiếp để tạo CV của riêng bạn.
          </PageDescription>
        </div>
        <Link
          href="/candidate/cv"
          className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}
        >
          <ArrowLeft size={16} aria-hidden="true" /> CV của tôi
        </Link>
      </header>
      {message && (
        <p role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
          {message}
        </p>
      )}
      <section
        id="cv-template-library"
        aria-labelledby="cv-template-heading"
        className="scroll-mt-24 space-y-5"
      >
        <div className="flex items-center gap-4 rounded-2xl bg-primary p-6 text-white">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/15">
            <Plus size={24} />
          </span>
          <div>
            <h2 id="cv-template-heading" className="text-lg font-semibold">
              Một khởi đầu chuyên nghiệp
            </h2>
            <p className="mt-1 text-sm text-white/85">
              6 mẫu CV có sẵn nội dung. Chọn mẫu, viết câu chuyện của bạn.
            </p>
          </div>
        </div>
        {templates.isPending && <p role="status">Đang tải mẫu CV…</p>}
        {templates.isError && (
          <div role="alert">
            Không tải được mẫu.
            <Button variant="outline" onClick={() => void templates.refetch()}>
              Thử lại
            </Button>
          </div>
        )}
        {templates.data?.items.length === 0 && <p>Chưa có mẫu CV khả dụng.</p>}
        <div className="grid gap-5 sm:grid-cols-2">
          {templates.data?.items.map((template, index) => (
            <article
              key={template.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card"
            >
              <TemplateThumbnail templateId={template.id} />
              <div className="flex flex-1 flex-col gap-4 p-4">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold">{template.name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Mẫu 0{index + 1} · {cvTemplate(template.id).description}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  className="mt-auto w-full"
                  disabled={pending}
                  onClick={() => void chooseTemplate(template.id)}
                >
                  Dùng mẫu <ArrowRight size={14} />
                </Button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function TemplateThumbnail({ templateId }: { templateId: string }) {
  return (
    <div className="bg-secondary/40 p-4" aria-hidden="true">
      <div className="relative aspect-[210/297] w-full overflow-hidden rounded-sm bg-white shadow-card">
        <Image
          fill
          unoptimized
          src={`/cv-templates/${templateId}.webp`}
          alt=""
          className="object-contain object-top"
          sizes="(min-width: 1280px) 550px, (min-width: 640px) 45vw, 90vw"
        />
      </div>
    </div>
  );
}
