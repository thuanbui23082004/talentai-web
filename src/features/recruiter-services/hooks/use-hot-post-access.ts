'use client';
import { getHotPostAccess } from '../hot-post-access';
import { useCurrentSubscription } from './use-current-subscription';

export function useHotPostAccess() {
  const query = useCurrentSubscription();
  return { ...query, ...getHotPostAccess(query.data, query.dataUpdatedAt), allowed: query.isSuccess && getHotPostAccess(query.data, query.dataUpdatedAt).allowed };
}
