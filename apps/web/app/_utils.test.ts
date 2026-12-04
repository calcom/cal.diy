import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue({ getAll: () => [] }),
  headers: vi.fn().mockResolvedValue(new Headers()),
}));

vi.mock("@calcom/features/auth/lib/getLocale", () => ({
  getLocale: vi.fn().mockResolvedValue("en"),
}));

vi.mock("@calcom/i18n/server", () => ({
  getTranslation: vi.fn().mockResolvedValue((key: string) => key),
}));

import { generateMeetingMetadata } from "./_utils";

describe("generateMeetingMetadata", () => {
  it("plumbs description, duration, and derived footer url into openGraph.images", async () => {
    const metadata = await generateMeetingMetadata(
      {
        title: "Kwill.io intro call",
        profile: { name: "Joshua Huckabee", image: "https://cal.kwill.io/api/avatar/test.png" },
        users: [{ name: "Joshua Huckabee", username: "josh" }],
        description: "<p>Thirty minutes to talk.</p>",
        duration: 30,
      },
      () => "Kwill.io intro call | Joshua Huckabee",
      () => "Kwill.io intro call",
      false,
      "https://cal.kwill.io",
      "/josh/kwill-intro"
    );

    const imageUrl = metadata.openGraph.images[0];
    const params = new URL(imageUrl).searchParams;
    expect(params.get("type")).toBe("meeting");
    expect(params.get("title")).toBe("Kwill.io intro call");
    expect(params.get("description")).toBe("Thirty minutes to talk.");
    expect(params.get("duration")).toBe("30");
    expect(params.get("url")).toBe("https://cal.kwill.io/josh/kwill-intro");
  });
});
