import type { NextApiRequest, NextApiResponse } from "next";
import type { Session } from "next-auth";

import {
  AIM_IMPERSONATION_CONNECT_BLOCKED_MESSAGE,
  isImpersonatedSessionUser,
} from "@calcom/app-store/_utils/aimImpersonation";
import { throwIfNotHaveAdminAccessToTeam } from "@calcom/app-store/_utils/throwIfNotHaveAdminAccessToTeam";
import { getServerSession } from "@calcom/features/auth/lib/getServerSession";
import { deriveAppDictKeyFromType } from "@calcom/lib/deriveAppDictKeyFromType";
import { HttpError } from "@calcom/lib/http-error";
import { getServerErrorFromUnknown } from "@calcom/lib/server/getServerErrorFromUnknown";
import prisma from "@calcom/prisma";
import type { AppDeclarativeHandler, AppHandler } from "@calcom/types/AppHandler";

const defaultIntegrationAddHandler = async ({
  slug,
  supportsMultipleInstalls,
  appType,
  user,
  teamId = undefined,
  createCredential,
}: {
  slug: string;
  supportsMultipleInstalls: boolean;
  appType: string;
  user?: Session["user"];
  teamId?: number;
  createCredential: AppDeclarativeHandler["createCredential"];
}) => {
  if (!user?.id) {
    throw new HttpError({ statusCode: 401, message: "You must be logged in to do this" });
  }
  if (!supportsMultipleInstalls) {
    const alreadyInstalled = await prisma.credential.findFirst({
      where: {
        appId: slug,
        ...(teamId ? { AND: [{ userId: user.id }, { teamId }] } : { userId: user.id }),
      },
    });
    if (alreadyInstalled) {
      throw new Error("App is already installed");
    }
  }

  await throwIfNotHaveAdminAccessToTeam({ teamId: teamId ?? null, userId: user.id });

  await createCredential({ user: user, appType, slug, teamId });
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  // Check that user is authenticated
  req.session = await getServerSession({ req });

  const { args, teamId } = req.query;

  if (!Array.isArray(args)) {
    return res.status(404).json({ message: `API route not found` });
  }

  const [appName, apiEndpoint] = args;

  if (apiEndpoint === "add" && !req.session?.user?.id) {
    return res.status(401).json({ message: "You must be logged in to do this" });
  }

  // AIM: no installing or connecting apps while an admin impersonates an advisor. `add` starts every
  // install (OAuth redirect or password/URL credential) and `callback` is where OAuth installs
  // write the Credential, so both are refused; other endpoints (webhooks, settings) are untouched.
  // See packages/app-store/_utils/aimImpersonation.ts for why.
  const isConnectEndpoint = apiEndpoint === "add" || apiEndpoint === "callback";
  if (isConnectEndpoint && isImpersonatedSessionUser(req.session?.user)) {
    return res.status(403).json({ message: AIM_IMPERSONATION_CONNECT_BLOCKED_MESSAGE });
  }

  try {
    /* Absolute path didn't work */
    const handlerMap = (await import("@calcom/app-store/apps.server.generated")).apiHandlers;
    const handlerKey = deriveAppDictKeyFromType(appName, handlerMap);
    const handlers = await handlerMap[handlerKey as keyof typeof handlerMap];
    if (!handlers) throw new HttpError({ statusCode: 404, message: `No handlers found for ${handlerKey}` });
    const handler = handlers[apiEndpoint as keyof typeof handlers] as AppHandler;
    if (typeof handler === "undefined")
      throw new HttpError({ statusCode: 404, message: `API handler not found` });

    // AIM: only enabled apps can be installed (allowlist in scripts/seed-app-store.ts). The UI already
    // hides disabled apps; this stops a hand-typed /api/integrations/<app>/add from installing one.
    // handlerKey is the app directory name, which is what App.dirName stores.
    if (apiEndpoint === "add") {
      const appInDb = await prisma.app.findUnique({
        where: { dirName: handlerKey },
        select: { enabled: true },
      });
      if (!appInDb?.enabled) throw new HttpError({ statusCode: 403, message: "This app is not available" });
    }

    if (typeof handler === "function") {
      await handler(req, res);
    } else {
      await defaultIntegrationAddHandler({ user: req.session?.user, teamId: Number(teamId), ...handler });
      const redirectUrl = handler.redirect?.url ?? undefined;
      res.json({ url: redirectUrl, newTab: handler.redirect?.newTab });
    }
    if (!res.writableEnded) res.status(200);
    return;
  } catch (error) {
    console.error(error);
    const httpError = getServerErrorFromUnknown(error);
    return res.status(httpError.statusCode).json({ message: httpError.message });
  }
};

export default handler;
