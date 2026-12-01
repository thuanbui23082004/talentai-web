import type { ReactNode } from 'react';

export function ApplicantTimelineEntry({ title, subtitle, period, description, current = false }: {
    title: string;
    subtitle?: string;
    period?: ReactNode;
    description?: string;
    current?: boolean;
}) {
    const lines = description?.split(/\r?\n/).map(line => line.trim().replace(/^[-•*]\s*/, '')).filter(Boolean) ?? [];
    return <li className={`job-applicant-timeline-entry ${current ? 'is-current' : ''}`}>
        <div className="job-applicant-timeline-content">
            <div className="job-applicant-timeline-heading"><h3>{title}</h3><span className="job-applicant-timeline-period">{period ?? 'Chưa cập nhật'}</span></div>
            {subtitle && <p className="job-applicant-timeline-subtitle">{subtitle}</p>}
            {lines.length > 0 && <ul className="job-applicant-timeline-description">{lines.map((line, index) => <li key={index}>{line}</li>)}</ul>}
        </div>
    </li>;
}
