import { EventTypeMetaDataSchema } from "@calcom/prisma/zod-utils";

const MS_PER_MINUTE = 60 * 1000;

/**
 * For event types that offer several durations, returns the duration (in minutes) the booking was made with,
 * so the reschedule page can preselect it instead of falling back to the event type's default length.
 */
export function getBookedDurationForReschedule({
  startTime,
  endTime,
  eventTypeMetadata,
}: {
  startTime: Date;
  endTime: Date;
  eventTypeMetadata: unknown;
}): number | null {
  const parsedMetadata = EventTypeMetaDataSchema.safeParse(eventTypeMetadata);
  const durations = parsedMetadata.success ? parsedMetadata.data?.multipleDuration : undefined;
  if (!durations?.length) return null;

  const bookedDuration = Math.round((endTime.getTime() - startTime.getTime()) / MS_PER_MINUTE);
  if (!durations.includes(bookedDuration)) return null;

  return bookedDuration;
}
