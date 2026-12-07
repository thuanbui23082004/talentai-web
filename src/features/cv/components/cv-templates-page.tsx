"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui";
import { buttonVariants } from "@/components/ui/button";
import { CandidatePageTitle } from "@/components/layout/candidate/candidate-page-title";
import { PageDescription } from "@/components/shared/page-heading";
import { BrandLogo } from "@/components/shared/brand-logo";
import { cn } from "@/lib/utils";
import { cvTemplate } from "@/lib/cv-document/templates";
import { cvKeys } from "../query-keys";
import { createEditorDocument, listEditorTemplates } from "../services/cv-documents";
import { cvManagementMessages as messages } from "../messages";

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
        <div className="cv-library-hero relative isolate min-h-44 overflow-hidden rounded-2xl bg-linear-to-r from-primary-hover via-brand-bright to-[var(--candidate-hero-middle)] px-5 py-6 text-white shadow-card sm:px-7 sm:py-7 lg:px-8">
          <div className="relative z-10 sm:w-[65%] lg:w-[72%]">
            <div className="pr-24 sm:pr-0">
              <div className="mb-3 h-5 w-16">
                <div className="origin-top-left scale-50"><BrandLogo light /></div>
              </div>
              <h2 id="cv-template-heading" className="text-lg leading-7 font-bold sm:text-xl lg:text-2xl lg:leading-8">
                {messages.templatesHeroTitle}
              </h2>
            </div>
            <p className="mt-2 text-xs leading-5 text-white/90 sm:text-sm sm:leading-6">
              {messages.templatesHeroDescription}
            </p>
          </div>
          <Image
            src="/images/home/ai-cv-mascot.webp"
            alt=""
            width={720}
            height={720}
            loading="eager"
            sizes="(min-width: 640px) 192px, 96px"
            className="absolute top-5 right-3 size-24 object-contain sm:top-auto sm:-bottom-6 sm:right-4 sm:size-48 lg:right-10"
          />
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
