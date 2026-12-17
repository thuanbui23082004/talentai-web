import { Suspense } from 'react';
import { CandidateInterviewDetail } from '@/features/interviews';

async function Detail({ params }: { params: Promise<{ interviewId: string }> }) { const { interviewId } = await params; return <CandidateInterviewDetail id={interviewId} />; }
export default function Page({ params }: { params: Promise<{ interviewId: string }> }) { return <Suspense fallback={null}><Detail params={params} /></Suspense>; }
