'use client';

import { useQuery } from '@tanstack/react-query';
import { SearchCheck, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api';
import { companyTaxMessages as t } from '@/features/admin/company-tax-messages';
import { lookupCompanyTax } from '@/features/admin/services/companies';
import { businessTaxCodeSchema, sameTaxCode, type ManagedCompany } from '@/features/admin/schemas/companies';
import { adminKeys } from '@/features/admin/query-keys';

export function useCompanyTaxLookup(companyId: string, taxCode?: string) {
  // A lookup can call a third-party provider. Refresh only on an explicit request.
  const query = useQuery({
    queryKey: adminKeys.companyTax(companyId, taxCode),
    queryFn: ({ signal }) => lookupCompanyTax(companyId, signal),
    enabled: false, retry: false, gcTime: 0,
  });
  const result = query.isSuccess && !query.isFetching ? query.data : undefined;
  const matches = sameTaxCode(taxCode, result?.taxCode);
  return { result, matches, ready: matches && result?.isActive === true && !!result.name.trim(),
    loading: query.isFetching, error: query.error, lookup: query.refetch };
}

function lookupError(error: unknown) {
  if (!(error instanceof ApiError)) return t.failed;
  if (error.status === 404) return t.notFound;
  if (error.status === 422) return t.mismatch;
  if ([401, 403].includes(error.status)) return t.forbidden;
  return t.unavailable;
}

export function CompanyTaxLookup({ company, tax }: { company: ManagedCompany; tax: ReturnType<typeof useCompanyTaxLookup> }) {
  const valid = businessTaxCodeSchema.safeParse(company.taxCode).success;
  const { result, matches, ready, loading, error } = tax;
  const registeredName = result?.name.trim().toLocaleLowerCase('vi');
  return <section className="admin-user-info admin-company-tax" aria-label={t.lookupTitle}>
    <div className="admin-section-heading">
      <h2>{t.lookupTitle}</h2>
      <Button variant="outline" disabled={!valid || loading} onClick={() => void tax.lookup()}>
        <SearchCheck size={17} />{loading ? t.loading : t.lookup}
      </Button>
    </div>
    <p className="admin-muted">{valid ? t.warning : company.taxCode ? t.invalidTaxCode : t.noTaxCode}</p>
    {loading && <div className="admin-skeleton" aria-busy="true"><span /><span /></div>}
    {!loading && !!error && <p role="alert" className="admin-error">{lookupError(error)}</p>}
    {result && <>
      <p role="status" className={ready ? 'admin-user-notice' : 'admin-error'}>
        {ready ? <SearchCheck size={17} /> : <ShieldAlert size={17} />}
        {!matches ? t.mismatch : ready ? t.active : result.isActive === false ? t.inactive : t.unavailable}
      </p>
      {registeredName !== company.name.trim().toLocaleLowerCase('vi') && <p className="admin-error">{t.nameDifference}</p>}
      <dl className="admin-user-fields">
        <div><dt>{t.registeredCode}</dt><dd>{result.taxCode}</dd></div>
        <div><dt>{t.registeredName}</dt><dd>{result.name}</dd></div>
        <div><dt>{t.registeredAddress}</dt><dd>{result.address || t.absent}</dd></div>
        <div><dt>{t.status}</dt><dd>{result.status || t.absent}</dd></div>
        <div><dt>{t.representative}</dt><dd>{result.representative || t.absent}</dd></div>
        <div><dt>{t.department}</dt><dd>{result.taxDepartment || t.absent}</dd></div>
      </dl>
    </>}
  </section>;
}
