"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ZodError } from "zod";
import {
    Bold,
    BriefcaseBusiness,
    Building2,
    Check,
    Circle,
    CircleCheck,
    FileCheck2,
    FileText,
    ImagePlus,
    Italic,
    Link2,
    List,
    MapPin,
    Pencil,
    RotateCcw,
    Undo2,
    Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    SettingsError,
    SettingsField,
    SettingsFrame,
    SettingsLoadError,
    SettingsLoading,
    useSettingsFeedback,
} from "@/features/account";
import {
    useCompany,
    useCompanyActions,
    useCompanyCatalogs,
    useCompanyBusy,
} from "../hooks/use-company";
import {
    companyProfileSchema,
    companyProfileDefaults as defaults,
    companyProfileToInput,
    type Company,
    type CompanyProfileInput,
} from "../schemas/company";
import "./recruiter-company.css";

function CompanyProfileCard({
    company,
    disabled,
}: {
    company: Company | null;
    disabled: boolean;
}) {
    const t = useTranslations("Settings");
    const actions = useCompanyActions();
    const feedback = useSettingsFeedback();
    const logoInput = useRef<HTMLInputElement>(null);
    const coverInput = useRef<HTMLInputElement>(null);
    const [retryUpload, setRetryUpload] = useState<{
        kind: "logo" | "cover";
        file: File;
    } | null>(null);
    const checks = [
        {
            label: t("basicInfo"),
            complete: Boolean(
                company?.name && company.city && company.industries?.length,
            ),
        },
        {
            label: t("companyIntroduction"),
            complete: Boolean(company?.description?.trim()),
        },
        { label: t("logo"), complete: Boolean(company?.logoUrl) },
        { label: t("coverImage"), complete: Boolean(company?.coverImageUrl) },
    ];
    const percent = checks.filter((item) => item.complete).length * 25;
    async function upload(kind: "logo" | "cover", file: File) {
        setRetryUpload(null);
        try {
            if (kind === "logo") await actions.logo.mutateAsync(file);
            else await actions.cover.mutateAsync(file);
            feedback.success("imageUpdated");
        } catch (failure) {
            const retryable = !(failure instanceof ZodError) &&
                (!(failure instanceof SettingsError) || !failure.status || failure.status >= 500);
            if (retryable) setRetryUpload({ kind, file });
            feedback.error(failure, kind === "cover" && failure instanceof ZodError ? "companyCover" : retryable ? "companyImageUpload" : undefined);
        }
    }
    const safeImage = (url?: string) =>
        url && (/^https?:\/\//i.test(url) || /^\/(?!\/)/.test(url))
            ? url
            : undefined;
    const coverUrl = safeImage(company?.coverImageUrl);
    const logoUrl = safeImage(company?.logoUrl);
    return (
        <aside className="company-profile-card">
            <div className="company-profile-cover">
                {coverUrl ? (
                    <Image
                        src={coverUrl}
                        alt={t("coverImage")}
                        width={560}
                        height={230}
                        unoptimized
                    />
                ) : (
                    <div
                        className="company-cover-placeholder"
                        aria-hidden="true"
                    >
                        <Building2 />
                    </div>
                )}
                <input
                    ref={coverInput}
                    className="settings-file-input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    aria-label={t("changeCover")}
                    disabled={disabled || !company}
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void upload("cover", file);
                    }}
                />
                <Button
                    variant="outline"
                    size="sm"
                    loading={actions.cover.isPending}
                    disabled={disabled || !company}
                    onClick={() => coverInput.current?.click()}
                >
                    <ImagePlus size={14} aria-hidden="true" />
                    {t("changeCover")}
                </Button>
            </div>
            <section
                className="settings-image-section company-profile-brand"
                aria-label={t("logo")}
            >
                <div className="settings-image-preview company-profile-logo">
                    {logoUrl ? (
                        <Image
                            src={logoUrl}
                            alt={t("logo")}
                            width={84}
                            height={84}
                            unoptimized
                        />
                    ) : (
                        <Building2 size={37} aria-hidden="true" />
                    )}
                    <Button
                        variant="outline"
                        size="icon-sm"
                        loading={actions.logo.isPending}
                        aria-label={t("changeImage")}
                        disabled={disabled || !company}
                        onClick={() => logoInput.current?.click()}
                    >
                        <Pencil size={14} aria-hidden="true" />
                    </Button>
                </div>
                <input
                    ref={logoInput}
                    className="settings-file-input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    aria-label={t("changeImage")}
                    disabled={disabled || !company}
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void upload("logo", file);
                    }}
                />
                <h2>
                    {company?.name || t("companyName")}
                    {company?.verificationStatus === "verified" && (
                        <CircleCheck
                            aria-label={t("companyStatuses.verified")}
                        />
                    )}
                </h2>
                <div className="company-profile-facts">
                    {company?.industries?.length ? (
                        <span>
                            <BriefcaseBusiness aria-hidden="true" />
                            {company.industries
                                .map((item) => item.name)
                                .join(", ")}
                        </span>
                    ) : null}
                    {company?.city && (
                        <span>
                            <MapPin aria-hidden="true" />
                            {company.city}
                        </span>
                    )}
                </div>
            </section>
            {retryUpload && (
                <Button
                    className="company-upload-retry"
                    variant="outline"
                    size="sm"
                    disabled={disabled}
                    onClick={() =>
                        void upload(retryUpload.kind, retryUpload.file)
                    }
                >
                    <RotateCcw size={14} aria-hidden="true" />
                    {t("retryImage")}
                </Button>
            )}
            {!company && (
                <p className="company-profile-note">
                    Lưu thông tin công ty để thêm logo và ảnh bìa.
                </p>
            )}
            <section
                className="company-profile-completion"
                aria-label={t("companyProfile")}
            >
                <h3>{t("companyProfile")}</h3>
                <p>Hoàn thiện {percent}%</p>
                <div
                    className="company-profile-progress"
                    role="progressbar"
                    aria-label="Mức hoàn thiện hồ sơ"
                    aria-valuenow={percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                >
                    <span style={{ width: `${percent}%` }} />
                </div>
                <ul>
                    {checks.map((item) => (
                        <li key={item.label}>
                            {item.complete ? (
                                <CircleCheck
                                    className="is-complete"
                                    aria-hidden="true"
                                />
                            ) : (
                                <Circle aria-hidden="true" />
                            )}
                            <span>
                                {item.label}
                                <span className="sr-only">
                                    {item.complete ? ": Đã có" : ": Chưa có"}
                                </span>
                            </span>
                        </li>
                    ))}
                </ul>
            </section>
        </aside>
    );
}

function CompanyDocuments({
    company,
    disabled,
}: {
    company: Company;
    disabled: boolean;
}) {
    const t = useTranslations("Settings");
    const actions = useCompanyActions();
    const input = useRef<HTMLInputElement>(null);
    const feedback = useSettingsFeedback();
    const [files, setFiles] = useState<File[]>([]);
    const [failed, setFailed] = useState(false);
    async function send(values: File[]) {
        setFailed(false);
        try {
            await actions.documents.mutateAsync(values);
            setFiles([]);
            feedback.success("documentsSent");
        } catch (failure) {
            setFailed(true);
            feedback.error(failure);
        }
    }
    return (
        <section className="settings-documents company-documents">
            <div className="settings-documents-title">
                <h2>
                    <FileCheck2 size={17} aria-hidden="true" />
                    {t("businessLicense")}
                </h2>
            </div>
            {company.verificationDocuments?.length ? (
                <ul className="settings-document-list">
                    {company.verificationDocuments.map((file, index) => (
                        <li key={file.id ?? index}>
                            <FileText size={16} aria-hidden="true" />
                            <span>
                                {file.fileName}
                                <small>
                                    {file.status === "verified"
                                        ? "Đã duyệt"
                                        : file.status === "rejected"
                                          ? "Cần bổ sung"
                                          : "Chờ kiểm tra"}
                                    {file.rejectionReason
                                        ? ` · ${file.rejectionReason}`
                                        : ""}
                                </small>
                            </span>
                            {file.status === "verified" && (
                                <CircleCheck
                                    className="company-document-verified"
                                    size={14}
                                    aria-hidden="true"
                                />
                            )}
                        </li>
                    ))}
                </ul>
            ) : null}
            {company.rejectionReason && (
                <p className="settings-error">{company.rejectionReason}</p>
            )}
            <input
                className="settings-file-input"
                type="file"
                ref={input}
                accept="application/pdf,image/png,image/jpeg"
                disabled={disabled}
                aria-label={t("uploadDocuments")}
                onChange={(event) => {
                    const values = Array.from(event.target.files ?? []);
                    event.target.value = "";
                    if (values.length) {
                        setFiles(values);
                        void send(values);
                    }
                }}
            />
            <Button
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={() => input.current?.click()}
            >
                <Upload size={14} aria-hidden="true" />
                {t(actions.documents.isPending ? "sending" : "uploadDocuments")}
            </Button>
            {failed && files.length > 0 && (
                <Button
                    size="sm"
                    variant="outline"
                    disabled={disabled}
                    onClick={() => void send(files)}
                >
                    {t("retry")}
                </Button>
            )}
        </section>
    );
}

function CompanyForm({
    company,
    disabled,
}: {
    company: Company | null;
    disabled: boolean;
}) {
    const t = useTranslations("Settings");
    const actions = useCompanyActions();
    const catalogs = useCompanyCatalogs();
    const feedback = useSettingsFeedback();
    const form = useForm<CompanyProfileInput>({
        resolver: zodResolver(companyProfileSchema),
        defaultValues: defaults(company),
    });
    const area = useRef<HTMLTextAreaElement | null>(null);
    const history = useRef<string[]>([]);
    useEffect(() => {
        if (!form.formState.isDirty) form.reset(defaults(company));
    }, [company, form]);
    const locations = [
        { value: "", label: t("chooseCity") },
        ...(catalogs.data?.locations ?? []).map((item) => ({
            value: item.name,
            label: item.name,
        })),
    ];
    if (company?.city && !locations.some((item) => item.value === company.city))
        locations.push({ value: company.city, label: company.city });
    const industries = [
        { value: "", label: t("chooseIndustry") },
        ...(catalogs.data?.industries ?? []).map((item) => ({
            value: item.id,
            label: item.name,
        })),
    ];
    for (const industry of company?.industries ?? [])
        if (!industries.some((item) => item.value === industry.id))
            industries.push({ value: industry.id, label: industry.name });
    const busy = disabled || actions.save.isPending;
    const binding = form.register("description");
    function format(before: string, after = "") {
        const text = form.getValues("description");
        const start = area.current?.selectionStart ?? text.length;
        const end = area.current?.selectionEnd ?? text.length;
        history.current.push(text);
        form.setValue(
            "description",
            text.slice(0, start) +
                before +
                text.slice(start, end) +
                after +
                text.slice(end),
            { shouldDirty: true, shouldValidate: true },
        );
        area.current?.focus();
    }
    return (
        <form
            className="settings-company-main company-editor-card"
            noValidate
            onSubmit={(event) =>
                void form.handleSubmit(async (values) => {
                    try {
                        const result = await actions.save.mutateAsync({
                            creating: !company,
                            input: companyProfileToInput(company, values),
                        });
                        form.reset(defaults(result));
                        history.current = [];
                        feedback.success("saved");
                    } catch (failure) {
                        feedback.error(failure);
                        if (failure instanceof SettingsError) {
                            const names = Object.keys(
                                defaults(company),
                            ) as (keyof CompanyProfileInput)[];
                            let focus: keyof CompanyProfileInput | undefined;
                            for (const issue of failure.fieldErrors) {
                                const field = names.find(
                                    (name) =>
                                        name ===
                                        (issue.field === "industryIds"
                                            ? "industryId"
                                            : issue.field),
                                );
                                if (field) {
                                    form.setError(field, {
                                        type: "server",
                                        message:
                                            field === "taxCode" &&
                                            issue.code === "CONFLICT"
                                                ? "taxCodeConflict"
                                                : "invalid",
                                    });
                                    focus ??= field;
                                }
                            }
                            if (focus) form.setFocus(focus);
                        }
                    }
                })(event)
            }
        >
            <section className="company-basics">
                <h2>
                    <Building2 size={19} aria-hidden="true" />
                    {t("basicInfo")}
                </h2>
                <div className="company-basics-grid">
                    <SettingsField
                        id="company-name"
                        label={t("companyName")}
                        required
                        error={form.formState.errors.name?.message}
                    >
                        <Input
                            id="company-name"
                            {...form.register("name")}
                            disabled={busy}
                            aria-invalid={!!form.formState.errors.name}
                        />
                    </SettingsField>
                    <SettingsField
                        id="company-taxCode"
                        label={t("taxCode")}
                        required
                        error={form.formState.errors.taxCode?.message}
                    >
                        <Input
                            id="company-taxCode"
                            {...form.register("taxCode")}
                            disabled={busy}
                            aria-invalid={!!form.formState.errors.taxCode}
                        />
                    </SettingsField>
                    <SettingsField
                        id="company-size"
                        label={t("size")}
                        error={form.formState.errors.companySize?.message}
                    >
                        <Input
                            id="company-size"
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={2147483647}
                            step={1}
                            placeholder={t("companySizePlaceholder")}
                            {...form.register("companySize")}
                            disabled={busy}
                            aria-invalid={!!form.formState.errors.companySize}
                        />
                        {!company?.companySize && company?.size && (
                            <p className="company-field-hint">
                                {t("savedSize", { size: company.size })}
                            </p>
                        )}
                    </SettingsField>
                    <Controller
                        control={form.control}
                        name="industryId"
                        render={({ field }) => (
                            <SettingsField
                                id="company-industry"
                                label={t("industry")}
                                required
                                error={
                                    form.formState.errors.industryId?.message
                                }
                            >
                                <Select
                                    items={industries}
                                    value={field.value}
                                    onValueChange={(value) =>
                                        field.onChange(value ?? "")
                                    }
                                    disabled={
                                        busy ||
                                        catalogs.isPending ||
                                        catalogs.isError
                                    }
                                >
                                    <SelectTrigger
                                        id="company-industry"
                                        ref={field.ref}
                                        onBlur={field.onBlur}
                                        aria-invalid={
                                            !!form.formState.errors.industryId
                                        }
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {industries.map((item) => (
                                            <SelectItem
                                                key={item.value}
                                                value={item.value}
                                            >
                                                {item.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </SettingsField>
                        )}
                    />
                    <Controller
                        control={form.control}
                        name="city"
                        render={({ field }) => (
                            <SettingsField
                                id="company-city"
                                label={t("city")}
                                required
                                error={form.formState.errors.city?.message}
                            >
                                <Select
                                    items={locations}
                                    value={field.value}
                                    onValueChange={(value) =>
                                        field.onChange(value ?? "")
                                    }
                                    disabled={
                                        busy ||
                                        catalogs.isPending ||
                                        catalogs.isError
                                    }
                                >
                                    <SelectTrigger
                                        id="company-city"
                                        ref={field.ref}
                                        onBlur={field.onBlur}
                                        aria-invalid={
                                            !!form.formState.errors.city
                                        }
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {locations.map((item) => (
                                            <SelectItem
                                                key={item.value}
                                                value={item.value}
                                            >
                                                {item.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </SettingsField>
                        )}
                    />
                    <SettingsField
                        id="company-address"
                        label="Địa chỉ chi tiết"
                        error={form.formState.errors.address?.message}
                    >
                        <Input
                            id="company-address"
                            {...form.register("address")}
                            disabled={busy}
                            autoComplete="street-address"
                        />
                    </SettingsField>
                    <SettingsField
                        id="company-phone"
                        label={t("companyPhone")}
                        error={form.formState.errors.contactPhone?.message}
                    >
                        <Input
                            id="company-phone"
                            {...form.register("contactPhone")}
                            disabled={busy}
                            autoComplete="tel"
                            aria-invalid={!!form.formState.errors.contactPhone}
                        />
                    </SettingsField>
                </div>
            </section>
            {catalogs.isError && (
                <div className="settings-catalog-error" role="alert">
                    <p>{t("errors.request")}</p>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void catalogs.refetch()}
                    >
                        {t("retry")}
                    </Button>
                </div>
            )}
            <section className="company-introduction">
                <h2>
                    <FileText size={18} aria-hidden="true" />
                    {t("companyIntroduction")}
                </h2>
                <SettingsField
                    id="company-description"
                    label={t("description")}
                    error={form.formState.errors.description?.message}
                >
                    <div className="settings-editor">
                        <div className="settings-editor-toolbar">
                            {(
                                [
                                    {
                                        label: "bold",
                                        Icon: Bold,
                                        before: "**",
                                        after: "**",
                                    },
                                    {
                                        label: "italic",
                                        Icon: Italic,
                                        before: "*",
                                        after: "*",
                                    },
                                    {
                                        label: "bullet",
                                        Icon: List,
                                        before: "\n- ",
                                        after: "",
                                    },
                                ] as const
                            ).map((item) => (
                                <Button
                                    key={item.label}
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    disabled={busy}
                                    aria-label={t(item.label)}
                                    onClick={() =>
                                        format(item.before, item.after)
                                    }
                                >
                                    <item.Icon size={14} aria-hidden="true" />
                                </Button>
                            ))}
                            <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                disabled={busy}
                                aria-label={t("undo")}
                                onClick={() => {
                                    const previous = history.current.pop();
                                    if (previous !== undefined)
                                        form.setValue("description", previous, {
                                            shouldDirty: true,
                                            shouldValidate: true,
                                        });
                                }}
                            >
                                <Undo2 size={14} aria-hidden="true" />
                            </Button>
                        </div>
                        <Textarea
                            id="company-description"
                            {...binding}
                            ref={(element) => {
                                binding.ref(element);
                                area.current = element;
                            }}
                            maxLength={5000}
                            rows={5}
                            disabled={busy}
                            placeholder={t("descriptionPlaceholder")}
                            aria-invalid={!!form.formState.errors.description}
                        />
                    </div>
                </SettingsField>
            </section>
            <div className="company-additional">
                <SettingsField
                    id="company-website"
                    label={t("website")}
                    icon={<Link2 size={16} aria-hidden="true" />}
                    error={form.formState.errors.website?.message}
                >
                    <Input
                        id="company-website"
                        {...form.register("website")}
                        type="url"
                        disabled={busy}
                        placeholder="https://"
                    />
                </SettingsField>
                {company && (
                    <CompanyDocuments company={company} disabled={busy} />
                )}
            </div>
            <div className="settings-form-buttons">
                <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                        form.reset(defaults(company));
                        actions.save.reset();
                        history.current = [];
                    }}
                >
                    <RotateCcw size={15} aria-hidden="true" />
                    {t("cancel")}
                </Button>
                <Button
                    type="submit"
                    disabled={busy || catalogs.isPending || catalogs.isError}
                >
                    <Check size={16} aria-hidden="true" />
                    {t(
                        actions.save.isPending
                            ? "saving"
                            : company
                              ? "update"
                              : "createCompany",
                    )}
                </Button>
            </div>
        </form>
    );
}

export function RecruiterCompany() {
    const t = useTranslations("Settings");
    const query = useCompany();
    const busy = useCompanyBusy();
    return (
        <SettingsFrame tab="company">
            {query.isPending ? (
                <SettingsLoading />
            ) : query.isError ? (
                <SettingsLoadError retry={() => void query.refetch()} />
            ) : (
                <div className="company-settings-content">
                    {!query.data && (
                        <p className="settings-empty">{t("noCompany")}</p>
                    )}
                    <div className="company-settings-grid">
                        <CompanyProfileCard
                            company={query.data ?? null}
                            disabled={busy}
                        />
                        <CompanyForm
                            company={query.data ?? null}
                            disabled={busy}
                        />
                    </div>
                </div>
            )}
        </SettingsFrame>
    );
}
