import { expect, it } from 'vitest';
import { jobModerationInputSchema } from '@/features/admin/schemas/jobs';

it('accepts approval without a note while requiring reasons for other actions', () => {
  expect(jobModerationInputSchema('approve').parse({ reason: '' })).toEqual({ reason: '' });
  for (const action of ['reject', 'hide', 'lock', 'unhide', 'delete'] as const)
    expect(jobModerationInputSchema(action).safeParse({ reason: '' }).success).toBe(false);
});

it.each(['Contact demo@example.test', 'Call +84912345678'])('rejects personal contact data in deletion reasons: %s', reason => {
  const result = jobModerationInputSchema('delete').safeParse({ reason });
  expect(result.success).toBe(false);
  if (!result.success) expect(result.error.issues).toContainEqual(expect.objectContaining({ path: ['reason'], message: 'privateReason' }));
});

it('enforces the same length limit and trimming for deletion and moderation', () => {
  expect(jobModerationInputSchema('delete').parse({ reason: '  Violating content  ' })).toEqual({ reason: 'Violating content' });
  for (const action of ['approve', 'reject', 'delete'] as const)
    expect(jobModerationInputSchema(action).safeParse({ reason: 'x'.repeat(501) }).success).toBe(false);
});
