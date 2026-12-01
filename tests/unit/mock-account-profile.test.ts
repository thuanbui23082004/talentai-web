import { afterEach, expect, it } from 'vitest';
import { mockRecruiterAccount } from '@/mocks/fixtures/recruiter-account';
import { getMockAccounts, withMockAccountProfile } from '@/server/bff/recruiter/account-store';

afterEach(() => getMockAccounts().clear());
it('keeps the upstream profile when no local edits exist', () => {
    getMockAccounts().set(mockRecruiterAccount.id, { user: { ...mockRecruiterAccount, fullName: 'Old name' } });
    expect(withMockAccountProfile(mockRecruiterAccount)).toEqual(mockRecruiterAccount);
});
it('merges explicit profile edits without replacing identity, status or roles', () => {
    getMockAccounts().set(mockRecruiterAccount.id, { user: { ...mockRecruiterAccount, status: 'active' }, overrides: { fullName: 'Updated name', avatarUrl: '/api/mock-media/saved-image' } });
    const result = withMockAccountProfile({ ...mockRecruiterAccount, status: 'locked', email: 'fresh@example.test' });
    expect(result).toMatchObject({ status: 'locked', role: 'recruiter', email: 'fresh@example.test', fullName: 'Updated name', avatarUrl: '/api/mock-media/saved-image' });
});
it('does not apply recruiter edits after a role change or to another user', () => {
    getMockAccounts().set(mockRecruiterAccount.id, { user: mockRecruiterAccount, overrides: { avatarUrl: '/api/mock-media/saved-image' } });
    const changed = { ...mockRecruiterAccount, role: 'candidate' as const };
    expect(withMockAccountProfile(changed)).toEqual(changed);
    const other = { ...mockRecruiterAccount, id: 'e110bc29-386a-49e8-8f0d-c6c427505099' };
    expect(withMockAccountProfile(other)).toEqual(other);
});
it('retains explicit avatar deletion over the original upstream URL', () => {
    getMockAccounts().set(mockRecruiterAccount.id, { user: mockRecruiterAccount, overrides: { avatarUrl: undefined } });
    expect(withMockAccountProfile({ ...mockRecruiterAccount, avatarUrl: 'https://example.test/old.png' }).avatarUrl).toBeUndefined();
});
it('preserves a previously uploaded mock avatar across a development hot reload', () => {
    getMockAccounts().set(mockRecruiterAccount.id, { user: { ...mockRecruiterAccount, avatarUrl: '/api/mock-media/existing-upload' } });
    expect(withMockAccountProfile(mockRecruiterAccount).avatarUrl).toBe('/api/mock-media/existing-upload');
});
