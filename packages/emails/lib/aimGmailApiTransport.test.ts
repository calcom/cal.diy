import { beforeEach, describe, expect, it, vi } from "vitest";

const findMany = vi.fn();
vi.mock("@calcom/prisma", () => ({ prisma: { user: { findMany: (...args: unknown[]) => findMany(...args) } } }));

import { isAimGmailApiEnabled, keepOnlyCalUserRecipients } from "./aimGmailApiTransport";

describe("keepOnlyCalUserRecipients", () => {
  beforeEach(() => {
    findMany.mockReset();
  });

  it("keeps advisors and drops prospects in to/cc/bcc", async () => {
    findMany.mockResolvedValue([{ email: "advisor@annuitygator.com" }]);
    const { payload, dropped } = await keepOnlyCalUserRecipients({
      to: "Advisor Name <Advisor@AnnuityGator.com>, prospect@gmail.com",
      cc: "other-prospect@yahoo.com",
      subject: "New event",
    });
    expect(payload).toEqual({ to: "Advisor@AnnuityGator.com", subject: "New event" });
    expect(dropped).toEqual(["prospect@gmail.com", "other-prospect@yahoo.com"]);
  });

  it("returns null when only prospects are addressed (attendee emails)", async () => {
    findMany.mockResolvedValue([]);
    const { payload } = await keepOnlyCalUserRecipients({ to: "Jane Doe <jane@example.com>" });
    expect(payload).toBeNull();
  });

  it("accepts nodemailer address objects and arrays", async () => {
    findMany.mockResolvedValue([{ email: "staff@advisorinternetmarketing.com" }]);
    const { payload } = await keepOnlyCalUserRecipients({
      to: [{ address: "staff@advisorinternetmarketing.com", name: "Staff" }, "x@example.com"],
    });
    expect(payload).toEqual({ to: "staff@advisorinternetmarketing.com" });
  });

  it("returns null without touching the DB when there is no recipient", async () => {
    const { payload } = await keepOnlyCalUserRecipients({ subject: "x" });
    expect(payload).toBeNull();
    expect(findMany).not.toHaveBeenCalled();
  });
});

describe("isAimGmailApiEnabled", () => {
  it("needs both the sender and the key file", () => {
    vi.stubEnv("AIM_GMAIL_SENDER", "support@annuitygator.com");
    vi.stubEnv("AIM_GMAIL_SA_KEY_FILE", "");
    expect(isAimGmailApiEnabled()).toBe(false);
    vi.stubEnv("AIM_GMAIL_SA_KEY_FILE", "/run/secrets/cal-dwd-sa-key.json");
    expect(isAimGmailApiEnabled()).toBe(true);
    vi.unstubAllEnvs();
  });
});
