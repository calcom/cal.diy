"use client";

import type { HashedLinkEndReason } from "@calcom/lib/hashedLinksUtils";
import { useLocale } from "@calcom/lib/hooks/useLocale";

export default function LinkEndedView({ reason }: { reason: HashedLinkEndReason }) {
  const { t } = useLocale();

  return (
    <div className="flex h-screen">
      <div className="bg-default m-auto rounded-md p-10 text-center">
        <h1 className="text-emphasis mb-4 text-2xl font-medium" data-testid="private-link-ended-title">
          {reason === "used" ? t("private_link_used") : t("private_link_expired")}
        </h1>
        <p className="text-default max-w-2xl text-sm">{t("private_link_ended_description")}</p>
      </div>
    </div>
  );
}
