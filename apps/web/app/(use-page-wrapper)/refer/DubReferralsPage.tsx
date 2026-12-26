"use client";

import { IS_DUB_REFERRALS_ENABLED } from "@calcom/lib/constants";
import { useLocale } from "@calcom/lib/hooks/useLocale";
import { EmptyScreen } from "@calcom/ui/components/empty-screen";
import { showToast } from "@calcom/ui/components/toast";
import { DubEmbed } from "@dub/embed-react";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Loading from "./loading";

type FetchTokenResult = { token: string; error: null } | { token: null; error: string };

const DARK_BG_COLOR = "#0F0F0F";
const LIGHT_BG_COLOR = "#FFFFFF";

const fetchReferralsToken = async (fallbackErrorMessage: string): Promise<FetchTokenResult> => {
  try {
    const response = await fetch("/api/user/referrals-token");

    if (!response.ok) {
      let errorMessage = fallbackErrorMessage;
      try {
        const body = (await response.json()) as { error?: string };
        if (typeof body?.error === "string" && body.error.trim().length > 0) {
          errorMessage = body.error;
        }
      } catch {
        // Non-JSON error body; keep fallback message.
      }
      return { token: null, error: errorMessage };
    }

    const data = (await response.json()) as { publicToken?: string };
    if (!data?.publicToken) {
      return { token: null, error: fallbackErrorMessage };
    }

    return { token: data.publicToken, error: null };
  } catch (error) {
    console.error("Error fetching referrals token:", error);
    return { token: null, error: fallbackErrorMessage };
  }
};

// @dub/embed-core creates an unstyled cross-origin iframe, which paints a white
// backing in Safari/Chrome while loading. Style the iframe and track load completion
// so the skeleton overlay stays visible until the embed finishes loading.
function useIframeLoadState(
  wrapperRef: React.RefObject<HTMLDivElement | null>,
  active: boolean,
  theme: "dark" | "light",
  backgroundColor: string
): boolean {
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setIsLoaded(false);
    if (!active) return;

    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    let currentIframe: HTMLIFrameElement | null = null;
    const handleLoad = (): void => setIsLoaded(true);

    const attachIframe = (iframe: HTMLIFrameElement): void => {
      if (currentIframe === iframe) return;
      if (currentIframe) {
        currentIframe.removeEventListener("load", handleLoad);
      }
      currentIframe = iframe;
      iframe.style.backgroundColor = backgroundColor;
      iframe.style.colorScheme = theme;
      iframe.addEventListener("load", handleLoad);
    };

    const existingIframe = wrapper.querySelector("iframe");
    if (existingIframe) {
      attachIframe(existingIframe);
    }

    const observer = new MutationObserver(() => {
      const iframe = wrapper.querySelector("iframe");
      if (iframe) {
        attachIframe(iframe);
      }
    });
    observer.observe(wrapper, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      if (currentIframe) {
        currentIframe.removeEventListener("load", handleLoad);
      }
    };
  }, [wrapperRef, active, theme, backgroundColor]);

  return isLoaded;
}

export const DubReferralsPage = () => {
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [mounted, setMounted] = useState(false);

  const embedWrapperRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef(0);
  const embedErrorHandledRef = useRef(false);
  const { t } = useLocale();
  const tRef = useRef(t);
  tRef.current = t;
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    setMounted(true);
  }, []);

  const loadToken = useCallback(async () => {
    if (!IS_DUB_REFERRALS_ENABLED) {
      setIsLoading(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    embedErrorHandledRef.current = false;
    setIsLoading(true);
    setHasError(false);
    setToken(null);

    const result = await fetchReferralsToken(tRef.current("unexpected_error_try_again"));
    if (requestId !== requestIdRef.current) return;

    if (result.token !== null) {
      setToken(result.token);
    } else {
      setHasError(true);
      showToast(result.error, "error");
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadToken();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadToken]);

  // Wait until next-themes hydrates resolvedTheme so dark mode never mounts as light
  // (which flashes white and triggers @dub/embed-react to destroy and recreate the iframe).
  const isThemeReady = mounted && (resolvedTheme === "dark" || resolvedTheme === "light");
  const theme: "dark" | "light" = resolvedTheme === "dark" ? "dark" : "light";
  const backgroundColor = theme === "dark" ? DARK_BG_COLOR : LIGHT_BG_COLOR;

  const isIframeLoaded = useIframeLoadState(
    embedWrapperRef,
    Boolean(token && isThemeReady && !hasError),
    theme,
    backgroundColor
  );

  const handleEmbedError = useCallback((error: Error) => {
    if (embedErrorHandledRef.current) return;
    embedErrorHandledRef.current = true;
    console.error("Dub referrals embed error:", error);
    setHasError(true);
    showToast(tRef.current("unexpected_error_try_again"), "error");
  }, []);

  const embedOptions = useMemo(
    () => ({
      theme,
      themeOptions: {
        backgroundColor,
      },
      containerStyles: {
        backgroundColor,
        colorScheme: theme,
      },
      onError: handleEmbedError,
    }),
    [theme, backgroundColor, handleEmbedError]
  );

  if (!IS_DUB_REFERRALS_ENABLED) {
    return null;
  }

  if (hasError) {
    return (
      <div className="mx-auto max-w-4xl bg-default p-4 sm:p-8">
        <EmptyScreen
          headline={t("something_went_wrong")}
          description={t("unexpected_error_try_again")}
          buttonText={t("try_again")}
          buttonOnClick={loadToken}
        />
      </div>
    );
  }

  if (isLoading || !token || !isThemeReady) {
    return (
      <div className="bg-default">
        <Loading />
      </div>
    );
  }

  return (
    <div
      ref={embedWrapperRef}
      className="relative bg-default"
      style={{ backgroundColor, colorScheme: theme }}>
      {!isIframeLoaded && (
        <div className="absolute inset-0 z-10 bg-default" data-testid="referrals-loading-overlay">
          <Loading />
        </div>
      )}
      <div className={isIframeLoaded ? "opacity-100 transition-opacity duration-150" : "opacity-0"}>
        <DubEmbed data="referrals" token={token} options={embedOptions} />
      </div>
    </div>
  );
};
