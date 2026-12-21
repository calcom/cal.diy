import { getFeatureRepository } from "@calcom/features/di/containers/FeatureRepository";
import type { FeatureDto } from "@calcom/lib/dto/FeatureDto";

// Read through the same cache that toggleFeatureFlag invalidates. The deprecated
// FeaturesRepository keeps its own 5-minute in-memory cache that the toggle never clears,
// so the admin list kept showing a flag's old value after it was changed.
export const listHandler = async (): Promise<FeatureDto[]> => {
  const featureRepository = getFeatureRepository();
  return featureRepository.findAll();
};
