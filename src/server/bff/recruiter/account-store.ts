import type { components } from '@/lib/api/generated/schema';

type User = components['schemas']['User'];
type ProfileOverrides = Partial<Pick<User, 'fullName' | 'phone' | 'address' | 'avatarUrl'>>;
type AccountRecord = { user: User; overrides?: ProfileOverrides };
const shared = globalThis as typeof globalThis & { talentaiAccounts?: Map<string, AccountRecord> };

export function getMockAccounts() {
    return shared.talentaiAccounts ??= new Map<string, AccountRecord>();
}

/** Only profile fields explicitly edited in the mock workspace override Java's profile. */
export function withMockAccountProfile(user: User): User {
    const record = getMockAccounts().get(user.id);
    if (user.role !== 'recruiter' || record?.user.id !== user.id || record.user.role !== user.role) return user;
    // Preserve uploads made before hot reload introduced explicit overrides.
    const value = record.overrides ?? (record.user.avatarUrl?.startsWith('/api/mock-media/') ? { avatarUrl: record.user.avatarUrl } : undefined);
    if (!value) return user;
    return {
        ...user,
        ...(value.fullName !== undefined ? { fullName: value.fullName } : {}),
        ...('phone' in value ? { phone: value.phone } : {}),
        ...('address' in value ? { address: value.address } : {}),
        ...('avatarUrl' in value ? { avatarUrl: value.avatarUrl } : {}),
    };
}
