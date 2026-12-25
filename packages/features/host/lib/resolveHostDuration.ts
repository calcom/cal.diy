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

/**
 * Single source of truth for meeting length across slot generation and booking.
 * 1. Explicit booker-selected duration wins when provided.
 * 2. Otherwise, max(host.duration ?? defaultDuration) across assigned hosts.
 * 3. Falls back to defaultDuration when no hosts are provided or none have overrides.
 */
export function resolveMeetingDuration({
  defaultDuration,
  assignedHosts,
  explicitDuration,
}: {
  defaultDuration: number;
  assignedHosts?: HostWithOptionalDuration[];
  explicitDuration?: number | null;
}): number {
  if (explicitDuration !== null && explicitDuration !== undefined && explicitDuration > 0) {
    return explicitDuration;
  }

  if (!assignedHosts || assignedHosts.length === 0) {
    return defaultDuration;
  }

  return resolveAssignedHostsDuration(assignedHosts, defaultDuration);
}
