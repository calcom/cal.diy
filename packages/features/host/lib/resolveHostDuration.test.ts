import { describe, expect, it } from "vitest";
import {
  hasPerHostDurationOverride,
  resolveAssignedHostsDuration,
  resolveHostDuration,
  resolveMeetingDuration,
} from "./resolveHostDuration";

describe("resolveHostDuration", () => {
  it("returns the host duration override when non-null", () => {
    expect(resolveHostDuration(60, 30)).toBe(60);
    expect(resolveHostDuration(15, 30)).toBe(15);
  });

  it("falls back to default duration when null or undefined", () => {
    expect(resolveHostDuration(null, 30)).toBe(30);
    expect(resolveHostDuration(undefined, 30)).toBe(30);
  });
});

describe("hasPerHostDurationOverride", () => {
  it("returns false when hosts are undefined, empty, or all null/undefined", () => {
    expect(hasPerHostDurationOverride(undefined)).toBe(false);
    expect(hasPerHostDurationOverride([])).toBe(false);
    expect(hasPerHostDurationOverride([{ duration: null }, { duration: undefined }])).toBe(false);
  });

  it("returns true when at least one host has a non-null duration", () => {
    expect(hasPerHostDurationOverride([{ duration: null }, { duration: 45 }])).toBe(true);
    expect(hasPerHostDurationOverride([{ duration: 60 }])).toBe(true);
  });
});

describe("resolveAssignedHostsDuration", () => {
  it("returns default duration when assigned hosts array is empty", () => {
    expect(resolveAssignedHostsDuration([], 30)).toBe(30);
  });

  it("returns default duration when all assigned hosts have null/undefined duration", () => {
    expect(resolveAssignedHostsDuration([{ duration: null }, { duration: undefined }], 30)).toBe(30);
  });

  it("returns the single host override for a single round-robin host", () => {
    expect(resolveAssignedHostsDuration([{ duration: 45 }], 30)).toBe(45);
  });

  it("returns the max effective duration across mixed collective or hybrid hosts", () => {
    expect(resolveAssignedHostsDuration([{ duration: 20 }, { duration: null }], 30)).toBe(30);
    expect(resolveAssignedHostsDuration([{ duration: 30 }, { duration: 60 }], 30)).toBe(60);
    expect(resolveAssignedHostsDuration([{ duration: null }, { duration: 90 }], 30)).toBe(90);
  });
});

describe("resolveMeetingDuration", () => {
  it("prefers explicit duration over host overrides and default", () => {
    expect(
      resolveMeetingDuration({
        defaultDuration: 30,
        assignedHosts: [{ duration: 60 }, { duration: 45 }],
        explicitDuration: 15,
      })
    ).toBe(15);
  });

  it("uses max assigned host duration when no explicit duration is given", () => {
    expect(
      resolveMeetingDuration({
        defaultDuration: 30,
        assignedHosts: [{ duration: null }, { duration: 60 }],
      })
    ).toBe(60);
  });

  it("falls back to default duration when hosts are omitted, empty, or all null", () => {
    expect(resolveMeetingDuration({ defaultDuration: 30 })).toBe(30);
    expect(resolveMeetingDuration({ defaultDuration: 30, assignedHosts: [] })).toBe(30);
    expect(
      resolveMeetingDuration({
        defaultDuration: 30,
        assignedHosts: [{ duration: null }, { duration: undefined }],
        explicitDuration: null,
      })
    ).toBe(30);
  });
});
