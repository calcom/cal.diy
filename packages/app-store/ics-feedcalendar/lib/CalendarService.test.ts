import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BuildCalendarService from "./CalendarService";

vi.mock("@calcom/lib/crypto", () => ({
  symmetricDecrypt: () =>
    JSON.stringify({ urls: ["https://bad.example/feed.ics", "https://ok.example/feed.ics"] }),
}));

const feed = () => Promise.resolve("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR");

const listFeeds = () =>
  BuildCalendarService({ key: "encrypted" } as Parameters<typeof BuildCalendarService>[0]).listCalendars();

const stallUntilAborted = (signal: AbortSignal) =>
  new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)));

describe("ICS feed fetching", () => {
  beforeEach(() => {
    const realTimeout = AbortSignal.timeout.bind(AbortSignal);
    vi.spyOn(AbortSignal, "timeout").mockImplementation(() => realTimeout(20));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("skips an unreachable feed without logging its URL", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.includes("bad")) throw new TypeError(`Failed to parse URL from ${url}?token=SECRET`);
      return { text: feed };
    });

    const calendars = await listFeeds();

    expect(calendars.map((calendar) => calendar.externalId)).toEqual(["https://ok.example/feed.ics"]);
    expect(log).toHaveBeenCalled();
    expect(log.mock.calls.flat().join(" ")).not.toContain("SECRET");
  });

  it("fails when a feed never answers", async () => {
    vi.stubGlobal("fetch", async (url: string, { signal }: { signal: AbortSignal }) => {
      if (url.includes("bad")) return stallUntilAborted(signal);
      return { text: feed };
    });

    await expect(listFeeds()).rejects.toThrow(expect.objectContaining({ name: "TimeoutError" }));
    expect(AbortSignal.timeout).toHaveBeenCalledWith(15_000);
  });

  it("fails when a feed stalls while sending its body", async () => {
    vi.stubGlobal("fetch", async (url: string, { signal }: { signal: AbortSignal }) => ({
      text: () => {
        if (url.includes("bad")) return stallUntilAborted(signal);
        return feed();
      },
    }));

    await expect(listFeeds()).rejects.toThrow(expect.objectContaining({ name: "TimeoutError" }));
  });

  it("fails when a feed body is cut off", async () => {
    vi.stubGlobal("fetch", async (url: string) => ({
      text: () => {
        if (url.includes("bad")) return Promise.reject(new TypeError("terminated"));
        return feed();
      },
    }));

    await expect(listFeeds()).rejects.toThrow("terminated");
  });
});
