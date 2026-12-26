import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DubReferralsPage } from "../DubReferralsPage";

const mockShowToast = vi.fn();
const mockUseTheme = vi.fn<() => { resolvedTheme?: string }>(() => ({ resolvedTheme: "dark" }));
const mockDubEmbed = vi.fn();
let mockT = (key: string) => key;
let triggerEmbedError: ((err: Error) => void) | undefined;

vi.mock("@calcom/lib/constants", () => ({
  IS_DUB_REFERRALS_ENABLED: true,
}));

vi.mock("@calcom/lib/hooks/useLocale", () => ({
  useLocale: () => ({ t: mockT, isLocaleReady: true }),
}));

vi.mock("@calcom/ui/components/toast", () => ({
  showToast: (...args: unknown[]) => mockShowToast(...args),
}));

vi.mock("next-themes", () => ({
  useTheme: () => mockUseTheme(),
}));

vi.mock("@dub/embed-react", () => ({
  DubEmbed: (props: {
    data: string;
    token: string;
    options?: {
      theme?: string;
      themeOptions?: { backgroundColor?: string };
      containerStyles?: Record<string, string>;
      onError?: (error: Error) => void;
    };
  }) => {
    mockDubEmbed(props);
    triggerEmbedError = props.options?.onError;
    useEffect(() => {
      // Simulate @dub/embed-core appending an iframe inside the container after mount
      const container = document.querySelector("[data-testid='mock-dub-embed']");
      if (!container) return;
      const iframe = document.createElement("iframe");
      iframe.setAttribute("data-testid", "dub-iframe");
      iframe.src = `https://app.dub.co/embed/referrals?token=${props.token}&theme=${props.options?.theme ?? ""}`;
      container.appendChild(iframe);
      return () => {
        iframe.remove();
      };
    }, [props.token, props.options?.theme]);

    return <div data-testid="mock-dub-embed" />;
  },
}));

describe("DubReferralsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseTheme.mockReturnValue({ resolvedTheme: "dark" });
    mockT = (key: string) => key;
    triggerEmbedError = undefined;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows a loading skeleton while fetching the referrals token instead of rendering blank", async () => {
    let resolveFetch: ((value: Response) => void) | undefined;
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        })
    );

    const { container } = render(<DubReferralsPage />);

    expect(container.firstChild).not.toBeNull();
    expect(container.querySelector(".animate-pulse")).not.toBeNull();
    expect(screen.queryByTestId("mock-dub-embed")).toBeNull();

    await act(async () => {
      resolveFetch?.(
        new Response(JSON.stringify({ publicToken: "tok_123" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId("mock-dub-embed")).toBeInTheDocument();
    });

    fetchMock.mockRestore();
  });

  it("waits for resolvedTheme before mounting DubEmbed so dark mode never defaults to light", async () => {
    mockUseTheme.mockReturnValue({ resolvedTheme: undefined });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ publicToken: "tok_dark" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const { rerender, container } = render(<DubReferralsPage />);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    expect(mockDubEmbed).not.toHaveBeenCalled();
    expect(container.querySelector(".animate-pulse")).not.toBeNull();

    mockUseTheme.mockReturnValue({ resolvedTheme: "dark" });
    rerender(<DubReferralsPage />);

    await waitFor(() => {
      expect(mockDubEmbed).toHaveBeenCalledTimes(1);
    });

    expect(mockDubEmbed).toHaveBeenCalledWith(
      expect.objectContaining({
        data: "referrals",
        token: "tok_dark",
        options: expect.objectContaining({
          theme: "dark",
          themeOptions: { backgroundColor: "#0F0F0F" },
          containerStyles: expect.objectContaining({
            backgroundColor: "#0F0F0F",
            colorScheme: "dark",
          }),
        }),
      })
    );

    fetchMock.mockRestore();
  });

  it("keeps loading overlay visible and iframe styled until load fires, then reveals it", async () => {
    mockUseTheme.mockReturnValue({ resolvedTheme: "dark" });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ publicToken: "tok_overlay" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(<DubReferralsPage />);

    const iframe = await waitFor(() => screen.getByTestId("dub-iframe"));
    expect(screen.getByTestId("referrals-loading-overlay")).toBeInTheDocument();
    expect(iframe.style.backgroundColor).toBe("rgb(15, 15, 15)");
    expect(iframe.style.colorScheme).toBe("dark");

    fireEvent.load(iframe);

    await waitFor(() => {
      expect(screen.queryByTestId("referrals-loading-overlay")).toBeNull();
    });

    fetchMock.mockRestore();
  });

  it("uses light theme options and shows loading overlay again when switching theme", async () => {
    mockUseTheme.mockReturnValue({ resolvedTheme: "dark" });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ publicToken: "tok_switch" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const { rerender } = render(<DubReferralsPage />);

    const darkIframe = await waitFor(() => screen.getByTestId("dub-iframe"));
    fireEvent.load(darkIframe);
    await waitFor(() => {
      expect(screen.queryByTestId("referrals-loading-overlay")).toBeNull();
    });

    mockUseTheme.mockReturnValue({ resolvedTheme: "light" });
    rerender(<DubReferralsPage />);

    await waitFor(() => {
      expect(screen.getByTestId("referrals-loading-overlay")).toBeInTheDocument();
    });

    const lightIframe = await waitFor(() => screen.getByTestId("dub-iframe"));
    expect(lightIframe.style.backgroundColor).toBe("rgb(255, 255, 255)");
    expect(lightIframe.style.colorScheme).toBe("light");
    expect(mockDubEmbed).toHaveBeenLastCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          theme: "light",
          themeOptions: { backgroundColor: "#FFFFFF" },
        }),
      })
    );

    fireEvent.load(lightIframe);
    await waitFor(() => {
      expect(screen.queryByTestId("referrals-loading-overlay")).toBeNull();
    });

    fetchMock.mockRestore();
  });

  it("shows an error fallback with retry when the token fetch fails and recovers on retry", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Server error" }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ publicToken: "tok_retry" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );

    render(<DubReferralsPage />);

    const retryButton = await waitFor(() => screen.getByRole("button", { name: "try_again" }));
    expect(mockShowToast).toHaveBeenCalledWith("Server error", "error");

    fireEvent.click(retryButton);

    await waitFor(() => {
      expect(screen.getByTestId("mock-dub-embed")).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockRestore();
  });

  it("handles non-JSON error responses without leaving the page blank", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("<html>Bad Gateway</html>", { status: 502 }));

    render(<DubReferralsPage />);

    expect(await screen.findByRole("button", { name: "try_again" })).toBeInTheDocument();
    expect(mockShowToast).toHaveBeenCalledWith("unexpected_error_try_again", "error");

    fetchMock.mockRestore();
  });

  it("shows error fallback when DubEmbed reports an error", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ publicToken: "tok_err" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(<DubReferralsPage />);

    await waitFor(() => {
      expect(triggerEmbedError).toBeDefined();
    });

    act(() => {
      triggerEmbedError?.(new Error("Embed failed"));
    });

    expect(await screen.findByRole("button", { name: "try_again" })).toBeInTheDocument();
    expect(mockShowToast).toHaveBeenCalledWith("unexpected_error_try_again", "error");

    fetchMock.mockRestore();
  });

  it("handles repeated embed error callbacks only once per attempt and resets on retry", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ publicToken: "tok_dup_1" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ publicToken: "tok_dup_2" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );

    render(<DubReferralsPage />);

    await waitFor(() => {
      expect(triggerEmbedError).toBeDefined();
    });

    const staleOnError = triggerEmbedError;
    act(() => {
      staleOnError?.(new Error("First error"));
      staleOnError?.(new Error("Duplicate listener error"));
    });

    const retryButton = await screen.findByRole("button", { name: "try_again" });
    expect(mockShowToast).toHaveBeenCalledTimes(1);

    fireEvent.click(retryButton);

    await waitFor(() => {
      expect(screen.getByTestId("mock-dub-embed")).toBeInTheDocument();
      expect(triggerEmbedError).toBeDefined();
    });

    act(() => {
      triggerEmbedError?.(new Error("Second attempt error"));
    });

    expect(await screen.findByRole("button", { name: "try_again" })).toBeInTheDocument();
    expect(mockShowToast).toHaveBeenCalledTimes(2);

    fetchMock.mockRestore();
  });

  it("resets iframe readiness after failure so retrying starts with the loading overlay", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ publicToken: "tok_first" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ publicToken: "tok_second" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );

    render(<DubReferralsPage />);

    const firstIframe = await waitFor(() => screen.getByTestId("dub-iframe"));
    fireEvent.load(firstIframe);
    await waitFor(() => {
      expect(screen.queryByTestId("referrals-loading-overlay")).toBeNull();
    });

    act(() => {
      triggerEmbedError?.(new Error("Embed crashed after load"));
    });

    const retryButton = await screen.findByRole("button", { name: "try_again" });
    fireEvent.click(retryButton);

    await waitFor(() => {
      expect(screen.getByTestId("dub-iframe")).toBeInTheDocument();
    });
    expect(screen.getByTestId("referrals-loading-overlay")).toBeInTheDocument();
    expect(screen.getByTestId("dub-iframe").parentElement?.parentElement?.className).toContain("opacity-0");

    fetchMock.mockRestore();
  });

  it("does not refetch the token when the translation function reference changes", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ publicToken: "tok_stable" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const { rerender } = render(<DubReferralsPage />);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    mockT = (key: string) => key;
    rerender(<DubReferralsPage />);

    await waitFor(() => {
      expect(screen.getByTestId("mock-dub-embed")).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockRestore();
  });
});
