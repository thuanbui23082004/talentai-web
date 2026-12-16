import type { ManagedCompany } from './schemas/companies';
export { canModerateCompany } from '@/lib/api/admin-company-schemas';

export function filterCompanies(companies: ManagedCompany[], search: string, status: string) {
  const q = search.trim().toLocaleLowerCase('vi');
  return companies.filter(company => (!status || company.verificationStatus === status) && (!q || company.name.toLocaleLowerCase('vi').includes(q) || company.taxCode?.includes(q)));
}
