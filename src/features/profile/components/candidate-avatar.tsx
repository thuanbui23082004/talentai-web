"use client";

import { Avatar } from "@/components/ui/avatar";
import { usePersonalProfile } from "../hooks/use-personal-profile";

export function CandidateAvatar({
    userId,
    name,
    fallbackSrc,
    size = "sm",
}: {
    userId: string;
    name: string;
    fallbackSrc?: string;
    size?: "sm" | "md" | "lg";
}) {
    const profile = usePersonalProfile(userId);
    // Prefer the personal image; an empty or deleted image falls back to auth.
    const src = profile.data?.avatarUrl || fallbackSrc;
    return <Avatar name={name} src={src} size={size} />;
}
