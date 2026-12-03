'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api';
import { adminKeys } from '@/features/admin/query-keys';
import { lookupCompanyIndustries, lookupHouseholdBusiness } from '@/features/admin/services/companies';
import { businessTaxCodeSchema, householdBusinessCodeSchema, type ManagedCompany } from '@/features/admin/schemas/companies';
import { companyTaxMessages as t } from '@/features/admin/company-tax-messages';

function LookupState({ pending, error, retry }: { pending: boolean; error: unknown; retry: () => unknown }) {
  if (pending) return <div className="admin-skeleton" role="status" aria-label={t.loading}><span /><span /></div>;
  if (!error) return null;
  const message = error instanceof ApiError ? error.status === 404 ? t.notFound : error.status === 422 ? t.invalid
    : [401, 403].includes(error.status ?? 0) ? t.forbidden : t.failed : t.failed;
  return <div className="admin-state" role="alert"><p>{message}</p><Button variant="outline" onClick={() => void retry()}>{t.retry}</Button></div>;
}
export function CompanyBusinessLookups({ company }: { company: ManagedCompany }) {
  const [started, setStarted] = useState(false);
  const parsed = businessTaxCodeSchema.safeParse(company.taxCode ?? '');
  const query = useQuery({ queryKey: adminKeys.companyTaxIndustries(company.id, company.taxCode),
    queryFn: ({ signal }) => lookupCompanyIndustries(parsed.success ? parsed.data : '', signal),
    enabled: started && parsed.success, retry: false, gcTime: 0 });
  return <section className="admin-user-info admin-company-lookups" aria-label={t.title}>
    <h2>{t.title}</h2><p className="admin-content-muted" role="note"><ShieldAlert size={17} aria-hidden="true" /> {t.warning}</p>
    <section aria-labelledby="company-tax-industries-title">
      <h3 id="company-tax-industries-title">{t.industries}</h3><p className="admin-content-muted">{t.industryHint}</p>
      <p>{t.taxCode}: <strong>{company.taxCode || t.noTaxCode}</strong></p>
      {!parsed.success && <p className="admin-muted">{company.taxCode ? t.invalidTaxCode : t.noTaxCode}</p>}
      <Button variant="outline" disabled={!parsed.success || query.isFetching} onClick={() => { setStarted(true); if (started) void query.refetch(); }}>{query.isFetching ? t.loading : t.lookupIndustries}</Button>
      {started && <LookupState pending={query.isPending} error={query.error} retry={query.refetch} />}
      {query.data && !query.isError && (query.data.length ? <div className="admin-table-scroll"><table className="admin-users-table"><thead><tr><th scope="col">{t.code}</th><th scope="col">{t.name}</th><th scope="col">{t.kind}</th></tr></thead><tbody>{query.data.map((item, index) => <tr key={item.code + '-' + index}><td>{item.code}</td><td>{item.name}</td><td><span className="admin-badge">{item.isMain ? t.main : t.other}</span></td></tr>)}</tbody></table></div> : <p className="admin-state" role="status">{t.empty}</p>)}
    </section>
    <details className="admin-household-lookup"><summary>{t.household}</summary><HouseholdLookup /></details>
  </section>;
}
function HouseholdLookup() {
  const [draft, setDraft] = useState(''), [code, setCode] = useState(''), [invalid, setInvalid] = useState(false);
  const query = useQuery({ queryKey: adminKeys.householdBusiness(code), queryFn: ({ signal }) => lookupHouseholdBusiness(code, signal), enabled: !!code, retry: false, gcTime: 0 });
  const value = query.data;
  return <div><p className="admin-content-muted">{t.householdHint}</p>
    <form className="admin-content-form" noValidate onSubmit={event => {
      event.preventDefault(); if (query.isFetching) return;
      const parsed = householdBusinessCodeSchema.safeParse(draft); setInvalid(!parsed.success);
      if (parsed.success) { if (code === parsed.data) void query.refetch(); else setCode(parsed.data); }
    }}>
      <label htmlFor="admin-household-code">{t.householdCode}</label>
      <Input id="admin-household-code" inputMode="numeric" autoComplete="off" maxLength={24} value={draft}
        aria-invalid={invalid} aria-describedby={invalid ? 'admin-household-code-error' : undefined}
        onChange={event => { setDraft(event.target.value); setCode(''); setInvalid(false); }} />
      {invalid && <p className="admin-error" id="admin-household-code-error" role="alert">{t.householdInvalid}</p>}
      <Button type="submit" variant="outline" disabled={query.isFetching}>{query.isFetching ? t.loading : t.lookupHousehold}</Button>
    </form>
    {code && <LookupState pending={query.isPending} error={query.error} retry={query.refetch} />}
    {code && value && !query.isError && <div className="admin-household-result"><p>{t.resultFor}: <strong>{value.code}</strong></p><dl className="admin-user-fields">
      {[[t.householdName, value.name], [t.owner, value.ownerName], [t.address, value.address], [t.department, value.taxDepartment], [t.status, value.status]].map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text || t.absent}</dd></div>)}
    </dl></div>}
  </div>;
}
