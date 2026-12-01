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
    return (
        <>
            <AnalysisError error={start.error} toast />
            {task && (
                <div
                    className={`ai-progress ai-progress-${task.status}`}
                    aria-label={t(`phases.${analysisPhase(task)}`)}
                >
                    <div className="ai-progress-title">
                        <strong role="status">
                            {t(`phases.${analysisPhase(task)}`)}
                        </strong>
                        {task.progress !== undefined && (
                            <span>{task.progress}%</span>
                        )}
                    </div>
                    <progress
                        max={100}
                        value={task.progress}
                        aria-label={t(`phases.${analysisPhase(task)}`)}
                    />
                    {progress.isError ? (
                        <div role="alert">
                            <p>{t("progressError")}</p>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void progress.refetch()}
                            >
                                {t("retry")}
                            </Button>
                        </div>
                    ) : task.status === "failed" ? (
                        <ActionFeedback variant="error" title={t(
                                `errors.${analysisErrorKeys[task.error?.code ?? "AI_ANALYSIS_FAILED"] ?? "analysisFailed"}`,
                            )} />
                    ) : task.status === "completed" ? (
                        <ActionFeedback title={task.type === "screening" && task.result
                                ? t("completeSummary", task.result)
                                : t("completedMatch")} />
                    ) : null}
                </div>
            )}
        </>
    );
}
