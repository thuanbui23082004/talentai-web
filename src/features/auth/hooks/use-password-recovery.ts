"use client";

import { useMutation } from "@tanstack/react-query";
import { forgotPassword, resetPassword, verifyPasswordResetOtp } from "../services/auth";

export function useForgotPassword() {
    return useMutation({ mutationFn: forgotPassword, retry: false });
}

export function useResetPassword() {
    return useMutation({ mutationFn: resetPassword, retry: false });
}

export function useVerifyOtp() {
    return useMutation({ mutationFn: verifyPasswordResetOtp, retry: false });
}
