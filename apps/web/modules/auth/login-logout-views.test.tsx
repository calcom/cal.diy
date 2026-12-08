import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Logout } from "./logout-view";
import Login from "./login-view";

const signInMock = vi.fn();
const pushMock = vi.fn();

vi.mock("next-auth/react", () => ({
  signIn: (...args: unknown[]) => signInMock(...args),
  signOut: vi.fn(),
  useSession: () => ({ status: "unauthenticated" }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }));
vi.mock("@calcom/lib/hooks/useLocale", () => ({ useLocale: () => ({ t: (key: string) => key }) }));
vi.mock("@calcom/lib/hooks/useCompatSearchParams", () => ({
  useCompatSearchParams: () => new URLSearchParams(),
}));
vi.mock("@calcom/web/modules/auth/hooks/useLastUsed", () => ({
  LastUsed: () => null,
  useLastUsed: () => [null, vi.fn()],
}));
vi.mock("@components/AddToHomescreen", () => ({ default: () => null }));
vi.mock("@components/auth/BackupCode", () => ({ default: () => null }));
vi.mock("@components/auth/TwoFactor", () => ({ default: () => null }));

const loginProps = {
  csrfToken: "x",
  isGoogleLoginEnabled: true,
  isAimGoogleSsoEnabled: true,
  totpEmail: null,
} as unknown as Parameters<typeof Login>[0];

describe("Login", () => {
  beforeEach(() => signInMock.mockReset());

  it("signs advisors in with the google provider", () => {
    render(<Login {...loginProps} />);
    fireEvent.click(screen.getByRole("button", { name: /signin_with_google/ }));
    expect(signInMock).toHaveBeenCalledWith("google", expect.anything());
  });

  it("signs staff in with the google-aim provider", () => {
    render(<Login {...loginProps} />);
    fireEvent.click(screen.getByRole("button", { name: "aim_login_staff_link" }));
    expect(signInMock).toHaveBeenCalledWith("google-aim", expect.anything());
  });

  it("hides the staff line when the AIM provider is off", () => {
    render(<Login {...loginProps} isAimGoogleSsoEnabled={false} />);
    expect(screen.queryByText("aim_login_staff_link")).toBeNull();
  });

  it("links support through mailto", () => {
    render(<Login {...loginProps} />);
    const links = screen.getAllByRole("link", { name: "contact_support" });
    expect(links[0].getAttribute("href")).toBe("mailto:support@annuitygator.com");
  });
});

describe("Logout", () => {
  it("renders the title and sends the advisor back to login", () => {
    render(<Logout query={{}} />);
    expect(screen.getByRole("heading", { name: "youve_been_logged_out" })).toBeTruthy();
    expect(screen.getByText("hope_to_see_you_soon")).toBeTruthy();
    fireEvent.click(screen.getByTestId("logout-btn"));
    expect(pushMock).toHaveBeenCalledWith("/auth/login");
  });
});
