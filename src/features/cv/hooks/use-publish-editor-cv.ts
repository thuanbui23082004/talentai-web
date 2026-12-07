import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cvKeys } from "../query-keys";
import { publishEditorCv } from "../services/publish-editor-cv";

export function usePublishEditorCv(userId: string) {
    const cache = useQueryClient();
    return useMutation({
        mutationFn: publishEditorCv,
        retry: false,
        gcTime: 0,
        onSuccess: () => cache.invalidateQueries({ queryKey: cvKeys.all(userId) }),
    });
}
