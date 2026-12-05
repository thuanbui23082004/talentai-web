import { z } from "zod";
import { findProvinceByCity, provinces } from "@/lib/locations/vietnam";

const number = z.coerce.number().finite().nonnegative().optional();
const list = <T extends z.ZodType>(schema: T) =>
    z.preprocess(
        (value) => (typeof value === "string" ? value.split(",") : value),
        z.array(schema).optional(),
    );

export const jobSearchSchema = z
    .object({
        q: z.string().max(200).optional(),
        city: z.string().max(500).optional(),
        hotOnly: z.enum(["true", "false"])
            .transform((value) => value === "true")
            .optional(),
        companyId: z.uuid().optional(),
        categoryId: z.coerce.number().int().positive().optional(),
        experienceLevel: z
            .enum(["INTERN", "FRESHER", "JUNIOR", "MIDDLE", "SENIOR", "EXPERT"])
            .optional(),
        jobType: z
            .enum([
                "FULL_TIME",
                "PART_TIME",
                "CONTRACT",
                "INTERNSHIP",
                "FREELANCE",
            ])
            .optional(),
        workMode: z.enum(["ONSITE", "HYBRID", "REMOTE"]).optional(),
        salaryCurrency: z
            .string()
            .regex(/^[A-Z]{3}$/)
            .optional(),
        isSalaryNegotiable: z
            .enum(["true", "false"])
            .transform((value) => value === "true")
            .optional(),
        provinceCode: z
            .string()
            .regex(/^[1-9]\d?$/)
            .optional(),
        wardCode: z
            .string()
            .regex(/^\d{5}$/)
            .optional(),
        provinceCodes: list(z.string().regex(/^[1-9]\d?$/)),
        wardCodes: list(z.string().regex(/^\d{5}$/)),
        salaryMin: number,
        salaryMax: number,
        minExperience: number,
        maxExperience: number,
        level: list(
            z.enum([
                "intern",
                "fresher",
                "junior",
                "middle",
                "senior",
                "lead",
                "manager",
                "director",
            ]),
        ),
        workType: list(
            z.enum([
                "full_time",
                "part_time",
                "internship",
                "contract",
                "freelance",
                "remote",
                "hybrid",
            ]),
        ),
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
        sort: z
            .enum([
                "relevance",
                "newest",
                "salary_desc",
                "salary_asc",
                "deadline",
                "match_score",
            ])
            .default("newest"),
    })
    .refine(
        (value) =>
            value.salaryMin === undefined ||
            value.salaryMax === undefined ||
            value.salaryMin <= value.salaryMax,
        { message: "Khoảng lương không hợp lệ." },
    )
    .refine(
        (value) =>
            value.minExperience === undefined ||
            value.maxExperience === undefined ||
            value.minExperience <= value.maxExperience,
        { message: "Khoảng kinh nghiệm không hợp lệ." },
    )
    .superRefine((value, context) => {
        const selectedProvinces = new Set(value.provinceCodes ?? []);
        if (value.provinceCodes?.some((code) => !provinces.some((province) => province.code === code)))
            context.addIssue({ code: "custom", path: ["provinceCodes"], message: "Tỉnh/thành không tồn tại." });
        if (value.wardCodes?.some((code) => !provinces.some((province) => selectedProvinces.has(province.code) && province.wards.some((ward) => ward.code === code))))
            context.addIssue({ code: "custom", path: ["wardCodes"], message: "Phường/xã phải thuộc tỉnh/thành đã chọn." });
        if ((value.provinceCodes?.length || value.wardCodes?.length) && (value.provinceCode || value.wardCode || value.city))
            context.addIssue({ code: "custom", path: ["provinceCodes"], message: "Không trộn bộ lọc địa điểm đơn và nhiều lựa chọn." });
        const province = provinces.find(
            (item) => item.code === value.provinceCode,
        );
        if (value.provinceCode && !province)
            context.addIssue({
                code: "custom",
                path: ["provinceCode"],
                message: "Tỉnh/thành không tồn tại.",
            });
        if (
            value.wardCode &&
            !province?.wards.some((ward) => ward.code === value.wardCode)
        )
            context.addIssue({
                code: "custom",
                path: ["wardCode"],
                message: "Phường/xã phải thuộc tỉnh/thành đã chọn.",
            });
        if (
            value.city &&
            province &&
            findProvinceByCity(value.city)?.code !== province.code
        )
            context.addIssue({
                code: "custom",
                path: ["city"],
                message: "Tên tỉnh/thành không khớp mã địa điểm.",
            });
    });

export function parseJobSearchParams(params: URLSearchParams) {
    const input: Record<string, unknown> = Object.fromEntries(params);
    for (const key of ["level", "workType", "provinceCodes", "wardCodes"])
        if (params.has(key))
            input[key] = params
                .getAll(key)
                .flatMap((value) => value.split(","));
    return jobSearchSchema.safeParse(input);
}
