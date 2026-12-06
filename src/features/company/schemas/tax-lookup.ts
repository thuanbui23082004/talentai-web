import { z } from "zod";

export const companyTaxCodeSchema = z
    .string()
    .trim()
    .regex(/^\d{10}(?:-?\d{3})?$/, "taxCodeInvalid");

export const householdBusinessTaxCodeSchema = z
    .string()
    .trim()
    .regex(/^\d{12}$/, "householdTaxCodeInvalid");
