import { useLocale } from "@calcom/lib/hooks/useLocale";
import { TopBanner } from "@calcom/ui/components/top-banner";
import type { SessionContextValue } from "next-auth/react";
import { signOut } from "next-auth/react";

export type ImpersonationBannerProps = { data: SessionContextValue["data"] };

const ADMIN_USERS_PATH = "/settings/admin/users";

/**
 * AIM: return to the admin's own session (pages/api/auth/stop-impersonating.ts) and land back on
 * the users list, so staff can open the next advisor without logging in again. If the admin session
 * cannot be restored, fall back to upstream's behavior: sign out.
 */
async function stopImpersonating() {
  try {
    const res = await fetch("/api/auth/stop-impersonating", { method: "POST", credentials: "same-origin" });
    if (res.ok) {
      // Full navigation so every client cache (session, tRPC) reloads as the admin.
      window.location.assign(ADMIN_USERS_PATH);
      return;
    }
  } catch {
    // Network error: fall through to the sign-out fallback below.
  }
  await signOut({ callbackUrl: ADMIN_USERS_PATH });
}

function ImpersonationBanner({ data }: ImpersonationBannerProps) {
  const { t } = useLocale();

  if (!data?.user.impersonatedBy) return null;

  const displayName = data.user.username ?? data.user.email ?? "";

  return (
    <TopBanner
      text={t("impersonating_user_warning", { user: displayName })}
      variant="warning"
      actions={
        <button
          className="border-b border-b-black"
          onClick={stopImpersonating}>
          {t("impersonating_stop_instructions")}
        </button>
      }
    />
  );
}

export default ImpersonationBanner;
