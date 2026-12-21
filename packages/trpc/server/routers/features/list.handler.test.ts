import type { FeatureDto } from "@calcom/lib/dto/FeatureDto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const findAll = vi.fn();
const deprecatedGetAllFeatures = vi.fn();

vi.mock("@calcom/features/di/containers/FeatureRepository", () => ({
  getFeatureRepository: () => ({ findAll }),
}));

vi.mock("@calcom/features/di/containers/FeaturesRepository", () => ({
  getFeaturesRepository: () => ({ getAllFeatures: deprecatedGetAllFeatures }),
}));

import { listHandler } from "./list.handler";

const buildFeature = (overrides: Partial<FeatureDto>): FeatureDto => ({
  slug: "insights",
  enabled: false,
  description: null,
  type: "OPERATIONAL",
  stale: false,
  lastUsedAt: null,
  createdAt: null,
  updatedAt: null,
  updatedBy: null,
  ...overrides,
});

describe("features.list handler", () => {
  beforeEach(() => {
    findAll.mockReset();
    deprecatedGetAllFeatures.mockReset();
  });

  it("returns the flags from the repository whose cache toggleFeatureFlag invalidates", async () => {
    const flags = [buildFeature({ slug: "insights", enabled: true })];
    findAll.mockResolvedValue(flags);

    await expect(listHandler()).resolves.toEqual(flags);
    expect(findAll).toHaveBeenCalledTimes(1);
  });

  it("does not read the deprecated repository's in-memory cache", async () => {
    findAll.mockResolvedValue([]);

    await listHandler();

    expect(deprecatedGetAllFeatures).not.toHaveBeenCalled();
  });

  it("shows a flag's new value on the next read after it is toggled", async () => {
    findAll
      .mockResolvedValueOnce([buildFeature({ slug: "insights", enabled: false })])
      .mockResolvedValueOnce([buildFeature({ slug: "insights", enabled: true })]);

    const before = await listHandler();
    const after = await listHandler();

    expect(before[0].enabled).toBe(false);
    expect(after[0].enabled).toBe(true);
  });
});
