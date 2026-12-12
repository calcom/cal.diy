import superjson from "superjson";

// Keep in sync with the bodyParser sizeLimit in apps/web/pages/api/trpc/eventTypesHeavy/[trpc].ts (4mb),
// minus some headroom for the tRPC request envelope.
export const EVENT_TYPE_UPDATE_MAX_BYTES = 4 * 1024 * 1024 - 16 * 1024;

export function isEventTypeUpdateTooLarge(data: unknown): boolean {
  // The tRPC client sends superjson, which adds metadata for every Date and undefined value,
  // so the plain JSON size can be well below the size of the actual request.
  const body = JSON.stringify(superjson.serialize(data));
  return new Blob([body]).size > EVENT_TYPE_UPDATE_MAX_BYTES;
}
