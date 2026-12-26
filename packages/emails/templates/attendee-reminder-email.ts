import type { CalendarEvent, Person } from "@calcom/types/Calendar";
import renderEmail from "../src/renderEmail";
import AttendeeScheduledEmail from "./attendee-scheduled-email";

export default class AttendeeReminderEmail extends AttendeeScheduledEmail {
  constructor(calEvent: CalendarEvent, attendee: Person) {
    super(calEvent, attendee);
    this.name = "SEND_BOOKING_REMINDER";
  }

  protected async getNodeMailerPayload(): Promise<Record<string, unknown>> {
    const payload = await super.getNodeMailerPayload();

    return {
      ...payload,
      subject: this.attendee.language.translate("reminder_email", {
        eventType: this.calEvent.title,
        name: this.calEvent.organizer.name,
        date: this.getFormattedDate(),
      }),
    };
  }

  protected getTextBody(): string {
    return super.getTextBody("reminder");
  }

  async getHtml(calEvent: CalendarEvent, attendee: Person) {
    return await renderEmail("AttendeeReminderEmail", {
      calEvent,
      attendee,
    });
  }
}
