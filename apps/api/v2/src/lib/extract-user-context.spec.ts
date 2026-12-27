import { extractUserContext } from "./extract-user-context";

describe("extractUserContext", () => {
  it("returns an empty context when no user, organization, or team is present", () => {
    expect(extractUserContext({})).toEqual({});
  });

  it("extracts user fields including organizationId from the first profile", () => {
    expect(
      extractUserContext({
        user: {
          id: 42,
          email: "user@example.com",
          profiles: [{ organizationId: 100 }],
        },
      })
    ).toEqual({
      userId: "42",
      userEmail: "user@example.com",
      userOrgId: "100",
    });
  });

  it("omits userOrgId when the user has no profile organizationId", () => {
    expect(
      extractUserContext({
        user: {
          id: 7,
          email: "solo@example.com",
          profiles: [],
        },
      })
    ).toEqual({
      userId: "7",
      userEmail: "solo@example.com",
    });
  });

  it("extracts organizationId and teamId when present and skips null or zero organizationId", () => {
    expect(extractUserContext({ organizationId: 99, team: { id: 55 } })).toEqual({
      organizationId: "99",
      teamId: "55",
    });
    expect(extractUserContext({ organizationId: null })).toEqual({});
    expect(extractUserContext({ organizationId: 0 })).toEqual({});
  });

  it("extracts all context fields together", () => {
    expect(
      extractUserContext({
        user: {
          id: 1,
          email: "admin@example.com",
          profiles: [{ organizationId: 10 }],
        },
        organizationId: 20,
        team: { id: 30 },
      })
    ).toEqual({
      userId: "1",
      userEmail: "admin@example.com",
      userOrgId: "10",
      organizationId: "20",
      teamId: "30",
    });
  });

  it("ignores malformed non-object or incomplete context properties", () => {
    expect(
      extractUserContext({
        user: "invalid",
        organizationId: "20",
        team: null,
      })
    ).toEqual({});
    expect(
      extractUserContext({
        user: { id: null, email: 123, profiles: [null] },
        team: {},
      })
    ).toEqual({});
    expect(
      extractUserContext({
        user: { id: Object.create(null), profiles: [{ organizationId: Object.create(null) }] },
        team: { id: Object.create(null) },
      })
    ).toEqual({});
  });
});
