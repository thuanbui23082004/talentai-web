import Link from 'next/link';
import { ArrowLeft, Trophy } from 'lucide-react';
import { PageTitle, PageDescription } from '@/components/shared/page-heading';
import { Skeleton } from '@/components/ui/skeleton';
import './recruiter-ai-results.css';

export function MatchScoresSkeleton() {
    return <div className="air-score-skeleton" role="status" aria-label="Đang tải kết quả AI" aria-busy="true">
        <div className="air-scores-section" aria-hidden="true">
            <div className="air-gauge-container air-skeleton-gauge"><Skeleton className="h-8 w-16" /><Skeleton className="mt-2 h-3 w-20" /></div>
            <div className="air-breakdown-bars">{[0, 1].map(index => <div key={index}><Skeleton className="mb-3 h-4 w-44 max-w-full" /><Skeleton className="h-2 w-full" /></div>)}</div>
        </div>
        <div className="air-skills-grid" aria-hidden="true">{[0, 1].map(index => <div key={index} className="air-skill-card"><Skeleton className="h-4 w-36 max-w-full" /><div className="mt-4 flex flex-wrap gap-2"><Skeleton className="h-7 w-20" /><Skeleton className="h-7 w-24" /><Skeleton className="h-7 w-16" /></div></div>)}</div>
        <div className="air-comment-card" aria-hidden="true"><Skeleton className="mb-5 h-4 w-36" /><Skeleton className="mb-3 h-3 w-full" /><Skeleton className="h-3 w-4/5" /></div>
    </div>;
}

export function AiCandidateDetailSkeleton() {
    return <section className="air-detail-card" aria-hidden="true">
        <div className="air-detail-header">
            <div className="air-detail-profile-row"><Skeleton className="air-detail-avatar rounded-full" /><div className="min-w-0 flex-1 space-y-3"><Skeleton className="h-6 w-40 max-w-full" /><Skeleton className="h-4 w-72 max-w-full" /><Skeleton className="h-4 w-48 max-w-full" /></div></div>
            <div className="air-detail-header-tools"><Skeleton className="h-9 w-20" /><Skeleton className="h-9 w-20" /><Skeleton className="h-9 w-24" /></div>
        </div>
        <div className="air-detail-tabs-bar">{[96, 116, 98, 128].map(width => <div key={width} className="air-tab-item"><Skeleton className="h-4" style={{ width }} /></div>)}</div>
        <div className="air-tab-panel"><MatchScoresSkeleton /></div>
    </section>;
}

export function RecruiterAiResultsSkeleton({ jobId }: { jobId?: string | null }) {
    return <div className="air-page-wrapper" role="status" aria-label="Đang tải bảng xếp hạng AI" aria-busy="true">
        <header className="air-page-heading"><PageTitle>Bảng xếp hạng AI</PageTitle><PageDescription>Đối sánh hồ sơ với yêu cầu tuyển dụng và xem gợi ý từ AI.</PageDescription></header>
        <Link className="mb-5 inline-flex items-center gap-2 text-sm text-primary" href={jobId ? `/recruiter/candidates?jobId=${encodeURIComponent(jobId)}` : '/recruiter/candidates'}><ArrowLeft size={16} aria-hidden="true" />Danh sách ứng viên</Link>
        <div className="air-main-grid">
            <div className="air-job-card" aria-hidden="true">
                <div className="air-job-info-col"><Skeleton className="air-job-icon-box" /><div className="air-job-title-group flex-1"><Skeleton className="h-6 w-96 max-w-full" /><Skeleton className="mt-2 h-4 w-56 max-w-full" /><Skeleton className="mt-3 h-4 w-64 max-w-full" /></div></div>
                <div className="air-job-actions-col"><div className="air-stats-group">{[0, 1, 2].map(index => <div className="air-stat-box" key={index}><Skeleton className="h-7 w-8" /><Skeleton className="h-8 w-16" /></div>)}</div><Skeleton className="h-11 w-36" /></div>
            </div>
            <aside className="air-ranking-card" aria-hidden="true">
                <div className="air-ranking-header"><div className="air-ranking-title-row"><Trophy size={20} className="air-trophy-icon" /><h2 className="air-ranking-title">Xếp hạng ứng viên</h2></div><p className="air-sort-label">Theo điểm phù hợp từ AI · Cao đến thấp</p></div>
                <div className="air-search-container"><Skeleton className="h-11 w-full" /></div>
                <div className="air-candidates-list">{[0, 1, 2].map(index => <div key={index} className="air-candidate-item"><Skeleton className="size-7 shrink-0 rounded-full" /><Skeleton className="air-candidate-avatar rounded-full" /><div className="air-candidate-info"><Skeleton className="h-4 w-24 max-w-full" /><Skeleton className="h-3 w-16" /><Skeleton className="h-1.5 w-full" /></div><Skeleton className="h-4 w-8" /></div>)}</div>
                <div className="air-ranking-footer"><Skeleton className="h-3 w-36" /><div className="air-pagination-buttons"><Skeleton className="size-9" /><Skeleton className="size-9" /></div></div>
            </aside>
            <AiCandidateDetailSkeleton />
        </div>
    </div>;
}
