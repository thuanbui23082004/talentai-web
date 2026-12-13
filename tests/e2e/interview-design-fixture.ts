import type { Page } from '@playwright/test';
import { mockRecruiterInterviews } from '../../src/mocks/fixtures/recruiter-interviews';

// Presentation-only data, intercepted in the browser. No candidate invitation is sent.
export const interviewDesignExamples = mockRecruiterInterviews.slice(0, 3).map((item, index) => ({
    ...item,
    candidate: { id: item.candidate!.id, fullName: ['Nguyễn Minh Anh', 'Trần Quốc Huy', 'Lê Thu Hà'][index] },
    jobTitle: ['Thiết kế sản phẩm', 'Kỹ sư phần mềm', 'Chuyên viên kinh doanh'][index],
    round: ['Trao đổi chuyên môn', 'Phỏng vấn kỹ thuật', 'Trao đổi định hướng'][index],
    startTime: ['2026-12-13T02:00:00Z', '2026-12-14T04:00:00Z', '2026-12-15T08:00:00Z'][index],
    endTime: ['2026-12-13T03:00:00Z', '2026-12-14T05:30:00Z', '2026-12-15T08:30:00Z'][index],
    invitationStatus: (['accepted', 'pending', 'draft'] as const)[index],
    status: 'scheduled' as const, mode: index === 1 ? 'offline' as const : 'online' as const,
    location: index === 1 ? 'Phòng họp 3, văn phòng TalentAI' : undefined,
    meetingUrl: index === 1 ? undefined : 'https://meet.google.com/talentai-interview',
}));

export async function showInterviewDesignExamples(page: Page) {
    await page.route('**/api/bff/recruiter/interviews?*', async route => {
        const params = new URL(route.request().url()).searchParams;
        const items = interviewDesignExamples.filter(item => (!params.get('from') || item.startTime.slice(0, 10) >= params.get('from')!) && (!params.get('to') || item.startTime.slice(0, 10) <= params.get('to')!) && (!params.get('jobId') || item.jobId === params.get('jobId')));
        await route.fulfill({ json: { items, meta: { page: 1, pageSize: 100, totalItems: items.length, totalPages: 1 } } });
    });
    await page.route('**/api/bff/recruiter/interviews/*', async route => {
        const item = interviewDesignExamples.find(item => new URL(route.request().url()).pathname.endsWith('/' + item.id));
        if (item && route.request().method() === 'GET') await route.fulfill({ json: item }); else await route.fallback();
    });
}
