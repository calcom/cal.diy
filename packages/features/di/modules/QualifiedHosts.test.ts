import { describe, expect, it } from "vitest";
import { createContainer } from "../di";
import { DI_TOKENS } from "../tokens";
import { qualifiedHostsModule } from "./QualifiedHosts";

describe("qualifiedHostsModule - per-host duration", () => {
  it("preserves host duration for fixed, qualified round-robin, and fallback round-robin hosts", async () => {
    const container = createContainer();
    container.load(DI_TOKENS.QUALIFIED_HOSTS_SERVICE_MODULE, qualifiedHostsModule);
    const service = container.get<{
      findQualifiedHostsWithDelegationCredentials: (input: Record<string, unknown>) => Promise<{
        qualifiedRRHosts: {
          user: Record<string, unknown>;
          isFixed?: boolean;
          groupId?: string | null;
          duration?: number | null;
        }[];
        allFallbackRRHosts: {
          user: Record<string, unknown>;
          isFixed?: boolean;
          groupId?: string | null;
          duration?: number | null;
        }[];
        fixedHosts: {
          user: Record<string, unknown>;
          isFixed?: boolean;
          groupId?: string | null;
          duration?: number | null;
        }[];
      }>;
    }>(DI_TOKENS.QUALIFIED_HOSTS_SERVICE);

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
