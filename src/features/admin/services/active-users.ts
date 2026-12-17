import { apiClient, ApiError } from '@/lib/api';
import {
  activeUsersDataSchema,
  type ActiveUsersData,
} from '@/features/admin/schemas/active-users';

const DEFAULT_RETRY_AFTER_SECONDS = 30;
const MIN_RETRY_AFTER_SECONDS = 5;
const MAX_RETRY_AFTER_SECONDS = 300;

export class ActiveUsersError extends ApiError {
  public readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    status: number,
    codeOrBody: ConstructorParameters<typeof ApiError>[2],
    retryAfterSeconds?: number,
  ) {
    super(message, status, codeOrBody);
    this.name = 'ActiveUsersError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function parseClientRetryAfter(header: string | null): number {
  if (!header) return DEFAULT_RETRY_AFTER_SECONDS;
  const seconds = Number.parseInt(header.trim(), 10);
  if (!Number.isFinite(seconds) || seconds <= 0) return DEFAULT_RETRY_AFTER_SECONDS;
  return Math.min(MAX_RETRY_AFTER_SECONDS, Math.max(MIN_RETRY_AFTER_SECONDS, seconds));
}

export async function getActiveUsers(signal?: AbortSignal): Promise<ActiveUsersData> {
  const result = await apiClient.GET('/admin/active-users', {
    signal,
    cache: 'no-store',
  });
  if (result.error) {
    const status = result.response.status;
    const retryAfter =
      status === 429
        ? parseClientRetryAfter(result.response.headers.get('Retry-After'))
        : undefined;
    throw new ActiveUsersError('ACTIVE_USERS_FAILED', status, result.error, retryAfter);
  }
  return activeUsersDataSchema.parse(result.data);
}
