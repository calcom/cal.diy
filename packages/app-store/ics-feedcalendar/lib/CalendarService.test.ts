import { afterEach, describe, expect, it, vi } from "vitest";
import BuildCalendarService from "./CalendarService";

vi.mock("@calcom/lib/crypto", () => ({
  symmetricDecrypt: () =>
    JSON.stringify({ urls: ["https://stalled.example/feed.ics", "https://ok.example/feed.ics"] }),
}));

describe("ICSFeedCalendarService.fetchCalendars", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("skips a feed that stalls while sending its body and keeps the others", async () => {
    const realTimeout = AbortSignal.timeout.bind(AbortSignal);
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => realTimeout(20));
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", async (url: string, { signal }: { signal: AbortSignal }) => ({
      text: () =>
        url.includes("stalled")
          ? new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)))
          : Promise.resolve("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR"),
    }));
    const service = BuildCalendarService({ key: "encrypted" } as Parameters<typeof BuildCalendarService>[0]);

    const calendars = await (
      service as unknown as { fetchCalendars: () => Promise<{ url: string }[]> }
    ).fetchCalendars();

    expect(calendars.map((calendar) => calendar.url)).toEqual(["https://ok.example/feed.ics"]);
    expect(timeoutSpy).toHaveBeenCalledWith(10_000);
  });
});
