"use client";

import { useMemo } from "react";
import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronDown, Search } from "lucide-react";
import type { MultiSelectProps } from "./multi-select";
import type { SelectOption } from "./select";

export function SearchableMultiSelect({
    options,
    value,
    onValueChange,
    label,
    placeholder,
    searchPlaceholder = "Tìm kiếm…",
    id,
    maxSelections,
    "aria-describedby": describedBy,
    "aria-invalid": invalid,
    ...props
}: Omit<MultiSelectProps, "className" | "searchable">) {
    const items = useMemo(
        () => Combobox.createItems(options, {
            getValue: option => option.value,
            getLabel: option => option.label,
        }),
        [options],
    );
    const { contains } = Combobox.useFilter({ sensitivity: "base" });

    return (
        <Combobox.Root
            {...props}
            multiple
            items={items}
            value={value}
            filter={(option, query) => contains(option.label, query.trim())}
            onValueChange={next => {
                if (!maxSelections || next.length <= maxSelections) onValueChange(next);
            }}
            onInputValueChange={(_, details) => {
                // Keep the query while selecting several matching skills.
                if (details.isItemPress) details.cancel();
            }}
        >
            <Combobox.Trigger
                id={id}
                aria-label={label}
                aria-describedby={describedBy}
                aria-invalid={invalid}
                className="ui-input flex w-full items-center justify-between gap-3 text-left"
            >
                <span className={value.length ? "truncate" : "truncate text-muted-foreground"}>
                    {value.length ? `${value.length} đã chọn` : placeholder}
                </span>
                <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            </Combobox.Trigger>
            <Combobox.Portal>
                <Combobox.Positioner sideOffset={6} align="start" className="z-50">
                    <Combobox.Popup
                        aria-label={label}
                        className="ui-popup flex max-h-[min(22rem,var(--available-height))] w-(--anchor-width) max-w-[calc(100vw-2rem)] flex-col overflow-hidden"
                    >
                        <div className="shrink-0 border-b border-border bg-card p-2">
                            <div className="relative">
                                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Combobox.Input
                                    type="search"
                                    autoComplete="off"
                                    aria-label={searchPlaceholder}
                                    placeholder={searchPlaceholder}
                                    className="ui-input min-h-11 w-full pl-10"
                                />
                            </div>
                        </div>
                        <div className="min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
                            <Combobox.Empty className="px-3 py-4 text-sm text-muted-foreground">
                                Không tìm thấy kết quả phù hợp.
                            </Combobox.Empty>
                            <Combobox.List>
                                {(option: SelectOption) => (
                                    <Combobox.Item
                                        key={option.value}
                                        value={option.value}
                                        disabled={option.disabled || (!!maxSelections && value.length >= maxSelections && !value.includes(option.value))}
                                        className="ui-option min-h-11 data-selected:bg-secondary data-selected:font-medium data-selected:text-primary"
                                    >
                                        {option.label}
                                        <Combobox.ItemIndicator className="absolute right-3 text-primary">
                                            <Check aria-hidden="true" className="size-4" />
                                        </Combobox.ItemIndicator>
                                    </Combobox.Item>
                                )}
                            </Combobox.List>
                        </div>
                    </Combobox.Popup>
                </Combobox.Positioner>
            </Combobox.Portal>
        </Combobox.Root>
    );
}
