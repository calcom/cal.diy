"use client";

import { useRouter } from "next/navigation";

import useAddAppMutation from "@calcom/app-store/_utils/useAddAppMutation";
import { useLocale } from "@calcom/lib/hooks/useLocale";
import { trpc } from "@calcom/trpc/react";
import { Button } from "@calcom/ui/components/button";
import { VideoIcon } from "@coss/ui/icons";

const ZOOM_STEP_PATH = "/connect-zoom";
const ZOOM_APP_TYPE = "zoom_video";
const ZOOM_APP_SLUG = "zoom";

// The last onboarding stop. Connecting goes through the same OAuth flow as /apps/zoom
// (useAddAppMutation -> /api/integrations/zoom_video/add, whose callback honours returnTo), so a
// successful install lands back here and shows "Connected". Nobody is trapped: "Skip for now" and
// "Continue" both go to the app.
export const ZoomStepView = () => {
  const { t } = useLocale();
  const router = useRouter();
  const installMutation = useAddAppMutation(null, { returnTo: ZOOM_STEP_PATH });

  const query = trpc.viewer.apps.integrations.useQuery({
    variant: "conferencing",
    onlyInstalled: false,
  });
  const zoom = query.data?.items?.find((app) => app.slug === ZOOM_APP_SLUG);
  const isConnected = !!zoom && zoom.userCredentialIds.length > 0;

  const goToApp = () => router.push("/event-types");

  return (
    <div className="max-w-[720px]">
      <div className="mb-6">
        <h1 className="font-cal text-emphasis text-xl leading-tight">Zoom</h1>
        <p className="text-subtle mt-1 text-sm">{t("aim_zoom_step_subtitle")}</p>
      </div>

      <div className="border-subtle bg-default max-w-[640px] rounded-2xl border p-6">
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden="true"
            className="bg-subtle text-emphasis grid h-12 w-12 shrink-0 place-items-center rounded-xl">
            <VideoIcon className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-default text-base font-semibold">Zoom</h2>
            <p className="text-subtle mt-1 text-sm">{t("aim_zoom_category")}</p>
          </div>
        </div>

        <p className="text-subtle mt-5 text-sm">{t("aim_zoom_step_body")}</p>
        <p className="text-muted mt-1 text-[0.8125rem]">{t("aim_zoom_step_fallback")}</p>

        <div className="border-muted mt-6 flex flex-wrap items-center justify-between gap-4 border-t pt-4">
          <span className="text-muted text-[0.8125rem]">
            {isConnected ? t("connected") : t("aim_zoom_not_connected")}
          </span>
          <div className="flex items-center gap-2">
            {isConnected ? (
              <Button color="primary" onClick={goToApp}>
                {t("continue")}
              </Button>
            ) : (
              <>
                <Button color="minimal" onClick={goToApp}>
                  {t("onboarding_skip_for_now")}
                </Button>
                <Button
                  color="primary"
                  loading={installMutation.isPending}
                  disabled={query.isPending}
                  onClick={() => installMutation.mutate({ type: ZOOM_APP_TYPE })}>
                  {t("connect")}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
