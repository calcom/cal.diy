import { DEFAULT_GROUP_ID } from "@calcom/lib/constants";
import { describe, expect, it } from "vitest";
import { groupHostsByGroupId } from "./hostGroupUtils";

describe("groupHostsByGroupId", () => {
  it("pools every host in the default group when there are no groups", () => {
    const hosts = [{ id: 1 }, { id: 2, groupId: "gone" }];

    expect(groupHostsByGroupId({ hosts, hostGroups: [] })).toEqual({ [DEFAULT_GROUP_ID]: hosts });
  });

  it("keeps ungrouped hosts in the default group when groups exist", () => {
    const grouped = { id: 1, groupId: "a" };
    const ungrouped = { id: 2, groupId: null };
    const orphaned = { id: 3, groupId: "deleted" };

    expect(
      groupHostsByGroupId({ hosts: [grouped, ungrouped, orphaned], hostGroups: [{ id: "a" }, { id: "b" }] })
    ).toEqual({ a: [grouped], b: [], [DEFAULT_GROUP_ID]: [ungrouped, orphaned] });
  });
});
