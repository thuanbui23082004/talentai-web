import type { UserRole } from "./roles";

export const CV_TEMPLATES_PATH = "/candidate/cv/templates";

export function redirectAfterLogin(role: UserRole) {
    const next = new URLSearchParams(window.location.search).get("next");
    window.location.replace(loginDestination(role, next));
}

export function loginDestination(role: UserRole, next: unknown) {
    return role === "candidate" && next === CV_TEMPLATES_PATH
        ? CV_TEMPLATES_PATH
        : `/${role}/dashboard`;
}
