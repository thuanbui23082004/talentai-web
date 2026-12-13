type Page<T> = { items: T[]; meta: { totalPages: number } };

/** Read metadata once, then fetch at most three remaining pages concurrently.
 * Preserve page order, propagate failures and never return a partial calendar.
 */
export async function readAllInterviewPages<T>(read: (page: number) => Promise<Page<T>>, signal?: AbortSignal): Promise<T[]> {
    signal?.throwIfAborted();
    const first = await read(1);
    const items = [...first.items];
    for (let page = 2; page <= first.meta.totalPages; page += 3) {
        signal?.throwIfAborted();
        const pages = Array.from({ length: Math.min(3, first.meta.totalPages - page + 1) }, (_, index) => page + index);
        const results = await Promise.all(pages.map(read));
        for (const result of results) items.push(...result.items);
    }
    return items;
}
