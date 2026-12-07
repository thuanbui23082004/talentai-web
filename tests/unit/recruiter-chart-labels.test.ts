import { expect, it } from 'vitest';
import { formatChartDate } from '@/features/recruiter-stats/chart-labels';

it('shows distinct calendar dates even when the daily series has only seven buckets', () => {
    const labels = Array.from({ length: 7 }, (_, index) => formatChartDate(`2026-12-0${index + 1}`, 'day'));
    expect(labels).toEqual(['01/12', '02/12', '03/12', '04/12', '05/12', '06/12', '07/12']);
});
it('keeps the year on monthly series and full dates on point titles', () => {
    expect(formatChartDate('2025-12-01', 'month')).toBe('12/2025');
    expect(formatChartDate('2026-12-01', 'month')).toBe('12/2026');
    expect(formatChartDate('2026-12-07', 'full')).toBe('07/12/2026');
});
