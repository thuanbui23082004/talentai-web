'use client';

import { canUseAiMatching } from '../ai-matching-access';
import { useCurrentSubscription } from './use-current-subscription';

export function useAiMatchingAccess() {
    const query = useCurrentSubscription();
    return { ...query, allowed: query.isSuccess && canUseAiMatching(query.data) };
}
