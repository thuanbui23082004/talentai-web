import { z } from "zod";
import { loginSchema } from "./auth";

export const forgotPasswordSchema = loginSchema.pick({ email: true });
export const verifyOtpSchema = z.object({
    token: z.string().trim().regex(/^\d{6}$/, "Vui lòng nhập mã OTP gồm 6 chữ số."),
});

export const resetPasswordSchema = z
    .object({
        token: verifyOtpSchema.shape.token,
        newPassword: z.string()
            .min(8, "Mật khẩu cần ít nhất 8 ký tự.")
            .max(100, "Mật khẩu không được quá 100 ký tự."),
        confirmPassword: z.string().min(1, "Vui lòng nhập lại mật khẩu."),
    })
    .refine((value) => value.newPassword === value.confirmPassword, {
        path: ["confirmPassword"],
        message: "Mật khẩu nhập lại chưa khớp.",
    });
