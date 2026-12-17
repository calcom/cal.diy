import { DEFAULT_GROUP_ID } from "@calcom/lib/constants";

export function groupHostsByGroupId<T extends { groupId?: string | null }>({
  hosts,
  hostGroups,
}: {
  hosts: T[];
  hostGroups?: { id: string }[];
}): Record<string, T[]> {
  // The default bucket always exists so hosts without a group (or whose group was deleted) are pooled, not dropped.
  const groups: Record<string, T[]> = { [DEFAULT_GROUP_ID]: [] };

  hostGroups?.forEach((group) => {
    groups[group.id] = [];
  });

  hosts.forEach((host) => {
    const groupId = host.groupId && groups[host.groupId] ? host.groupId : DEFAULT_GROUP_ID;
    groups[groupId].push(host);
  });

  return groups;
}

export function getHostsFromOtherGroups<T extends { groupId?: string | null }>(
  hosts: readonly T[],
  groupId: string | null
): T[] {
  return hosts.filter(
    (host) => (groupId && (!host.groupId || host.groupId !== groupId)) || (!groupId && host.groupId)
  );
}

export function sortHosts(
  hostA: { priority: number | null; weight: number | null },
  hostB: { priority: number | null; weight: number | null },
  isRRWeightsEnabled: boolean
) {
  const weightA = hostA.weight ?? 100;
  const priorityA = hostA.priority ?? 2;
  const weightB = hostB.weight ?? 100;
  const priorityB = hostB.priority ?? 2;

  if (isRRWeightsEnabled) {
    if (weightA === weightB) {
      return priorityB - priorityA;
    } else {
      return weightB - weightA;
    }
  } else {
    return priorityB - priorityA;
  }
}
