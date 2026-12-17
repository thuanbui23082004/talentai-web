"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { MessagesSquare } from "lucide-react";
import { useSession } from "@/features/auth";
import { Button, Modal, ModalContent } from "@/components/ui";
import { findConversation, startConversation } from "../services/chat";
import { Composer } from "./composer";

export function ApplicantChat({ applicationId, candidateId, name, job, status }: {
    applicationId: string; candidateId: string; name: string; job: string; status: string;
}) {
    const { user } = useSession();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const closed = status === "withdrawn";
    const navigate = (id: string) => router.push(`/recruiter/messages?id=${encodeURIComponent(id)}&applicationId=${encodeURIComponent(applicationId)}`);
    const lookup = useMutation({
        mutationFn: () => findConversation(candidateId, user?.companyId),
        onSuccess: existing => {
            const linked = existing?.applicationId === applicationId ||
                existing?.contexts?.some(job => job.applicationId === applicationId);
            if (existing && (linked || closed || existing.blockedByCandidate)) navigate(existing.id);
            else setOpen(true);
        },
    });
    if (user?.role !== "recruiter") return null;
    return <>
        <Button variant="outline" className="mt-3 w-full" onClick={() => lookup.mutate()} loading={lookup.isPending}>
            <MessagesSquare />{closed ? "Xem tin nhắn" : "Nhắn tin"}
        </Button>
        {lookup.isError && <p role="alert" className="mt-2 text-xs text-destructive">Chưa tải được hội thoại. Vui lòng thử lại.</p>}
        <Modal open={open} onOpenChange={setOpen}>
            <ModalContent title={`Tin nhắn với ${name}`} description={job}>
                {lookup.data && <div className="mb-4 space-y-2 text-sm">
                    <p>Tin nhắn về vị trí này sẽ được thêm vào hội thoại chung với ứng viên.</p>
                    <Button variant="outline" size="sm" onClick={() => navigate(lookup.data!.id)}>Xem hội thoại chung</Button>
                </div>}
                {closed ? <p>Hồ sơ đã đóng và chưa có hội thoại.</p> :
                    <Composer user={user.id} hint={lookup.data ? undefined : "Bạn có thể gửi tối đa 3 tin trước khi ứng viên trả lời."}
                        send={async message => {
                            const { conversation } = await startConversation(applicationId, message);
                            setOpen(false);
                            navigate(conversation.id);
                        }} />}
            </ModalContent>
        </Modal>
    </>;
}
