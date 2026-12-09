import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteCv, getCv, getCvFile, listCvs, renameCv, replaceCvFile, setDefaultCv, uploadCv } from "../services/cvs";
import { cvKeys } from "../query-keys";
import type { UploadedCv } from "../types";

export function useCvs(userId: string) {
    return useQuery({ queryKey: cvKeys.list(userId), queryFn: ({ signal }) => listCvs(signal), retry: false });
}

export function useCvDetail(userId: string, id: string) {
    return useQuery({ queryKey: cvKeys.detail(userId, id), queryFn: ({ signal }) => getCv(id, signal), enabled: !!id, retry: false });
}

export function useCvFile(userId: string, id: string, enabled: boolean) {
    return useQuery({ queryKey: [...cvKeys.detail(userId, id), "file"], queryFn: ({ signal }) => getCvFile(id, signal), enabled, retry: false, gcTime: 0 });
}

export function useCvActions(userId: string) {
    const client = useQueryClient();
    const refresh = () => client.invalidateQueries({ queryKey: cvKeys.all(userId) });
    async function updated(cv: UploadedCv) {
        await client.cancelQueries({ queryKey: cvKeys.all(userId) });
        client.setQueryData<UploadedCv[]>(cvKeys.list(userId), previous => previous?.map(item => item.id === cv.id ? cv : item));
        client.setQueryData(cvKeys.detail(userId, cv.id), cv);
        // A replacement keeps the CV ID. Discard bytes cached under that ID before the next preview.
        client.removeQueries({ queryKey: [...cvKeys.detail(userId, cv.id), "file"], exact: true });
        await refresh();
    }
    return {
        upload: useMutation({ mutationFn: uploadCv, onSuccess: refresh, retry: false, gcTime: 0 }),
        rename: useMutation({ mutationFn: ({ id, title }: { id: string; title: string }) => renameCv(id, title), onSuccess: updated, onError: () => { void refresh(); }, retry: false }),
        replace: useMutation({ mutationFn: ({ id, file }: { id: string; file: File }) => replaceCvFile(id, file), onSuccess: updated, onError: () => { void refresh(); }, retry: false, gcTime: 0 }),
        setDefault: useMutation({ mutationFn: setDefaultCv, onSuccess: refresh, retry: false }),
        remove: useMutation({ mutationFn: deleteCv, onSuccess: async (_, id) => {
            client.removeQueries({ queryKey: cvKeys.detail(userId, id), exact: true });
            await refresh();
        }, retry: false }),
    };
}
