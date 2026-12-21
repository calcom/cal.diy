import { QualifiedHostsService } from "./qualified-hosts.service";

describe("QualifiedHostsService (API v2) - per-host duration", () => {
  it("preserves host duration for fixed, qualified round-robin, and fallback round-robin hosts", async () => {
    const service = new QualifiedHostsService();

    const result = await service.findQualifiedHostsWithDelegationCredentials({
      eventType: {
        schedulingType: "ROUND_ROBIN",
        hosts: [
          { isFixed: true, groupId: null, duration: 60, user: { id: 1, email: "fixed@example.com" } },
          { isFixed: false, groupId: "g1", duration: 45, user: { id: 2, email: "rr1@example.com" } },
          { isFixed: false, groupId: "g2", duration: null, user: { id: 3, email: "rr2@example.com" } },
        ],
      },
      routedTeamMemberIds: [2],
    });

    expect(result.fixedHosts.map((h) => h.duration)).toEqual([60]);
    expect(result.qualifiedRRHosts.map((h) => h.duration)).toEqual([45]);
    expect(result.allFallbackRRHosts.map((h) => h.duration)).toEqual([45, null]);
  });
});
