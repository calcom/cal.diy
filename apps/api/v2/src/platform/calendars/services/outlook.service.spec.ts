/**
 * The collaborators are mocked because their modules pull in workspace packages (prisma, platform-libraries)
 * that cannot be resolved in the Jest unit-test environment; only the redirect URL building is under test.
 */
jest.mock("@/platform/calendars/services/calendars.service", () => ({ CalendarsService: class {} }));
jest.mock("@/modules/credentials/credentials.repository", () => ({ CredentialsRepository: class {} }));
jest.mock("@/modules/selected-calendars/selected-calendars.repository", () => ({
  SelectedCalendarsRepository: class {},
}));
jest.mock("@/modules/tokens/tokens.service", () => ({ TokensService: class {} }));

import { OFFICE_365_CALENDAR, OFFICE_365_CALENDAR_ID } from "@calcom/platform-constants";
import type { ConfigService } from "@nestjs/config";
import { OutlookService } from "./outlook.service";
import type { CredentialsRepository } from "@/modules/credentials/credentials.repository";
import type { SelectedCalendarsRepository } from "@/modules/selected-calendars/selected-calendars.repository";
import type { TokensService } from "@/modules/tokens/tokens.service";
import type { CalendarsService } from "@/platform/calendars/services/calendars.service";

describe("OutlookService", () => {
  const apiUrl = "https://api.example.com/v2";
  const getAppKeys = jest.fn().mockResolvedValue({ client_id: "client id+/=&?", client_secret: "secret" });
  let service: OutlookService;

  beforeEach(() => {
    getAppKeys.mockClear();
    service = new OutlookService(
      { get: jest.fn().mockReturnValue(apiUrl) } as unknown as ConfigService,
      { getAppKeys } as unknown as CalendarsService,
      {} as CredentialsRepository,
      {} as TokensService,
      {} as SelectedCalendarsRepository
    );
  });

  describe("getCalendarRedirectUrl", () => {
    it("builds the Microsoft authorize URL with every OAuth parameter decoding to its original value", async () => {
      const origin = "https://app.example.com";
      const redir = "https://app.example.com/settings?tab=calendars&q=a b+c (x)!~*'";

      const url = new URL(await service.getCalendarRedirectUrl("access-token", origin, redir, true));

      expect(getAppKeys).toHaveBeenCalledWith(OFFICE_365_CALENDAR_ID);
      expect(`${url.origin}${url.pathname}`).toBe(
        "https://login.microsoftonline.com/common/oauth2/v2.0/authorize"
      );
      expect([...url.searchParams.keys()]).toEqual([
        "response_type",
        "scope",
        "client_id",
        "prompt",
        "redirect_uri",
        "state",
      ]);
      expect(url.searchParams.get("response_type")).toBe("code");
      expect(url.searchParams.get("scope")).toBe(
        "User.Read Calendars.Read Calendars.ReadWrite offline_access"
      );
      expect(url.searchParams.get("client_id")).toBe("client id+/=&?");
      expect(url.searchParams.get("prompt")).toBe("select_account");
      expect(url.searchParams.get("redirect_uri")).toBe(`${apiUrl}/calendars/${OFFICE_365_CALENDAR}/save`);
      expect(JSON.parse(url.searchParams.get("state") ?? "")).toEqual({
        accessToken: "access-token",
        origin,
        redir,
        isDryRun: true,
      });
    });

    it("percent-encodes reserved characters so values cannot leak into other parameters", async () => {
      const url = await service.getCalendarRedirectUrl("token&prompt=none", "https://app.example.com");
      const query = url.split("?")[1];

      expect(query).toContain("client_id=client+id%2B%2F%3D%26%3F");
      expect(query.match(/(^|&)prompt=/g)).toHaveLength(1);
      expect(new URLSearchParams(query).getAll("prompt")).toEqual(["select_account"]);
    });

    it("omits undefined optional state fields instead of serialising them", async () => {
      const url = new URL(await service.getCalendarRedirectUrl("access-token", "https://app.example.com"));

      expect(JSON.parse(url.searchParams.get("state") ?? "")).toEqual({
        accessToken: "access-token",
        origin: "https://app.example.com",
      });
    });
  });
});
