import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EventTypeListItem } from "./EventTypeListItem";

const copyMock = vi.fn();
const toastMock = vi.fn();

vi.mock("@calcom/lib/hooks/useLocale", () => ({
  useLocale: () => ({
    t: (key: string, opts?: { count?: number }) => (opts?.count ? `${opts.count} min` : key),
  }),
}));
vi.mock("@calcom/lib/hooks/useCopy", () => ({ useCopy: () => ({ copyToClipboard: copyMock }) }));
vi.mock("@calcom/lib/hooks/useTheme", () => ({
  useGetTheme: () => ({ resolvedTheme: "light", forcedTheme: undefined }),
}));
vi.mock("@calcom/ui/components/toast", () => ({ showToast: (...args: unknown[]) => toastMock(...args) }));
vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));
// The real description pulls in the app store; the listing only needs to hand it the label formatter.
vi.mock("./EventTypeDescription", () => ({
  default: ({ durationLabel }: { durationLabel?: (minutes: number) => string }) => (
    <span>{durationLabel?.(30)}</span>
  ),
}));

const group = { profile: { slug: "advisor" } } as unknown as Parameters<typeof EventTypeListItem>[0]["group"];
const baseType = {
  id: 7,
  title: "Intro call",
  slug: "intro",
  hidden: false,
  schedulingType: null,
  eventTypeColor: null,
  length: 30,
  safeDescription: "",
} as unknown as Parameters<typeof EventTypeListItem>[0]["type"];

const link = "https://cal.example.com/advisor/intro";

describe("EventTypeListItem", () => {
  beforeEach(() => {
    copyMock.mockReset();
    toastMock.mockReset();
  });

  it("formats the duration as a 30 min pill", () => {
    render(<EventTypeListItem type={baseType} group={group} readOnly={false} calLink={link} />);
    expect(screen.getByText("30 min")).toBeTruthy();
  });

  it("shows a Hidden badge for a hidden type", () => {
    render(
      <EventTypeListItem type={{ ...baseType, hidden: true }} group={group} readOnly={false} calLink={link} />
    );
    expect(screen.getByTestId("hidden-badge").textContent).toBe("hidden");
  });

  it("shows no Hidden badge for a visible type", () => {
    render(<EventTypeListItem type={baseType} group={group} readOnly={false} calLink={link} />);
    expect(screen.queryByTestId("hidden-badge")).toBeNull();
  });

  it("copies the same event link and toasts like the old icon button", () => {
    render(<EventTypeListItem type={baseType} group={group} readOnly={false} calLink={link} />);
    fireEvent.click(screen.getByRole("button", { name: "copy_link" }));
    expect(copyMock).toHaveBeenCalledWith(link);
    expect(toastMock).toHaveBeenCalledWith("link_copied", "success");
  });

  it("offers no copy action without a link (managed types)", () => {
    render(<EventTypeListItem type={baseType} group={group} readOnly={false} />);
    expect(screen.queryByRole("button", { name: "copy_link" })).toBeNull();
  });
});
