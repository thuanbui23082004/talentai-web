"use client";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ActionFeedback } from '@/components/shared/action-feedback';
import { analysisPhase } from "@/features/cv-analysis";
import { analysisErrorKeys, ScreeningError } from "@/features/matching/errors";
import type { useRecruiterAnalysis } from "@/features/matching/hooks/use-recruiter-analysis";
import "./recruiter-analysis.css";
export function AnalysisError({ error, toast = false }: { error: unknown; toast?: boolean }) {
    const t = useTranslations("RecruiterAI");
    if (error && toast) return <ActionFeedback variant="error" title={t(`errors.${error instanceof ScreeningError ? error.key : 'request'}`)} />;
    return error ? (
        <p className="ai-error" role="alert">
            {t(
                `errors.${error instanceof ScreeningError ? error.key : "request"}`,
            )}
        </p>
    ) : null;
}
export function AnalysisProgress({
    analysis,
}: {
    analysis: ReturnType<typeof useRecruiterAnalysis>;
}) {
    const t = useTranslations("RecruiterAI");
    const { task, progress, start } = analysis;
    if (start.error) return <AnalysisError error={start.error} toast />;
    if (start.isPending) return <ActionFeedback variant="loading" title={t("phases.queued")} />;
    if (!task) return null;
    if (progress.isError) return <ActionFeedback variant="error" title={t("progressError")} actions={<Button size="sm" variant="outline" onClick={() => void progress.refetch()}>{t("retry")}</Button>} />;
    if (task.status === "failed") return <ActionFeedback variant="error" title={t(`errors.${analysisErrorKeys[task.error?.code ?? "AI_ANALYSIS_FAILED"] ?? "analysisFailed"}`)} />;
    if (task.status === "completed") return <ActionFeedback title={task.type === "screening" && task.result ? t("completeSummary", task.result) : t("completedMatch")} />;
    return <ActionFeedback variant="loading" title={t(`phases.${analysisPhase(task)}`)} progress={task.progress} description={task.progress !== undefined ? `${task.progress}%` : undefined} />;
}
