import { SessionRecovery } from '@/features/auth';
import { sessionReturnPath } from '@/lib/auth/recovery';

export const metadata = { title: 'Tạm gián đoạn — TalentAI', robots: { index: false, follow: false } };

export default async function SessionUnavailablePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const params = await searchParams;
    const next = typeof params.next === 'string' ? params.next : undefined;
    const seconds = Number(params.retryAfter);
    const retryAfter = Number.isInteger(seconds) && seconds > 0 && seconds <= 3600 ? seconds : 60;
    return <SessionRecovery key={`${next}:${params.reason}:${retryAfter}`} returnTo={sessionReturnPath(next)} rateLimited={params.reason === 'rate-limited'} retryAfter={retryAfter} />;
}
