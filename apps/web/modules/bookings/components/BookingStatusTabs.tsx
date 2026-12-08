import type { KeyboardEvent } from "react";

import classNames from "@calcom/ui/classNames";

export type BookingStatusTab = {
  value: string;
  label: string;
  dataTestId: string;
  href: string;
};

type BookingStatusTabsProps = {
  tabs: BookingStatusTab[];
  value: string;
  onSelect: (tab: BookingStatusTab) => void;
  ariaLabel?: string;
};

/**
 * Underline tab bar that replaces the segmented ToggleGroup on the advisor bookings screen.
 * Each tab is still a route (/bookings/<status>), so selection only reports the tab and the
 * caller navigates; arrow keys move between tabs like a standard tablist.
 */
export function BookingStatusTabs({ tabs, value, onSelect, ariaLabel }: BookingStatusTabsProps) {
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = tabs[(index + step + tabs.length) % tabs.length];
    onSelect(next);
  };

  // The baseline is an inset shadow, not border-b + -mb-px on each tab: the negative margin
  // overflowed the scroll container by 1px and the browser drew a vertical scrollbar.
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--cal-border-subtle)] [scrollbar-width:none]">
      {tabs.map((tab, index) => {
        const selected = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            data-testid={tab.dataTestId}
            onClick={() => onSelect(tab)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={classNames(
              "whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium",
              "focus-visible:ring-brand-default rounded-t-sm focus-visible:outline-none focus-visible:ring-2",
              selected
                ? "text-emphasis border-brand-default"
                : "text-subtle hover:text-emphasis border-transparent"
            )}>
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
