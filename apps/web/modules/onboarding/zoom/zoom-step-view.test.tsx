import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ZoomStepView } from "./zoom-step-view";

const installMutate = vi.fn();
const addAppOptions = vi.fn();
const pushMock = vi.fn();
let zoomCredentialIds: number[] = [];

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }));
vi.mock("@calcom/lib/hooks/useLocale", () => ({ useLocale: () => ({ t: (key: string) => key }) }));
vi.mock("@calcom/app-store/_utils/useAddAppMutation", () => ({
  default: (_type: unknown, options: unknown) => {
    addAppOptions(options);
    return { mutate: installMutate, isPending: false };
  },
}));
vi.mock("@calcom/trpc/react", () => ({
  trpc: {
    viewer: {
      apps: {
        integrations: {
          useQuery: () => ({
            isPending: false,
            data: { items: [{ slug: "zoom", userCredentialIds: zoomCredentialIds }] },
          }),
        },
      },
    },
  },
}));

describe("ZoomStepView", () => {
  beforeEach(() => {
    installMutate.mockReset();
    addAppOptions.mockReset();
    pushMock.mockReset();
    zoomCredentialIds = [];
  });

  it("starts the existing Zoom install flow and comes back to this step", () => {
    render(<ZoomStepView />);
    expect(screen.getByText("aim_zoom_not_connected")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "connect" }));

    expect(installMutate).toHaveBeenCalledWith({ type: "zoom_video" });
    expect(addAppOptions).toHaveBeenCalledWith(expect.objectContaining({ returnTo: "/connect-zoom" }));
  });

  it("never traps the advisor: skip goes to event types", () => {
    render(<ZoomStepView />);
    fireEvent.click(screen.getByRole("button", { name: "onboarding_skip_for_now" }));
    expect(pushMock).toHaveBeenCalledWith("/event-types");
  });

  it("shows the connected state and a continue action once Zoom is installed", () => {
    zoomCredentialIds = [7];
    render(<ZoomStepView />);
    expect(screen.getByText("connected")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "connect" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "continue" }));
    expect(pushMock).toHaveBeenCalledWith("/event-types");
  });
});
