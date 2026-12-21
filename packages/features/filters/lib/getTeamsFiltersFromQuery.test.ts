import { describe, expect, it } from "vitest";
import { filterQuerySchema, getTeamsFiltersFromQuery } from "./getTeamsFiltersFromQuery";

describe("getTeamsFiltersFromQuery", () => {
  it.each(["teamIds", "userIds"] as const)("parses repeated %s like a comma-separated list", (key) => {
    const repeated = getTeamsFiltersFromQuery({ [key]: ["2", "1"] });
    expect(repeated?.[key]).toEqual([1, 2]);
    expect(repeated).toEqual(getTeamsFiltersFromQuery({ [key]: "2,1" }));
  });

  it("keeps numeric IDs and profile IDs intact", () => {
    expect(filterQuerySchema.parse({ teamIds: [1, 2], userIds: 3, upIds: ["a", "b"] })).toEqual({
      teamIds: [1, 2],
      userIds: [3],
      upIds: ["a", "b"],
    });
  });

  it.each(["invalid", "", "9".repeat(310)])("rejects invalid or non-finite repeated IDs", (value) => {
    expect(filterQuerySchema.safeParse({ teamIds: ["1", value] }).success).toBe(false);
  });
});
