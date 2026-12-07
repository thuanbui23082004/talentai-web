import { settingsError, settingsRequest } from "@/features/account";
import { apiClient, ensureApiSession } from "@/lib/api";
import {
    companyTaxCodeSchema,
    householdBusinessTaxCodeSchema,
} from "../schemas/tax-lookup";

export function lookupTaxCode(taxCode: string) {
    return settingsRequest(async () => {
        const code = companyTaxCodeSchema.parse(taxCode);
        await ensureApiSession();
        const result = await apiClient.GET("/tax-lookup/{taxCode}", {
            params: { path: { taxCode: code } },
        });
        if (result.error)
            throw settingsError(result.error, result.response.status);
        return result.data;
    });
}

export function lookupTaxCodeIndustry(taxCode: string) {
    return settingsRequest(async () => {
        const code = companyTaxCodeSchema.parse(taxCode);
        await ensureApiSession();
        const result = await apiClient.GET(
            "/tax-lookup/industry/{taxCode}",
            { params: { path: { taxCode: code } } },
        );
        if (result.error)
            throw settingsError(result.error, result.response.status);
        return result.data;
    });
}

export function lookupHouseholdBusiness(taxCode: string) {
    return settingsRequest(async () => {
        const code = householdBusinessTaxCodeSchema.parse(taxCode);
        await ensureApiSession();
        const result = await apiClient.GET(
            "/tax-lookup/household-business/{taxCode}",
            { params: { path: { taxCode: code } } },
        );
        if (result.error)
            throw settingsError(result.error, result.response.status);
        return result.data;
    });
}
