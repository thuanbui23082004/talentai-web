import { expect, it } from 'vitest';
import { formatProfilePeriod } from '@/lib/utils';

it('formats ISO timestamps as a readable month and year range', () => {
    expect(formatProfilePeriod('2023-11-01T00:00:00Z', '2024-08-14T00:00:00Z')).toBe('11/2023 – 08/2024');
});
it('supports dates, months and year-only profile values', () => {
    expect(formatProfilePeriod('2023-11-01', '2024-08')).toBe('11/2023 – 08/2024');
    expect(formatProfilePeriod('2020', '2024')).toBe('2020 – 2024');
});
it('uses the current label for ongoing work or education', () => {
    expect(formatProfilePeriod('2024-12-28T00:00:00Z', '2025-01-01', true)).toBe('12/2024 – Hiện tại');
});
it('handles absent and invalid profile dates without exposing raw strings', () => {
    expect(formatProfilePeriod()).toBe('Chưa cập nhật – Chưa cập nhật');
    expect(formatProfilePeriod('invalid', '2024-13')).toBe('Chưa cập nhật – Chưa cập nhật');
});
