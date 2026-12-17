import { useState } from "react";
import { BriefcaseBusiness, Building2, ChevronRight, Search } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { useReportSearch } from "../hooks/use-reports";
import type { ReportSubject, ReportTarget } from "../types";

const kinds = [
    { value: "jobs", label: "Tin tuyển dụng", icon: BriefcaseBusiness },
    { value: "companies", label: "Công ty", icon: Building2 },
] as const;

export function ReportSubjectPicker({ initialTarget, onSelect }: { initialTarget: ReportTarget; onSelect: (item: ReportSubject) => void }) {
    const [target, setTarget] = useState<ReportTarget>(initialTarget);
    const [text, setText] = useState("");
    const [keyword, setKeyword] = useState("");
    const [page, setPage] = useState(1);
    const search = useReportSearch(target, keyword, page);
    const label = target === "jobs" ? "Tìm tin tuyển dụng" : "Tìm công ty";
    const results = search.data;
    return <div className="space-y-3">
        <fieldset>
            <legend className="mb-2 text-sm font-medium">Đối tượng báo cáo</legend>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
                {kinds.map(({ value, label, icon: Icon }) => (
                    <button key={value} type="button" aria-pressed={target === value}
                        className="flex min-h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium text-muted-foreground aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm"
                        onClick={() => {
                            if (target === value) return;
                            setTarget(value);
                            setText("");
                            setKeyword("");
                            setPage(1);
                        }}>
                        <Icon size={16} aria-hidden="true" />{label}
                    </button>
                ))}
            </div>
        </fieldset>
        <form role="search" aria-label={label} className="flex gap-2" onSubmit={event => {
            event.preventDefault();
            if (!text.trim() || search.isFetching) return;
            if (search.isError && page === 1) void search.refetch();
            setPage(1);
            setKeyword(text.trim());
        }}>
            <Input aria-label={label} placeholder={target === "jobs" ? "Nhập tên việc làm" : "Nhập tên công ty"}
                maxLength={100} value={text} onChange={event => {
                    setText(event.target.value);
                    if (event.target.value.trim() !== keyword) setKeyword("");
                }} />
            <Button type="submit" disabled={!text.trim() || search.isFetching}><Search size={16} aria-hidden="true" />Tìm</Button>
        </form>
        {keyword && <div aria-live="polite">
            {search.isPending ? <p className="py-3 text-center text-sm">Đang tìm…</p>
                : search.isError ? <div className="text-sm">Không thể tải kết quả. <Button size="sm" variant="outline" onClick={() => void search.refetch()}>Thử lại</Button></div>
                : results && results.items.length ? <>
                    <ul className="ui-scrollbar-subtle max-h-56 divide-y divide-border overflow-y-auto rounded-xl border border-border">
                        {results.items.map(item => <li key={item.targetId}>
                            <button type="button" className="flex w-full items-center justify-between gap-2 p-3 text-left text-sm hover:bg-secondary/60 focus-visible:bg-secondary" onClick={() => onSelect(item)}>
                                <span className="min-w-0 break-words"><strong className="font-medium">{item.targetTitle}</strong>
                                    {item.detail && <span className="mt-1 block text-xs text-muted-foreground">{item.detail}</span>}
                                </span><ChevronRight size={16} className="shrink-0 text-primary" aria-hidden="true" />
                            </button>
                        </li>)}
                    </ul>
                    {results.totalPages > 1 && <div className="mt-2 flex items-center justify-between text-xs">
                        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</Button>
                        Trang {page}/{results.totalPages}
                        <Button variant="outline" size="sm" disabled={page >= results.totalPages} onClick={() => setPage(page + 1)}>Sau</Button>
                    </div>}
                </> : <p className="py-3 text-center text-sm text-muted-foreground">Không tìm thấy kết quả. Hãy thử từ khóa khác.</p>}
        </div>}
    </div>;
}
