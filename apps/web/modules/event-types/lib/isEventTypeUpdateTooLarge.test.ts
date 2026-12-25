import superjson from "superjson";
import { describe, expect, it } from "vitest";
import { EVENT_TYPE_UPDATE_MAX_BYTES, isEventTypeUpdateTooLarge } from "./isEventTypeUpdateTooLarge";

const byteSize = (value: unknown) => new Blob([JSON.stringify(value)]).size;

/** An update whose superjson request is exactly `bytes` long. */
function updateOfSize(bytes: number) {
  const emptySize = byteSize(superjson.serialize({ id: 1, description: "" }));
  return { id: 1, description: "a".repeat(bytes - emptySize) };
}

describe("isEventTypeUpdateTooLarge", () => {
  it("accepts an update at the limit and rejects one a byte over it", () => {
    expect(isEventTypeUpdateTooLarge(updateOfSize(EVENT_TYPE_UPDATE_MAX_BYTES))).toBe(false);
    expect(isEventTypeUpdateTooLarge(updateOfSize(EVENT_TYPE_UPDATE_MAX_BYTES + 1))).toBe(true);
  });

  it("counts the metadata superjson adds for dates", () => {
    const update = {
      id: 1,
      description: "",
      multiplePrivateLinks: Array.from({ length: 500 }, (_, i) => ({
        link: `link-${i}`,
        expiresAt: new Date("2030-01-01T00:00:00.000Z"),
      })),
    };
    update.description = "a".repeat(EVENT_TYPE_UPDATE_MAX_BYTES - byteSize(update));

    expect(byteSize(update)).toBe(EVENT_TYPE_UPDATE_MAX_BYTES);
    // More than the headroom, so the server would reject this request.
    expect(byteSize(superjson.serialize(update))).toBeGreaterThan(4 * 1024 * 1024);
    expect(isEventTypeUpdateTooLarge(update)).toBe(true);
  });

  it("counts bytes, not characters", () => {
    const update = { id: 1, description: "é".repeat(EVENT_TYPE_UPDATE_MAX_BYTES / 2) };

    expect(JSON.stringify(update).length).toBeLessThan(EVENT_TYPE_UPDATE_MAX_BYTES);
    expect(isEventTypeUpdateTooLarge(update)).toBe(true);
  });
});
