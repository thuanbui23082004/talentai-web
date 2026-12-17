import { MessageCircleMore } from "lucide-react";
import { Button, Skeleton } from "@/components/ui";

export function ChatLoading() {
    return <div role="status" className="space-y-5 p-5">
        <span className="sr-only">Đang tải tin nhắn…</span>
        {[1, 2, 3].map(i => <div className="flex items-center gap-3" key={i}>
            <Skeleton className="size-11 rounded-full" />
            <div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-4/5" /></div>
        </div>)}
    </div>;
}

export function ChatEmpty({ title, hint }: { title: string; hint: string }) {
    return <div className="m-auto max-w-sm px-6 py-8 text-center">
        <div className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-secondary text-primary"><MessageCircleMore size={30} /></div>
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{hint}</p>
    </div>;
}

export function ChatError({ label, retry }: { label: string; retry: () => void }) {
    return <div role="alert" className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 text-center text-sm text-destructive">
        {label}<Button variant="outline" size="sm" onClick={retry}>Thử lại</Button>
    </div>;
}
