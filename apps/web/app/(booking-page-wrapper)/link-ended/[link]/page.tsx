import { HashedLinkService } from "@calcom/features/hashedLink/lib/service/HashedLinkService";
import type { PageProps as _PageProps } from "app/_types";
import { _generateMetadata } from "app/_utils";
import { notFound } from "next/navigation";

import LinkEndedView from "~/link-ended/link-ended-view";

export const generateMetadata = async () => {
  const metadata = await _generateMetadata(
    (t) => t("private_link_expired"),
    (t) => t("private_link_ended_description"),
    undefined,
    undefined,
    "/link-ended"
  );
  return { ...metadata, robots: { index: false, follow: false } };
};

const Page = async ({ params }: _PageProps) => {
  const { link } = await params;
  const reason = await new HashedLinkService().getEndReason(`${link}`);
  if (!reason) notFound();

  return <LinkEndedView reason={reason} />;
};

export default Page;
