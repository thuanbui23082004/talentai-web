"use client";
import { PageTitle, PageDescription } from "@/components/shared/page-heading";
import { ActionFeedback } from '@/components/shared/action-feedback';

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { ArrowLeft, ArrowRight, Building2, Camera, Check, CheckCircle2, ClipboardCheck, FileText, Globe, LogOut, MapPin, PencilLine, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { Alert, Button, FormField, Input } from "@/components/ui";
import { Textarea } from "@/components/ui/textarea";
import { SettingsError } from "@/features/account";
import { LogoutButton } from "@/features/auth";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { BrandLogo } from "@/components/shared/brand-logo";
import { useAccount } from "@/features/account";
import { provinceCity } from "@/lib/locations/vietnam";
import { cn } from "@/lib/utils";
import { useCompany, useCompanyActions, useCompanyCatalogs } from "../hooks/use-company";
import { companyToInput, verificationFilesSchema, type Company } from "../schemas/company";
import { companyOnboardingSchema } from "../schemas/onboarding";
import { CompanyImages, CompanyImagePreview, type CompanyImagesValue } from "./company-images";
import "./company-onboarding.css";

const steps = [
    { title: "Thông tin doanh nghiệp", detail: "Tên và lĩnh vực hoạt động", Icon: Building2 },
    { title: "Địa chỉ và liên hệ", detail: "Nơi làm việc và điện thoại", Icon: MapPin },
    { title: "Thông tin bổ sung", detail: "Website, quy mô, năm thành lập", Icon: Globe },
    { title: "Hình ảnh công ty", detail: "Ảnh đại diện và ảnh bìa", Icon: Camera },
    { title: "Kiểm tra và hoàn tất", detail: "Xác nhận hồ sơ công ty", Icon: ClipboardCheck },
];
const stepFields = [["name", "taxCode", "industryId", "description"], ["city", "address", "contactPhone"], ["website", "companySize", "foundedYear"]] as const;

function StepFooter({ back, busy, children }: { back?: () => void; busy?: boolean; children: React.ReactNode }) {
    return <div className="co-actions">{back ? <Button variant="ghost" disabled={busy} onClick={back}><ArrowLeft />Quay lại</Button> : <span className="co-secure"><ShieldCheck size={16} />Thông tin được bảo vệ</span>}<div className="co-action-buttons">{children}</div></div>;
}

function StartHiring({ company, onEdit }: { company: Company; onEdit: () => void }) {
    return <div><section className="co-card co-finish"><span className="co-large-icon"><CheckCircle2 /></span><h2>Hồ sơ công ty đã được tạo!</h2><p><strong>{company.name}</strong> đã có không gian tuyển dụng riêng trên TalentAI.</p>
        <div className="mt-6"><CompanyImagePreview name={company.name} city={company.city} website={company.website} industry={company.industries?.[0]?.name} logo={company.logoUrl} cover={company.coverImageUrl} /></div>
        <div className="co-summary"><span><CheckCircle2 />Thông tin doanh nghiệp đã lưu</span><span><FileText />{company.verificationDocuments?.length ? 'Hồ sơ pháp lý đã gửi để quản trị viên xác minh' : 'Chưa có giấy tờ pháp lý; hãy bổ sung trong hồ sơ công ty'}</span></div>
        <div className="co-hiring-options"><div className="co-hiring-card"><span className="co-icon"><PencilLine /></span><h3>{company.verificationStatus === 'verified' ? 'Tạo tin tuyển dụng đầu tiên' : 'Theo dõi xác minh doanh nghiệp'}</h3><p>{company.verificationStatus === 'verified' ? 'Giới thiệu vị trí, yêu cầu và quyền lợi để tiếp cận ứng viên phù hợp.' : 'Giấy tờ đang chờ quản trị viên đối chiếu với mã số thuế. Bạn có thể xem trạng thái trong hồ sơ công ty.'}</p><Link href={company.verificationStatus === 'verified' ? '/recruiter/jobs/new' : '/recruiter/company'} className={cn(buttonVariants(), "w-full")}>{company.verificationStatus === 'verified' ? 'Tạo tin tuyển dụng' : 'Xem trạng thái hồ sơ'}<ArrowRight /></Link></div><div className="co-hiring-card"><span className="co-icon"><Sparkles /></span><h3>Hoàn thiện dấu ấn công ty</h3><p>Thêm logo, giới thiệu và website để ứng viên hiểu thêm về doanh nghiệp.</p><Link href="/recruiter/company" className={cn(buttonVariants({ variant: "secondary" }), "w-full")}>Chỉnh sửa hồ sơ công ty<ArrowRight /></Link></div></div>
    </section><StepFooter back={onEdit}><Link href="/recruiter/dashboard" className={buttonVariants({ variant: "outline" })}>Vào trang quản lý<ArrowRight /></Link></StepFooter></div>;
}

function CompanyInfo({ company, phone }: { company: Company | null; phone?: string }) {
    const actions = useCompanyActions();
    const catalogs = useCompanyCatalogs();
    const [step, setStep] = useState(0);
    const [finished, setFinished] = useState(!!company);
    const [images, setImages] = useState<CompanyImagesValue>({ logo: null, cover: null });
    const [readingImage, setReadingImage] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [uploadError, setUploadError] = useState("");
    const [documents, setDocuments] = useState<File[]>([]);
    const [documentError, setDocumentError] = useState("");
    const [progressMessage, setProgressMessage] = useState("");
    const title = useRef<HTMLSpanElement>(null);
    const form = useForm<z.input<typeof companyOnboardingSchema>, unknown, z.output<typeof companyOnboardingSchema>>({
        resolver: zodResolver(companyOnboardingSchema), mode: "onTouched",
        defaultValues: { name: company?.name ?? "", description: company?.description ?? "", taxCode: company?.taxCode ?? "", city: company?.city ?? "", contactPhone: company?.contactPhone ?? phone ?? "", address: company?.address ?? "", industryId: company?.industries?.[0]?.id ?? "", website: company?.website ?? "", companySize: company?.companySize?.toString() ?? "", foundedYear: company?.foundedYear?.toString() ?? "" },
    });
    const busy = submitting || readingImage;
    const errors = form.formState.errors;
    const values = form.getValues();
    const CurrentIcon = steps[step].Icon;
    const industryName = catalogs.data?.industries.find(item => item.id === values.industryId)?.name ?? company?.industries?.find(item => item.id === values.industryId)?.name;
    useEffect(() => { title.current?.focus(); }, [step, finished]);

    async function next() {
        if (step === 3 || step < 3 && await form.trigger([...stepFields[step]], { shouldFocus: true })) setStep(step + 1);
    }
    function skip() {
        if (step === 2) stepFields[2].forEach(field => form.resetField(field));
        if (step === 3) setImages({ logo: null, cover: null });
        setStep(step + 1);
    }
    async function uploadImages() {
        setSubmitting(true);
        setUploadError("");
        let kind = "ảnh đại diện";
        try {
            if (images.logo) { setProgressMessage("Đang tải ảnh đại diện…"); await actions.logo.mutateAsync(images.logo.file); setImages(previous => ({ ...previous, logo: null })); }
            kind = "ảnh bìa";
            if (images.cover) { setProgressMessage("Đang tải ảnh bìa…"); await actions.cover.mutateAsync(images.cover.file); setImages(previous => ({ ...previous, cover: null })); }
            kind = "hồ sơ pháp lý";
            if (documents.length) { setProgressMessage("Đang gửi hồ sơ pháp lý…"); await actions.documents.mutateAsync(documents); setDocuments([]); }
            setFinished(true);
        } catch {
            setUploadError(`Thông tin công ty đã lưu nhưng chưa gửi được ${kind}. Hãy thử lại để hoàn tất hồ sơ xác minh.`);
            setStep(4);
        } finally { setSubmitting(false); }
    }
    const save = form.handleSubmit(async ({ industryId, website, companySize, foundedYear, ...fields }) => {
        if (!company?.verificationDocuments?.length && !documents.length) { setDocumentError("Vui lòng chọn ít nhất một giấy tờ pháp lý để xác minh doanh nghiệp."); return; }
        setSubmitting(true);
        setProgressMessage("Đang lưu thông tin công ty…");
        try {
            await actions.save.mutateAsync({ creating: !company, input: { ...(company ? companyToInput(company) : {}), ...fields, website: website || undefined, companySize: companySize ? Number(companySize) : undefined, foundedYear: foundedYear ? Number(foundedYear) : undefined, industryIds: [industryId, ...(company?.industries?.slice(1).map(item => item.id) ?? [])] } });
            await uploadImages();
        } catch (error) {
            if (error instanceof SettingsError) {
                const fields = stepFields.flat();
                for (const issue of error.fieldErrors) {
                    const field = fields.find(name => name === issue.field);
                    if (field) form.setError(field, { type: "server", message: issue.message });
                }
                const target = stepFields.findIndex(group => error.fieldErrors.some(issue => group.some(field => field === issue.field)));
                if (target >= 0) setStep(target);
            }
        } finally { setSubmitting(false); }
    }, invalid => {
        const target = stepFields.findIndex(group => group.some(field => invalid[field]));
        setStep(target >= 0 ? target : 0);
    });

    return <>
        <nav className="co-progress" aria-label="Tiến trình tạo hồ sơ công ty"><div className="co-progress-label"><strong>{finished ? "Đã hoàn tất" : `Bước ${step + 1} / ${steps.length}`}</strong><span>{finished ? "Hồ sơ công ty" : steps[step].title}</span></div><ol>{steps.map(({ title: label, detail, Icon }, index) => <li key={label} data-state={finished || index < step ? "visited" : index === step ? "active" : "upcoming"}><button type="button" aria-label={label} disabled={busy || !!uploadError || index > step || finished} aria-current={!finished && index === step ? "step" : undefined} onClick={() => setStep(index)}><span className="co-step-icon">{finished || index < step ? <Check /> : <Icon />}</span><span><strong>{label}</strong><small>{detail}</small></span></button></li>)}</ol></nav>
        <span ref={title} tabIndex={-1} className="sr-only">{finished ? "Hoàn tất hồ sơ công ty" : steps[step].title}</span>
        {finished && company ? <StartHiring company={company} onEdit={() => { setStep(0); setFinished(false); actions.save.reset(); }} /> : <form noValidate onSubmit={event => { if (busy) { event.preventDefault(); return; } if (step < 4) { event.preventDefault(); if (!uploadError) void next(); } else void save(event); }}>
            <section className="co-card">
                <div className="co-card-heading"><span className="co-icon"><CurrentIcon /></span><div><h2>{["Giới thiệu doanh nghiệp của bạn", "Công ty của bạn ở đâu?", "Thêm thông tin cơ bản", "Tạo dấu ấn cho doanh nghiệp", "Kiểm tra thông tin công ty"][step]}</h2><p>{["Bắt đầu với tên công ty và lĩnh vực hoạt động.", "Thêm địa chỉ trụ sở và số điện thoại liên hệ.", "Giúp ứng viên hiểu thêm về công ty. Bạn có thể bổ sung sau.", "Thêm ảnh đại diện và ảnh bìa để hồ sơ nổi bật hơn. Bạn có thể bỏ qua bước này.", "Kiểm tra lần cuối trước khi tạo hồ sơ. Bạn có thể quay lại để chỉnh sửa."][step]}</p></div><span className="co-required-note">{step === 2 || step === 3 ? "Không bắt buộc" : "* Thông tin bắt buộc"}</span></div>
                <div className="co-fields">
                    {step === 0 && <>
                        <FormField className="co-full" label="Tên công ty" required description="Sử dụng tên đầy đủ trên giấy chứng nhận đăng ký doanh nghiệp." error={errors.name?.message}>{field => <Input {...field} {...form.register("name")} disabled={busy} autoComplete="organization" placeholder="Ví dụ: Công ty Cổ phần Công nghệ…" />}</FormField>
                        <FormField label="Mã số thuế công ty" required description="Không công khai trên hồ sơ doanh nghiệp." error={errors.taxCode?.message}>{field => <Input {...field} {...form.register("taxCode")} disabled={busy} placeholder="Nhập mã số thuế" inputMode="numeric" />}</FormField>
                        <Controller name="industryId" control={form.control} render={({ field }) => <FormField label="Lĩnh vực hoạt động chính" required error={errors.industryId?.message}>{control => <Select options={(catalogs.data?.industries ?? []).map(item => ({ value: item.id, label: item.name }))} value={field.value} onValueChange={value => field.onChange(value ?? "")} onOpenChange={open => { if (!open) field.onBlur(); }} aria-label="Lĩnh vực hoạt động chính" aria-describedby={control["aria-describedby"]} aria-invalid={control["aria-invalid"]} disabled={busy || catalogs.isPending || catalogs.isError} placeholder={catalogs.isPending ? "Đang tải lĩnh vực…" : "Chọn lĩnh vực hoạt động"} />}</FormField>} />
                        <FormField className="co-full" label="Giới thiệu ngắn về công ty" required error={errors.description?.message}>{field => <Textarea {...field} {...form.register("description")} disabled={busy} rows={2} maxLength={5000} placeholder="Công ty hoạt động trong lĩnh vực nào, cung cấp sản phẩm hoặc dịch vụ gì?" />}</FormField>
                    </>}
                    {step === 1 && <>
                        <Controller name="city" control={form.control} render={({ field }) => <FormField label="Tỉnh / Thành phố" required error={errors.city?.message}>{control => <Select options={(catalogs.data?.locations ?? []).map(item => ({ value: provinceCity(item.name), label: provinceCity(item.name) }))} value={field.value} onValueChange={value => field.onChange(value ?? "")} onOpenChange={open => { if (!open) field.onBlur(); }} aria-label="Tỉnh / Thành phố" aria-describedby={control["aria-describedby"]} aria-invalid={control["aria-invalid"]} disabled={busy} placeholder="Chọn tỉnh/thành phố" />}</FormField>} />
                        <FormField className="co-full co-address" label="Địa chỉ trụ sở" required error={errors.address?.message}>{field => <Input {...field} {...form.register("address")} disabled={busy} autoComplete="street-address" placeholder="Số nhà, tên đường, phường/xã" />}</FormField>
                        <FormField label="Số điện thoại liên hệ" required error={errors.contactPhone?.message}>{field => <Input {...field} {...form.register("contactPhone")} disabled={busy} type="tel" autoComplete="tel" placeholder="Ví dụ: 0912345678" />}</FormField>
                    </>}
                    {step === 2 && <>
                        <FormField className="co-full" label="Website công ty" error={errors.website?.message}>{field => <Input {...field} {...form.register("website")} disabled={busy} type="url" placeholder="https://congtycuaban.vn" autoComplete="url" />}</FormField>
                        <FormField label="Số nhân viên" description="Nhập số lượng nhân viên hiện tại." error={errors.companySize?.message}>{field => <Input {...field} {...form.register("companySize")} disabled={busy} inputMode="numeric" placeholder="Ví dụ: 50" />}</FormField>
                        <FormField label="Năm thành lập" error={errors.foundedYear?.message}>{field => <Input {...field} {...form.register("foundedYear")} disabled={busy} inputMode="numeric" maxLength={4} placeholder="Ví dụ: 2015" />}</FormField>
                    </>}
                </div>
                {step === 3 && <CompanyImages value={images} onChange={setImages} onReadingChange={setReadingImage} disabled={busy} name={values.name} city={values.city} industry={industryName} website={values.website} logoUrl={company?.logoUrl} coverUrl={company?.coverImageUrl} />}
                {step === 4 && <div className="co-review">{[
                    { title: "Thông tin doanh nghiệp", target: 0, items: [["Tên công ty", values.name], ["Mã số thuế", values.taxCode], ["Giới thiệu", values.description], ["Lĩnh vực", catalogs.data?.industries.find(item => item.id === values.industryId)?.name ?? company?.industries?.find(item => item.id === values.industryId)?.name ?? "Lĩnh vực đã chọn"]] },
                    { title: "Địa chỉ và liên hệ", target: 1, items: [["Tỉnh / Thành phố", values.city], ["Địa chỉ trụ sở", values.address], ["Số điện thoại", values.contactPhone]] },
                    { title: "Thông tin bổ sung", target: 2, items: [["Website", values.website || "Chưa bổ sung"], ["Số nhân viên", values.companySize || "Chưa bổ sung"], ["Năm thành lập", values.foundedYear || "Chưa bổ sung"]] },
                ].map(group => <section key={group.title}><div className="co-review-heading"><h3>{group.title}</h3><Button variant="ghost" disabled={busy} onClick={() => setStep(group.target)}><PencilLine />Chỉnh sửa</Button></div><dl>{group.items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>)}<section><div className="co-review-heading"><h3>Hình ảnh công ty</h3><Button variant="ghost" disabled={busy} onClick={() => setStep(3)}><PencilLine />Chỉnh sửa</Button></div><CompanyImagePreview name={values.name} city={values.city} industry={industryName} website={values.website} logo={images.logo?.preview ?? company?.logoUrl} cover={images.cover?.preview ?? company?.coverImageUrl} /></section><section className="co-document-section"><div className="co-review-heading"><h3>Hồ sơ xác minh doanh nghiệp</h3><ShieldCheck size={20} /></div><p>Tải giấy chứng nhận đăng ký doanh nghiệp hoặc giấy phép hoạt động. Quản trị viên sẽ đối chiếu giấy tờ với mã số thuế trước khi xác minh.</p><label className="co-document-picker"><Upload size={19} /><span>Chọn một tài liệu PDF, PNG hoặc JPG (tối đa 10 MB)</span><input type="file" accept="application/pdf,image/png,image/jpeg" disabled={busy} onChange={event => { const files = Array.from(event.target.files ?? []); const result = verificationFilesSchema.safeParse(files); if (result.success) { setDocuments(files); setDocumentError(""); } else setDocumentError("Tài liệu phải là PDF, PNG hoặc JPG, tối đa 10 MB."); }} /></label>{documents.length > 0 && <ul className="co-document-list">{documents.map(file => <li key={`${file.name}-${file.size}`}><FileText size={16} />{file.name}</li>)}</ul>}{!documents.length && company?.verificationDocuments?.length ? <p>Đã có {company.verificationDocuments.length} tài liệu trong hồ sơ.</p> : null}{documentError && <p role="alert" className="co-image-error">{documentError}</p>}</section></div>}
                {step === 0 && catalogs.isError && <Alert variant="error" title="Không tải được danh mục"><Button variant="outline" onClick={() => void catalogs.refetch()}>Thử lại</Button></Alert>}
                {step === 0 && catalogs.isSuccess && !catalogs.data.industries.length && <Alert title="Chưa có lĩnh vực hoạt động">Danh mục hiện chưa có dữ liệu. <Button variant="outline" onClick={() => void catalogs.refetch()}>Tải lại</Button></Alert>}
                {actions.save.isError && <ActionFeedback variant="error" title="Chưa thể lưu thay đổi" description={actions.save.error instanceof SettingsError && actions.save.error.key === "session" ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." : actions.save.error instanceof SettingsError && actions.save.error.key === "invalid" ? "Vui lòng kiểm tra các trường được đánh dấu rồi gửi lại." : "Không lưu được hồ sơ. Vui lòng thử lại; thông tin đã nhập vẫn được giữ."} />}
                {uploadError && <ActionFeedback variant="error" title="Chưa hoàn tất hồ sơ" description={uploadError} />}
                {submitting && <p role="status" aria-live="polite" className="mt-4 text-sm text-primary">{progressMessage}</p>}
            <StepFooter back={step > 0 && !uploadError ? () => setStep(step - 1) : undefined} busy={busy}>{uploadError ? <Button loading={busy} onClick={() => void uploadImages()}>Thử gửi hồ sơ lại</Button> : <>{(step === 2 || step === 3) && <Button variant="ghost" disabled={busy} onClick={skip}>Bỏ qua bước này</Button>}<Button type="submit" loading={busy} disabled={busy || step === 0 && (catalogs.isPending || catalogs.isError || !catalogs.data?.industries.length)}>{step === 4 ? company ? "Lưu hồ sơ công ty" : "Tạo hồ sơ công ty" : "Tiếp tục"}<ArrowRight /></Button></>}</StepFooter>
            </section>
        </form>}
        <p className="co-bottom-note">{finished ? "Bạn có thể chỉnh sửa thông tin trong mục Hồ sơ công ty." : "Thông tin được giữ khi chuyển bước. Hồ sơ chỉ được lưu sau khi bạn xác nhận hoàn tất."}</p>
    </>;
}

export function CompanyOnboarding() {
    const query = useCompany();
    const account = useAccount();
    return <div className="company-onboarding">
        <header className="co-header">
            <Link href="/" aria-label="TalentAI · Trang chủ"><BrandLogo /><span className="co-header-label">Tài khoản nhà tuyển dụng</span></Link>
            <div className="co-header-actions">
                <Link href="/recruiter/help" className="co-help">Cần hỗ trợ?</Link>
                <div className="co-header-logout">
                    <LogoutButton variant="outline" className="whitespace-nowrap"><LogOut aria-hidden="true" />Đăng xuất</LogoutButton>
                </div>
            </div>
        </header>
        <main className="co-main"><div className="co-welcome"><PageTitle>Hoàn thiện hồ sơ doanh nghiệp</PageTitle><PageDescription>Thêm thông tin công ty để sẵn sàng kết nối nhân tài.</PageDescription></div>
            {query.isPending || account.isPending ? <section className="co-card co-loading" aria-busy="true" role="status"><span />Đang tải hồ sơ công ty…<span /><span /></section> : query.isError || account.isError ? <section className="co-card"><Alert variant="error" title="Không tải được hồ sơ">Vui lòng thử lại để tiếp tục. Nếu phiên đăng nhập hết hạn, hãy đăng nhập lại.</Alert><Button className="mt-5" onClick={() => { void query.refetch(); void account.refetch(); }}>Thử lại</Button><Link href="/login?role=recruiter" className={buttonVariants({ variant: "ghost" })}>Đăng nhập lại</Link></section> : <CompanyInfo company={query.data ?? null} phone={account.data?.phone} />}
        </main>
        <footer className="co-footer">TalentAI · Kết nối đúng người, cùng nhau phát triển.</footer>
    </div>;
}
