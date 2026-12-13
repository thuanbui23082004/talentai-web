import type { JobFilters } from "./types";

export const jobKeys = {
    categories: ["jobs", "categories"] as const,
    all: ["jobs"] as const,
    list: (filters: JobFilters) => [...jobKeys.all, "list", filters] as const,
};

export const savedJobKeys = {
    list: (userId?: string) => ["saved-jobs", userId, "list"] as const,
    mutations: (userId?: string) => ["saved-jobs", userId, "change"] as const,
};

export const recruiterJobKeys = {
    hot: (id: string) => ['recruiter-jobs', 'hot', id] as const,
    all: ["recruiter-jobs"] as const,
    lists: () => [...recruiterJobKeys.all, "list"] as const,
    counts: (userId?: string) =>
        [...recruiterJobKeys.lists(), "counts", userId] as const,
    detail: (id: string) => [...recruiterJobKeys.all, "detail", id] as const,
    options: () => [...recruiterJobKeys.all, "options"] as const,
    postingOptions: () =>
        [...recruiterJobKeys.all, "options", "posting"] as const,
    locations: () => [...recruiterJobKeys.all, "locations"] as const,
};
