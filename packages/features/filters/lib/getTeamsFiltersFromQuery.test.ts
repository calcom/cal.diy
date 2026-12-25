import { describe, expect, it } from "vitest";
import { getTeamsFiltersFromQuery } from "./getTeamsFiltersFromQuery";

describe("getTeamsFiltersFromQuery", () => {
  it("parses comma-separated teamIds", () => {
    expect(getTeamsFiltersFromQuery({ teamIds: "1,2" })).toEqual({ teamIds: [1, 2] });
  });

  it("parses repeated teamIds params, which arrive as an array of strings", () => {
    expect(getTeamsFiltersFromQuery({ teamIds: ["1", "2"] })).toEqual({ teamIds: [1, 2] });
  });

  it("parses mixed comma-separated and repeated teamIds params", () => {
    expect(getTeamsFiltersFromQuery({ teamIds: ["1,2", "3"] })).toEqual({ teamIds: [1, 2, 3] });
  });

  it("parses repeated userIds params", () => {
    expect(getTeamsFiltersFromQuery({ userIds: ["1", "2"] })).toEqual({ userIds: [1, 2] });
  });

  it("still parses a single teamId", () => {
    expect(getTeamsFiltersFromQuery({ teamIds: "1" })).toEqual({ teamIds: [1] });
  });

  it("returns undefined when no filters are present", () => {
    expect(getTeamsFiltersFromQuery({})).toBeUndefined();
  });
});
