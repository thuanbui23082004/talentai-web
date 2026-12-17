import type { components } from '@/lib/api/generated/schema';
import { handleCompanyService } from './company-service';

type CompanyLabel = Pick<components['schemas']['CompanyPublic'], 'name' | 'logoUrl'>;
// Only cache public card labels. Company and job detail pages still verify visibility.
const labels = new Map<string, { value: CompanyLabel; expiresAt: number }>();

/** Share labels across search, saved jobs and applications, scoped to the gateway. */
export async function loadPublicCompanies(companyIds: string[], baseUrl: string, mode: 'list' | 'detail' = 'list') {
    const companies = new Map<string, CompanyLabel>();
    const uniqueIds = [...new Set(companyIds)];
    for (let index = 0; index < uniqueIds.length; index += 4) {
        await Promise.all(uniqueIds.slice(index, index + 4).map(async id => {
            const key = `${baseUrl.replace(/\/$/, '')}/companies/${id}`;
            const cached = labels.get(key);
            if (mode === 'list' && cached && cached.expiresAt > Date.now()) {
                companies.set(id, cached.value);
                return;
            }
            labels.delete(key);
            const response = await handleCompanyService(
                new Request(`http://talentai.internal/api/bff/companies/${id}`),
                baseUrl,
            );
            if (!response.ok) return;
            const { name, logoUrl } = await response.json() as CompanyLabel;
            const value = { name, logoUrl };
            if (labels.size >= 500) labels.delete(labels.keys().next().value!);
            labels.set(key, { value, expiresAt: Date.now() + 60_000 });
            companies.set(id, value);
        }));
    }
    return companies;
}
