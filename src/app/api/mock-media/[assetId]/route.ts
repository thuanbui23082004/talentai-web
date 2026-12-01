import { NextRequest, NextResponse } from 'next/server';
import { getServerEnv } from '@/lib/env';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { getMockAccounts, getMockMedia } from '@/server/bff/recruiter/account-company-handler';
import { getMockCandidateAvatar } from '@/server/bff/candidate/mock-profile';
import { getRecruiterApplicationStore } from '@/server/bff/recruiter/application-store';
import { getRecruiterMockStore } from '@/server/bff/recruiter/mock-store';

// Asset serving for mock upload URLs, not a backend API contract endpoint.
export async function GET(request: NextRequest, { params }: { params: Promise<{ assetId: string }> }) {
  const env = getServerEnv();
  const session = await readRequestIdentity(request);
  const user = session?.user;
  if ((user?.role === 'candidate' ? env.PROFILE_DATA_MODE ?? env.DATA_MODE : env.DATA_MODE) !== 'mock') return new NextResponse(null, { status: 404 });
  const media = getMockMedia().get((await params).assetId);
  if (!user || !media) return new NextResponse(null, { status: 404 });
  const ownerRole = media.ownerRole ?? 'recruiter';
  const ownImage = user.role === ownerRole && media.ownerId === user.id;
  const store = getRecruiterMockStore();
  const companyId = store.workspaces.get(user.id)?.companyId ?? getMockAccounts().get(user.id)?.user.companyId;
  const sharedCandidateAvatar = user.role === 'recruiter' && ownerRole === 'candidate'
    && (env.PROFILE_DATA_MODE ?? env.DATA_MODE) === 'mock'
    && getMockCandidateAvatar(media.ownerId) === new URL(request.url).pathname
    && Boolean(companyId && getRecruiterApplicationStore().some(application => application.candidate.id === media.ownerId
      && store.jobs.some(job => job.id === application.jobId && job.company.id === companyId)));
  if (!ownImage && !sharedCandidateAvatar) return new NextResponse(null, { status: 404 });
  if (user.role === 'recruiter' && getMockAccounts().get(user.id)?.user.status !== 'active') return new NextResponse(null, { status: 404 });
  return new NextResponse(new Blob([Uint8Array.from(media.bytes)], { type: media.type }), { headers: { 'Content-Type': media.type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Content-Disposition': 'inline' } });
}
