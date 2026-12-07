/**
 * AIM: email delivery through the Gmail API, plus the "cal users only" recipient guard.
 *
 * Why the Gmail API and not SMTP: the production droplet is on DigitalOcean, which blocks outbound
 * SMTP (25/465/587) to every host, Gmail included. HTTPS (443) is open, so mail is sent as a real
 * Google Workspace mailbox (AIM_GMAIL_SENDER, e.g. support@annuitygator.com) by POSTing the raw MIME
 * message to `gmail.users.messages.send`.
 *
 * Auth: the same domain-wide-delegation service account cal already uses for calendars
 * (cal-dwd-calendar@...), with the `gmail.send` scope added to its DWD client in the Annuity Gator
 * admin console on 2026-12-07. The key file is mounted read-only into the container and its path
 * given in AIM_GMAIL_SA_KEY_FILE. The JWT assertion is signed with node:crypto, so no new dependency.
 *
 * Why the recipient guard: in this deployment cal emails go to advisors and staff only. Prospects get
 * their confirmation, reminder and cancellation emails from Keap (driven by LDS), so a cal email to a
 * prospect would be a duplicate with different wording. Instead of disabling attendee emails template
 * by template (and missing the next one cal adds), every outgoing email is filtered here: any address
 * that is not the email of a cal User is dropped, and an email left with no recipient is not sent.
 */
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";

import { prisma } from "@calcom/prisma";

const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

type ServiceAccountKey = { client_email: string; private_key: string };

let cachedToken: { value: string; expiresAt: number } | null = null;

export function isAimGmailApiEnabled(): boolean {
  return Boolean(process.env.AIM_GMAIL_SENDER && process.env.AIM_GMAIL_SA_KEY_FILE);
}

function base64Url(input: Buffer | string): string {
  const bytes = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return bytes.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function getAccessToken(): Promise<string> {
  // Tokens live one hour; refresh a minute early so a send never races the expiry.
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;

  const keyFile = process.env.AIM_GMAIL_SA_KEY_FILE as string;
  const key = JSON.parse(readFileSync(keyFile, "utf8")) as ServiceAccountKey;
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64Url(
    JSON.stringify({
      iss: key.client_email,
      sub: process.env.AIM_GMAIL_SENDER,
      scope: GMAIL_SEND_SCOPE,
      aud: TOKEN_URL,
      iat: now,
      exp: now + 3600,
    })
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const assertion = `${header}.${claims}.${base64Url(signer.sign(key.private_key))}`;

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const body = (await response.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!response.ok || !body.access_token) {
    throw new Error(`Gmail API token request failed for ${process.env.AIM_GMAIL_SENDER}: ${body.error ?? response.status}`);
  }
  cachedToken = { value: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return cachedToken.value;
}

/** Builds the MIME message with nodemailer (attachments, ICS, HTML) and hands it to the Gmail API. */
export async function sendViaGmailApi(payload: Record<string, unknown>): Promise<{ id?: string }> {
  const { createTransport } = await import("nodemailer");
  const composed = await createTransport({ streamTransport: true, buffer: true }).sendMail(payload);
  const raw = base64Url(composed.message as Buffer);

  const sender = encodeURIComponent(process.env.AIM_GMAIL_SENDER as string);
  const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/${sender}/messages/send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await getAccessToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw }),
  });
  if (!response.ok) {
    throw new Error(`Gmail API send failed (${response.status}): ${await response.text()}`);
  }
  return (await response.json()) as { id?: string };
}

type AddressField = string | { address?: string; name?: string } | Array<string | { address?: string }>;

function extractAddresses(field: AddressField | undefined): string[] {
  if (!field) return [];
  const items = Array.isArray(field) ? field : [field];
  const addresses: string[] = [];
  for (const item of items) {
    if (typeof item === "string") {
      // "Name <a@b.com>, c@d.com" → each bare address
      for (const part of item.split(",")) {
        const match = part.match(/<([^>]+)>/);
        const address = (match ? match[1] : part).trim();
        if (address) addresses.push(address);
      }
    } else if (item?.address) {
      addresses.push(item.address.trim());
    }
  }
  return addresses;
}

/**
 * Drops every to/cc/bcc address that is not a cal User's email (see the file header for why).
 * Returns the payload with only allowed recipients, or null when nobody is left to send to.
 */
export async function keepOnlyCalUserRecipients(
  payload: Record<string, unknown>
): Promise<{ payload: Record<string, unknown> | null; dropped: string[] }> {
  const fields = ["to", "cc", "bcc"] as const;
  const all = fields.flatMap((field) => extractAddresses(payload[field] as AddressField | undefined));
  if (all.length === 0) return { payload: null, dropped: [] };

  const users = await prisma.user.findMany({
    where: { email: { in: all, mode: "insensitive" } },
    select: { email: true },
  });
  const allowed = new Set(users.map((user) => user.email.toLowerCase()));

  const dropped: string[] = [];
  const filtered: Record<string, unknown> = { ...payload };
  for (const field of fields) {
    const kept = extractAddresses(payload[field] as AddressField | undefined).filter((address) => {
      const ok = allowed.has(address.toLowerCase());
      if (!ok) dropped.push(address);
      return ok;
    });
    if (kept.length) filtered[field] = kept.join(",");
    else delete filtered[field];
  }

  if (!filtered.to && !filtered.cc && !filtered.bcc) return { payload: null, dropped };
  return { payload: filtered, dropped };
}
