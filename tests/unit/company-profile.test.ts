import { describe, expect, it } from 'vitest';
import { companyInputSchema, companyProfileDefaults, companyProfileSchema, companyProfileToInput, companySchema } from '@/features/company/schemas/company';
import { recruiterCompany } from '@/mocks/fixtures/recruiter-company';

const company = companySchema.parse({ ...recruiterCompany, companySize: 650, logoUrl: '/api/mock-media/logo', coverImageUrl: '/api/mock-media/cover', website: 'https://example.test', contactEmail: 'contact@example.test', foundedYear: 2022 });

describe('company profile editing', () => {
    it('loads the actual headcount and submits one industry without media URLs or a size range', () => {
        const values = companyProfileDefaults(company);
        expect(values.companySize).toBe('650');
        expect(values.industryId).toBe(company.industries?.[0].id);
        const input = companyProfileToInput(company, { ...values, companySize: ' 780 ', website: ' https://new.example.test ' });
        expect(companyInputSchema.safeParse(input).success).toBe(true);
        expect(input).toMatchObject({ companySize: 780, industryIds: [values.industryId], website: 'https://new.example.test', contactEmail: 'contact@example.test', foundedYear: 2022 });
        for (const field of ['logoUrl', 'coverImageUrl', 'size', 'industryId']) expect(input).not.toHaveProperty(field);
    });
    it('clears optional website and headcount rather than restoring their saved values', () => {
        const input = companyProfileToInput(company, { ...companyProfileDefaults(company), website: '', companySize: '' });
        expect(input.website).toBeUndefined();
        expect(input.companySize).toBeUndefined();
    });
    it('rejects headcounts the backend cannot store', () => {
        for (const companySize of ['0', '-1', '2.5', 'staff', '2147483648']) {
            const result = companyProfileSchema.safeParse({ ...companyProfileDefaults(company), companySize });
            expect(result.success).toBe(false);
            if (!result.success) expect(result.error.issues[0].path).toEqual(['companySize']);
        }
    });
    it('requires tax code and introduction before sending a save', () => {
        const result = companyProfileSchema.safeParse({ ...companyProfileDefaults(company), taxCode: ' ', description: ' ' });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.error.issues.map(issue => issue.message)).toEqual(expect.arrayContaining(['taxCodeRequired', 'descriptionRequired']));
    });
});
