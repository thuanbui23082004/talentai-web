import { getBackendTimeoutMs } from '@/lib/env';
import { snapshotResponse, restoreResponse, type ResponseSnapshot } from '../response-snapshot';

const pendingReads = new Map<string, Promise<ResponseSnapshot>>();

// Public GETs only: no cookies or Authorization. Private/session reads never use
// this cache. Detail requests remain fresh for closed-job and share checks.
export async function readPublicResource(target: URL, revalidateSeconds = 0) {
    const timeoutMs = getBackendTimeoutMs(5000);
    const key = `${target.href}\0${revalidateSeconds}\0${timeoutMs}`;
    let pending = pendingReads.get(key);
    if (!pending) {
        pending = (async () => {
            const response = await fetch(target, {
                headers: { Accept: 'application/json' },
                ...(revalidateSeconds > 0
                    ? { cache: 'force-cache' as const, next: { revalidate: revalidateSeconds } }
                    : { cache: 'no-store' as const }),
                redirect: 'error',
                signal: AbortSignal.timeout(timeoutMs),
            });
            return snapshotResponse(response);
        })().finally(() => pendingReads.delete(key));
        pendingReads.set(key, pending);
    }
    return restoreResponse(await pending);
}
