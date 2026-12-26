import { AttendeeScheduledEmail } from "./AttendeeScheduledEmail";

export const AttendeeReminderEmail = (props: React.ComponentProps<typeof AttendeeScheduledEmail>) => (
  <AttendeeScheduledEmail title="reminder" headerType="calendarCircle" subject="reminder_email" {...props} />
);
