/**
 * The collaborators are mocked because their modules pull in workspace packages (prisma, platform-libraries)
 * that cannot be resolved in the Jest unit-test environment; only the OAuth error handling is under test.
 */
jest.mock("@/modules/stripe/stripe.service", () => ({ StripeService: class {} }));
jest.mock("@/modules/tokens/tokens.repository", () => ({ TokensRepository: class {} }));
jest.mock("@/modules/auth/guards/api-auth/api-auth.guard", () => ({ ApiAuthGuard: class {} }));
jest.mock("@/modules/auth/decorators/get-user/get-user.decorator", () => ({
  GetUser: () => () => undefined,
}));

import type { HttpService } from "@nestjs/axios";
import type { ConfigService } from "@nestjs/config";
import { StripeController } from "./stripe.controller";
import type { StripeService } from "@/modules/stripe/stripe.service";
import type { TokensRepository } from "@/modules/tokens/tokens.repository";

describe("StripeController", () => {
  const onErrorReturnTo = "https://app.example.com/apps/failed";
  const state = JSON.stringify({ accessToken: "access-token", onErrorReturnTo });
  const saveStripeAccount = jest.fn();
  let controller: StripeController;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    saveStripeAccount.mockReset();
    consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    controller = new StripeController(
      { saveStripeAccount } as unknown as StripeService,
      { getAccessTokenOwnerId: jest.fn().mockResolvedValue(1) } as unknown as TokensRepository,
      {} as HttpService,
      {} as ConfigService
    );
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe("save", () => {
    it("logs the OAuth error as an encoded query string and redirects to onErrorReturnTo", async () => {
      const result = await controller.save(state, "code", "invalid_scope", "Scope a&b is invalid");

      expect(result).toEqual({ url: onErrorReturnTo });
      expect(saveStripeAccount).not.toHaveBeenCalled();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "error=invalid_scope&error_description=Scope+a%26b+is+invalid"
      );
    });

    it("keeps an empty error_description instead of the string 'undefined' when Stripe omits it", async () => {
      const result = await controller.save(state, "code", "invalid_request", undefined);

      expect(result).toEqual({ url: onErrorReturnTo });
      expect(consoleErrorSpy).toHaveBeenCalledWith("error=invalid_request&error_description=");
    });
  });
});
