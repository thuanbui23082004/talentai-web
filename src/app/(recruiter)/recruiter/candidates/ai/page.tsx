import { Suspense } from 'react';
import { RecruiterAiResults, RecruiterAiResultsSkeleton } from '@/features/matching';

export default function RecruiterAiPage() {
  return <Suspense fallback={<RecruiterAiResultsSkeleton />}><RecruiterAiResults /></Suspense>;
}
