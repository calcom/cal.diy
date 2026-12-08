import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const signOut = vi.fn();

vi.mock("next-auth/react", () => ({ signOut: (...args: unknown[]) => signOut(...args) }));
vi.mock("@calcom/lib/hooks/useLocale", () => ({ useLocale: () => ({ t: (key: string) => key }) }));
vi.mock("@calcom/trpc/react", () => ({ trpc: { useUtils: () => ({}) } }));
vi.mock("@calcom/ui/components/toast", () => ({ showToast: vi.fn() }));
vi.mock("posthog-js", () => ({ default: { capture: vi.fn() } }));

import { useBottomNavItems } from "./useBottomNavItems";

describe("useBottomNavItems", () => {
  beforeEach(() => {
    signOut.mockReset();
  });

  it("keeps the public page and settings items", () => {
    const { result } = renderHook(() => useBottomNavItems({ publicPageUrl: "https://cal.test/advisor" }));
    const names = result.current.map((item) => item.name);

    expect(names).toEqual(expect.arrayContaining(["view_public_page", "copy_public_page_link", "settings"]));
    expect(result.current.find((item) => item.name === "view_public_page")?.href).toBe(
      "https://cal.test/advisor"
    );
  });

  it("ends with a sign out item that logs out to the logout page", () => {
    const { result } = renderHook(() => useBottomNavItems({ publicPageUrl: "https://cal.test/advisor" }));
    const last = result.current[result.current.length - 1];

    expect(last.name).toBe("sign_out");
    expect(last.icon).toBe("log-out");

    const preventDefault = vi.fn();
    last.onClick?.({ preventDefault } as unknown as React.MouseEvent<HTMLAnchorElement, MouseEvent>);

    expect(preventDefault).toHaveBeenCalled();
    expect(signOut).toHaveBeenCalledWith({ callbackUrl: "/auth/logout" });
  });
});
