import { renderHook, act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useSubmitPersonalOnboarding } from "../useSubmitPersonalOnboarding";

const pushMock = vi.fn();
const updateProfileMutate = vi.fn();
let onSuccess: (() => Promise<void>) | undefined;

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }));
vi.mock("@calcom/lib/hooks/useLocale", () => ({ useLocale: () => ({ t: (key: string) => key }) }));
vi.mock("@calcom/lib/webstorage", () => ({ sessionStorage: { getItem: () => null } }));
vi.mock("@calcom/ui/components/toast", () => ({ showToast: vi.fn() }));
vi.mock("@calcom/trpc/react", () => ({
  trpc: {
    useUtils: () => ({ viewer: { me: { get: { refetch: vi.fn() } } } }),
    viewer: {
      eventTypes: { list: { useQuery: () => ({ data: [{ id: 1 }] }) } },
      eventTypesHeavy: { create: { useMutation: () => ({ mutateAsync: vi.fn() }) } },
      me: {
        updateProfile: {
          useMutation: (opts: { onSuccess: () => Promise<void> }) => {
            onSuccess = opts.onSuccess;
            return { mutate: updateProfileMutate, isPending: false };
          },
        },
      },
    },
  },
}));

describe("useSubmitPersonalOnboarding", () => {
  beforeEach(() => {
    pushMock.mockReset();
    vi.stubGlobal("localStorage", { getItem: () => null, removeItem: vi.fn() });
  });

  it("saves completedOnboarding and then lands the advisor on the Zoom step", async () => {
    const { result } = renderHook(() => useSubmitPersonalOnboarding());

    act(() => result.current.submitPersonalOnboarding());
    expect(updateProfileMutate).toHaveBeenCalledWith({ completedOnboarding: true });

    await act(async () => {
      await onSuccess?.();
    });
    expect(pushMock).toHaveBeenCalledWith("/connect-zoom");
  });
});
