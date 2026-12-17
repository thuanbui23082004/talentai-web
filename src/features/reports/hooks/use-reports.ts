"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth";
import { createReport, getMyReports, searchReportSubjects } from "../services/reports";
import type { ReportTarget, ViolationReportInput } from "../types";

export function useMyReports(page: number) {
    const { user } = useSession();
    return useQuery({ queryKey: ["my-reports", user?.id, page], queryFn: ({ signal }) => getMyReports(page, signal), enabled: user?.role === "candidate", staleTime: 30_000, retry: false });
}
export function useReportSearch(target: ReportTarget, keyword: string, page: number) {
    return useQuery({
        queryKey: ["report-subjects", target, keyword, page],
        queryFn: ({ signal }) => searchReportSubjects(target, keyword, page, signal),
        enabled: !!keyword,
        staleTime: 5 * 60_000,
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });
}

export function useCreateReport(returnToFirstPage = false) {
    const client = useQueryClient();
    return useMutation({
        retry: false,
        mutationFn: ({ target, input }: { target: ReportTarget; input: ViolationReportInput }) => createReport(target, input),
        onSuccess: () => {
            // Switching to page one fetches its invalidated query without refreshing the old page.
            void client.invalidateQueries({ queryKey: ["my-reports"], refetchType: returnToFirstPage ? "none" : "active" });
        },
    });
}
