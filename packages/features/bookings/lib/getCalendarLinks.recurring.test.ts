import type { TFunction } from "i18next";
import { Frequency } from "rrule";
import { describe, expect, it } from "vitest";
import { CalendarLinkType, getCalendarLinks } from "./getCalendarLinks";

const t = ((key: string) => key) as TFunction;

// Weekly at 13:00 Europe/London. The UK clocks change on 28 Mar 2027, so the last one is 12:00 UTC.
const bookedStartTimes = [
  "2027-03-12T13:00:00.000Z",
  "2027-03-19T13:00:00.000Z",
  "2027-03-26T13:00:00.000Z",
  "2027-04-02T12:00:00.000Z",
];

const booking = {
  startTime: new Date(bookedStartTimes[0]),
  endTime: new Date("2027-03-12T13:30:00.000Z"),
  location: null,
  title: "Weekly sync",
  responses: { name: "Test Attendee" },
  metadata: {},
};

const eventType = {
  recurringEvent: { freq: Frequency.WEEKLY, interval: 1, count: 12 },
  description: "Weekly sync description",
  eventName: null,
  isDynamic: false,
  length: 30,
  team: null,
  users: [{ name: "Test User" }],
  title: "Weekly sync",
};

const videoUrlFor = (startTime: string) => `https://cal.example/video/${startTime.slice(0, 10)}`;

const toOccurrence = (startTime: string, minutes = 30) => ({
  startTime,
  endTime: new Date(Date.parse(startTime) + minutes * 60_000),
  videoCallUrl: videoUrlFor(startTime),
});

const getLinks = (
  recurringBookings?: ReturnType<typeof toOccurrence>[],
  bookingOverrides?: Partial<typeof booking>,
  recurringEvent = eventType.recurringEvent
): { googleParams: URLSearchParams; icsContent: string } => {
  const links = getCalendarLinks({
    booking: { ...booking, ...bookingOverrides },
    eventType: { ...eventType, recurringEvent },
    recurringBookings,
    t,
  });
  const google = links.find((link) => link.id === CalendarLinkType.GOOGLE_CALENDAR)?.link ?? "";
  const ics = links.find((link) => link.id === CalendarLinkType.ICS)?.link ?? "";

  return {
    googleParams: new URL(google).searchParams,
    icsContent: decodeURIComponent(ics.replace("data:text/calendar,", "")),
  };
};

const getIcsStartTimes = (icsContent: string): string[] =>
  Array.from(icsContent.matchAll(/^DTSTART:(\S+)/gm), (match) => match[1]);

describe("getCalendarLinks for recurring bookings", () => {
  it("uses the number of booked occurrences in the Google Calendar link, not the event type maximum", () => {
    const { googleParams } = getLinks(bookedStartTimes.map((time) => toOccurrence(time)));

    expect(googleParams.get("recur")).toContain("COUNT=4");
    expect(googleParams.get("recur")).toContain("FREQ=WEEKLY");
  });

  it("adds every booked occurrence to the ICS file at its booked time, including after a DST change", () => {
    const { icsContent } = getLinks(bookedStartTimes.map((time) => toOccurrence(time)));

    expect(getIcsStartTimes(icsContent)).toEqual([
      "20270312T130000Z",
      "20270319T130000Z",
      "20270326T130000Z",
      "20270402T120000Z",
    ]);
    expect(icsContent.match(/^DURATION:PT30M/gm)).toHaveLength(4);
    expect(icsContent.match(/BEGIN:VCALENDAR/g)).toHaveLength(1);
  });

  it("gives every occurrence in the ICS file its own UID", () => {
    const { icsContent } = getLinks(bookedStartTimes.map((time) => toOccurrence(time)));
    const uids = Array.from(icsContent.matchAll(/^UID:(\S+)/gm), (match) => match[1]);

    expect(new Set(uids).size).toBe(4);
  });

  it("gives every occurrence in the ICS file its own video link and duration", () => {
    const { icsContent } = getLinks([
      toOccurrence(bookedStartTimes[0]),
      toOccurrence(bookedStartTimes[1], 60),
    ]);
    const unfolded = icsContent.replace(/\r?\n[ \t]/g, "");

    expect(Array.from(unfolded.matchAll(/^LOCATION:(\S+)/gm), (match) => match[1])).toEqual([
      videoUrlFor(bookedStartTimes[0]),
      videoUrlFor(bookedStartTimes[1]),
    ]);
    expect(Array.from(unfolded.matchAll(/^DURATION:(\S+)/gm), (match) => match[1])).toEqual([
      "PT30M",
      "PT60M",
    ]);
  });

  it("keeps the last occurrence in the Google Calendar link when an earlier one was cancelled", () => {
    const { googleParams } = getLinks(
      [bookedStartTimes[0], bookedStartTimes[2], bookedStartTimes[3]].map((time) => toOccurrence(time))
    );

    expect(googleParams.get("recur")).toContain("COUNT=4");
  });

  it("does not add extra meetings to the Google Calendar link for an hourly event", () => {
    const { googleParams } = getLinks(
      ["2027-03-12T13:00:00.000Z", "2027-03-12T14:00:00.000Z"].map((time) => toOccurrence(time)),
      undefined,
      { freq: Frequency.HOURLY, interval: 1, count: 12 }
    );

    expect(googleParams.get("recur")).toContain("COUNT=2");
  });

  it("leaves a cancelled occurrence out of the ICS file", () => {
    const { icsContent } = getLinks(
      [bookedStartTimes[0], bookedStartTimes[2], bookedStartTimes[3]].map((time) => toOccurrence(time))
    );

    expect(getIcsStartTimes(icsContent)).toEqual([
      "20270312T130000Z",
      "20270326T130000Z",
      "20270402T120000Z",
    ]);
  });

  it("starts the series at its first occurrence when given unsorted times and a later booking", () => {
    const { googleParams, icsContent } = getLinks(
      bookedStartTimes.map((time) => toOccurrence(time)).reverse(),
      {
        startTime: new Date(bookedStartTimes[1]),
        endTime: new Date("2027-03-19T13:30:00.000Z"),
      }
    );

    expect(googleParams.get("dates")).toBe("20270312T130000Z/20270312T133000Z");
    expect(googleParams.get("location")).toBe(videoUrlFor(bookedStartTimes[0]));
    expect(getIcsStartTimes(icsContent)[0]).toBe("20270312T130000Z");
  });

  it.each([
    ["no occurrences are passed", undefined],
    ["only one occurrence is booked", [toOccurrence(bookedStartTimes[0])]],
  ])("adds a single meeting when %s", (_, occurrences) => {
    const { googleParams, icsContent } = getLinks(occurrences);

    expect(googleParams.has("recur")).toBe(false);
    expect(getIcsStartTimes(icsContent)).toEqual(["20270312T130000Z"]);
  });
});
