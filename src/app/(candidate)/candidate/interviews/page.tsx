import { Suspense } from 'react';
import { CandidateInterviewWorkspace } from '@/features/interviews';

export default function Page() { return <Suspense fallback={null}><CandidateInterviewWorkspace /></Suspense>; }
