export type HostWithOptionalDuration = {
  duration?: number | null;
};

/**
 * Returns the host's duration override when set, otherwise falls back to the event default.
 */
export function resolveHostDuration(
  hostDuration: number | null | undefined,
  defaultDuration: number
): number {
  return hostDuration ?? defaultDuration;
}

export function hasPerHostDurationOverride(hosts: HostWithOptionalDuration[] | undefined): boolean {
  return Boolean(hosts?.some((host) => host.duration !== null && host.duration !== undefined));
}

/**
 * Computes the single meeting duration for a set of assigned hosts (collective,
 * multi-group round-robin, or hybrid fixed + round-robin).
 * Returns the default duration when no hosts are provided or none have an override.
 */
export function resolveAssignedHostsDuration(
  assignedHosts: HostWithOptionalDuration[],
  defaultDuration: number
): number {
  if (assignedHosts.length === 0) {
    return defaultDuration;
  }

  return Math.max(...assignedHosts.map((host) => resolveHostDuration(host.duration, defaultDuration)));
}
