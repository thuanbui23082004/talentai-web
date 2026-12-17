"use client";

import { useEffect } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useSession } from "@/features/auth";
import { listRecruiterJobs } from "@/features/jobs";
import { filterJobPipeline } from "../job-pipeline-view";
import { listJobPipeline } from "../services/recruiter-applications";
import { recruiterApplicationKeys } from "../query-keys";

export function useApplicantSearch(query: string) {
    const { user } = useSession();
    const jobs = useQuery({
        queryKey: [...recruiterApplicationKeys.all, "search-jobs", user?.id],
        enabled: user?.role === "recruiter",
        retry: false,
        queryFn: async ({ signal }) => {
            const first = await listRecruiterJobs({ page: 1 }, signal);
            const items = [...first.items];
            for (let page = 2; page <= first.meta.totalPages; page++) {
                items.push(...(await listRecruiterJobs({ page }, signal)).items);
            }
            return items.map(({ id, title }) => ({ id, title }));
        },
    });
    const ids = jobs.data?.map(job => job.id) ?? [];
    const search = useInfiniteQuery({
        queryKey: [...recruiterApplicationKeys.all, "search", user?.id, ids],
        enabled: user?.role === "recruiter" && jobs.isSuccess,
        retry: false,
        gcTime: 0,
        initialPageParam: 0,
        queryFn: async ({ signal, pageParam }) => {
            // The backend exposes recruiter applications per job only.
            const batch = ids.slice(pageParam, pageParam + 3);
            const responses = await Promise.allSettled(batch.map(id => listJobPipeline(id, signal)));
            signal.throwIfAborted();
            const items = responses.flatMap(response => response.status === "fulfilled"
                ? response.value.map(({ id, fullName, email, jobTitle, appliedAt }) =>
                    ({ id, fullName, email, jobTitle, appliedAt }))
                : []);
            return { items, failed: responses.some(response => response.status === "rejected") };
        },
        getNextPageParam: (_, pages) => pages.length * 3 < ids.length ? pages.length * 3 : undefined,
    });
    const { hasNextPage, isFetching, isError, fetchNextPage } = search;
    useEffect(() => {
        if (hasNextPage && !isFetching && !isError) void fetchNextPage();
    }, [hasNextPage, isFetching, isError, fetchNextPage]);
    const matches = filterJobPipeline(search.data?.pages.flatMap(page => page.items) ?? [], query)
        .sort((a, b) => Date.parse(b.appliedAt) - Date.parse(a.appliedAt))
        .slice(0, 5);
    return {
        jobs,
        applications: {
            data: matches,
            isPending: search.isPending || isFetching || hasNextPage,
            isError: isError || search.data?.pages.some(page => page.failed),
            refetch: search.refetch,
        },
    };
}
