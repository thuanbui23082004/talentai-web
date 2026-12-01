import { afterEach, expect, it, vi } from 'vitest';
import { apiClient } from '@/lib/api';
import { uploadAvatar } from '@/features/account/services/account';
import { mockRecruiterAccount } from '@/mocks/fixtures/recruiter-account';

vi.mock('@/lib/api', () => ({ apiClient: { PUT: vi.fn() }, ensureApiSession: vi.fn().mockResolvedValue('csrf') }));
afterEach(() => vi.clearAllMocks());
const file = () => new File(['image'], 'avatar.png', { type: 'image/png' });
it.each([undefined, '', 'javascript:alert(1)', '//other.test/a.png'])('rejects a 200 response without a usable avatar URL (%s)', async avatarUrl => {
    vi.mocked(apiClient.PUT).mockResolvedValue({ data: { ...mockRecruiterAccount, avatarUrl }, response: new Response() });
    await expect(uploadAvatar(file())).rejects.toMatchObject({ key: 'imageNotUpdated' });
});
it('returns the confirmed avatar from the multipart upload', async () => {
    const avatarUrl = '/api/mock-media/updated-image';
    vi.mocked(apiClient.PUT).mockResolvedValue({ data: { ...mockRecruiterAccount, avatarUrl }, response: new Response() });
    await expect(uploadAvatar(file())).resolves.toMatchObject({ avatarUrl });
    expect(apiClient.PUT).toHaveBeenCalledWith('/me/avatar', expect.objectContaining({ bodySerializer: expect.any(Function), headers: { 'X-CSRF-Token': 'csrf' } }));
});
