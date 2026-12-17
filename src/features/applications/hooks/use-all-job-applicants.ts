import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth";
import { listRecruiterJobs, recruiterJobKeys } from "@/features/jobs";
import { recruiterApplicationKeys } from "../query-keys";
import { reconcileJobApplicant } from "../job-pipeline-view";
import { listJobApplicants, type JobApplicantFilters } from "../services/recruiter-applications";

type Cursor = { jobPage: number; offset: number; remaining: { id: string; page: number }[] };

// The recruiter endpoint is scoped to one job. Only advance on explicit request.
export function useAllJobApplicants(enabled: boolean, status: JobApplicantFilters["status"]) {
    const { user } = useSession();
    const client = useQueryClient();
    return useInfiniteQuery({
        queryKey: [...recruiterApplicationKeys.all, "across-jobs", user?.id, status],
        enabled: enabled && user?.role === "recruiter",
        retry: false, gcTime: 0, refetchOnWindowFocus: false,
        initialPageParam: { jobPage: 1, offset: 0, remaining: [] } as Cursor,
        queryFn: async ({ pageParam, signal }) => {
            const { jobPage, offset, remaining } = pageParam;
            const jobs = await client.fetchQuery({
                queryKey: [...recruiterJobKeys.lists(), { page: jobPage, pageSize: 100 }],
                queryFn: ({ signal }) => listRecruiterJobs({ page: jobPage, pageSize: 100 }, signal),
                staleTime: 60_000,
            });
            signal.throwIfAborted();
            const fresh = jobs.items.slice(offset, offset + 3 - remaining.length);
            const batch = [...remaining, ...fresh.map(job => ({ id: job.id, page: 1 }))];
            const pages = await Promise.all(batch.map(job =>
                listJobApplicants(job.id, { status, page: job.page, pageSize: 9 }, signal)));
            const more = pages.flatMap((page, index) => page.meta.page < page.meta.totalPages ?
                [{ id: batch[index].id, page: batch[index].page + 1 }] : []);
            const nextOffset = offset + fresh.length;
            const next = more.length || nextOffset < jobs.items.length
                ? { jobPage, offset: nextOffset, remaining: more }
                : jobPage < jobs.meta.totalPages ? { jobPage: jobPage + 1, offset: 0, remaining: [] } : undefined;
            const items = pages.flatMap(page => page.items).map(row => reconcileJobApplicant(
                client.getQueryData(recruiterApplicationKeys.jobApplicant(user?.id, row.id)), row,
            )).filter(row => !status || row.status === status);
            return { items, next };
        },
        getNextPageParam: page => page.next,
    });
}
