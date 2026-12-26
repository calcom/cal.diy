import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import english from "../../../../../packages/i18n/locales/en/common.json";
import { RoutingInfoSection } from "../WrongAssignmentDialog";

vi.mock("@calcom/lib/hooks/useLocale", () => ({
  useLocale: () => ({
    t: (key: string) => english[key as keyof typeof english],
  }),
}));

vi.mock("@calcom/trpc/react", () => ({ trpc: {} }));

vi.mock("@calcom/ui/components/icon", () => ({
  Icon: () => <svg aria-hidden="true" />,
}));

describe("Wrong assignment routing details", () => {
  it("names the guest email copy button and copies the guest address via keyboard", async () => {
    const user = userEvent.setup();
    const copyToClipboard = vi.fn();
    const guestEmail = "guest@example.test";

    render(
      <RoutingInfoSection
        routingReason={null}
        routingReasonEnum={null}
        noRoutingReasonText="No routing reason"
        routingReasonLabel="Routing reason"
        guestEmail={guestEmail}
        whoBookedItLabel="Who booked it"
        hostEmail="host@example.test"
        hostName={null}
        whoReceivedItLabel="Who received it"
        copyToClipboard={copyToClipboard}
        isCopied={false}
      />
    );

    const copyButton = screen.getByRole("button", { name: "Copy guest email" });
    await user.tab();
    expect(document.activeElement).toBe(copyButton);
    await user.keyboard("{Enter}");
    expect(copyToClipboard).toHaveBeenCalledExactlyOnceWith(guestEmail);
  });
});
