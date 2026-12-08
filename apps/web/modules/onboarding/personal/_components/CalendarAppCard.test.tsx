import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render as rtlRender, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CalendarAppCard } from "./CalendarAppCard";

const render = (ui: ReactElement) =>
  rtlRender(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

const invalidate = vi.fn();
const fetchMock = vi.fn();

vi.mock("@calcom/lib/hooks/useLocale", () => ({ useLocale: () => ({ t: (key: string) => key }) }));
vi.mock("@calcom/ui/components/toast", () => ({ showToast: vi.fn() }));
vi.mock("@calcom/trpc/react", () => ({
  trpc: {
    useUtils: () => ({
      viewer: {
        apps: { integrations: { invalidate } },
        calendars: { connectedCalendars: { invalidate } },
      },
    }),
  },
}));
vi.mock("@calcom/app-store/InstallAppButtonWithoutPlanCheck", () => ({
  InstallAppButtonWithoutPlanCheck: ({
    render: renderButton,
  }: {
    render: (props: { onClick: () => void }) => React.ReactNode;
  }) => renderButton({ onClick: vi.fn() }),
}));

const app = {
  slug: "google-calendar",
  name: "Google Calendar",
  description: "d",
  logo: "",
  type: "google_calendar" as const,
  userCredentialIds: [3],
};

const connected = {
  credentialId: 3,
  delegationCredentialId: null,
  integration: { type: "google_calendar" },
  calendars: [
    { externalId: "a@x.com", name: "a@x.com", isSelected: true, credentialId: 3, primary: true },
    { externalId: "team", name: "Team", isSelected: false, credentialId: 3 },
  ],
};

describe("CalendarAppCard", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
  });

  it("lists the credential's calendars as checkboxes reflecting isSelected", () => {
    render(
      <CalendarAppCard
        app={app}
        connectedCalendar={connected as never}
        isInstalling={false}
        onInstallClick={vi.fn()}
        installOptions={{}}
      />
    );
    expect(screen.getByText("aim_onboarding_google_connected_description")).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: /a@x.com/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("checkbox", { name: /Team/ }).getAttribute("aria-checked")).toBe("false");
  });

  it("toggling on calls the existing selected-calendar endpoint (POST) and off calls DELETE", async () => {
    render(
      <CalendarAppCard
        app={app}
        connectedCalendar={connected as never}
        isInstalling={false}
        onInstallClick={vi.fn()}
        installOptions={{}}
      />
    );

    fireEvent.click(screen.getByRole("checkbox", { name: /Team/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/availability/calendar");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      integration: "google_calendar",
      externalId: "team",
      credentialId: "3",
    });

    fireEvent.click(screen.getByRole("checkbox", { name: /a@x.com/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const [offUrl, offInit] = fetchMock.mock.calls[1];
    expect(String(offUrl)).toContain("/api/availability/calendar?");
    expect(String(offUrl)).toContain("externalId=a%40x.com");
    expect(offInit.method).toBe("DELETE");
  });

  it("shows an outline Connect and the optional-calendar copy when not connected", () => {
    render(
      <CalendarAppCard
        app={{ ...app, slug: "outlook", name: "Outlook", userCredentialIds: [] }}
        hasConnectedCalendar
        isInstalling={false}
        onInstallClick={vi.fn()}
        installOptions={{}}
      />
    );
    expect(screen.getByText("aim_onboarding_second_calendar_description")).toBeTruthy();
    expect(screen.getByRole("button", { name: "connect" })).toBeTruthy();
  });

  it("omits the second-calendar copy while no calendar is connected yet", () => {
    render(
      <CalendarAppCard
        app={{ ...app, slug: "outlook", name: "Outlook", userCredentialIds: [] }}
        hasConnectedCalendar={false}
        isInstalling={false}
        onInstallClick={vi.fn()}
        installOptions={{}}
      />
    );
    expect(screen.queryByText("aim_onboarding_second_calendar_description")).toBeNull();
    expect(screen.getByRole("button", { name: "connect" })).toBeTruthy();
  });
});
