import { useMutation, useQueryClient } from "@tanstack/react-query";
import { submitApplication } from "../services/applications";
import { applicationKeys } from "../query-keys";
import { useSession } from "@/features/auth";
import { notificationKeys } from "@/features/notifications";

export function useSubmitApplication() {
    const client = useQueryClient();
    const { user } = useSession();
    return useMutation({ mutationFn: submitApplication, retry: false, onSuccess: () => {
        void client.invalidateQueries({ queryKey: applicationKeys.all });
        void client.invalidateQueries({ queryKey: applicationKeys.tracking });
        void client.invalidateQueries({ queryKey: notificationKeys.all(user?.id) });
    } });
}
