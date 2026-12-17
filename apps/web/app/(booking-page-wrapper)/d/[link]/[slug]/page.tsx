import { buildLegacyCtx } from "@lib/buildLegacyCtx";
import {
  getServerSideProps,
  type LinkEndedPageProps,
  type PageProps,
} from "@lib/d/[link]/[slug]/getServerSideProps";
import type { PageProps as _PageProps } from "app/_types";
import { _generateMetadata } from "app/_utils";
import { withAppDirSsr } from "app/WithAppDirSsr";
import { cookies, headers } from "next/headers";
import Type from "~/d/[link]/d-type-view";
import LinkEndedView from "~/d/[link]/link-ended-view";

export const generateMetadata = async ({ params, searchParams }: _PageProps) => {
  const _params = await params;
  const legacyCtx = buildLegacyCtx(await headers(), await cookies(), _params, await searchParams);
  const pageProps = await getData(legacyCtx);

  if ("linkEndReason" in pageProps) {
    const { linkEndReason } = pageProps;
    const metadata = await _generateMetadata(
      (t) => (linkEndReason === "used" ? t("private_link_used") : t("private_link_expired")),
      (t) => t("private_link_ended_description"),
      undefined,
      undefined,
      `/d/${_params.link}/${_params.slug}`
    );
    return { ...metadata, robots: { index: false, follow: false } };
  }

  const { booking, eventData, isBrandingHidden } = pageProps;
  const rescheduleUid = booking?.uid;

  const profileName = eventData?.profile?.name ?? "";
  const title = eventData?.title ?? "";
  return await _generateMetadata(
    (t) => `${rescheduleUid && !!booking ? t("reschedule") : ""} ${title} | ${profileName}`,
    (t) => `${rescheduleUid ? t("reschedule") : ""} ${title}`,
    isBrandingHidden,
    undefined,
    `/d/${_params.link}/${_params.slug}`
  );
};

const getData = withAppDirSsr<PageProps | LinkEndedPageProps>(getServerSideProps);
const ServerPage = async ({ params, searchParams }: _PageProps) => {
  const legacyCtx = buildLegacyCtx(await headers(), await cookies(), await params, await searchParams);
  const pageProps = await getData(legacyCtx);

  if ("linkEndReason" in pageProps) {
    return <LinkEndedView reason={pageProps.linkEndReason} />;
  }

  return <Type {...pageProps} />;
};

export default ServerPage;
