import { describe, expect, it } from "vitest";
import {
  formatResponseWithoutBookingField,
  getResponsesWithoutBookingField,
} from "./getResponsesWithoutBookingField";

describe("getResponsesWithoutBookingField", () => {
  it("returns answers to questions that are no longer booking fields", () => {
    const responses = { company: "Acme Inc", "team-size": ["1-10"], newsletter: true, notes: "Hi" };

    expect(getResponsesWithoutBookingField(responses, [{ name: "notes" }])).toEqual([
      ["company", "Acme Inc"],
      ["team-size", ["1-10"]],
      ["newsletter", true],
    ]);
  });

  it("skips answers that still have a booking field", () => {
    const responses = { company: "Acme Inc" };

    expect(getResponsesWithoutBookingField(responses, [{ name: "company" }])).toEqual([]);
  });

  it("skips system fields even when the event type has no field for them", () => {
    const responses = {
      name: "Jane",
      email: "jane@example.com",
      guests: ["guest@example.com"],
      location: { value: "integrations:daily", optionValue: "" },
      notes: "Hi",
      rescheduleReason: "Clash",
      smsReminderNumber: "+15555550100",
      attendeePhoneNumber: "+15555550101",
      title: "Meeting",
    };

    expect(getResponsesWithoutBookingField(responses, [])).toEqual([]);
  });

  it("skips empty answers", () => {
    const responses = { company: "", newsletter: false, size: null };

    expect(getResponsesWithoutBookingField(responses, [])).toEqual([]);
  });

  it("skips empty lists", () => {
    const responses = { interests: [] };

    expect(getResponsesWithoutBookingField(responses, [])).toEqual([]);
  });
});

describe("formatResponseWithoutBookingField", () => {
  it("shows plain values and lists of plain values as String() does", () => {
    for (const response of ["Acme Inc", 42, true, ["a", "b"], [1, "b", false, null]]) {
      expect(formatResponseWithoutBookingField(response)).toBe(String(response));
    }
  });

  it("shows other values as JSON instead of throwing", () => {
    const toStringKey = JSON.parse('{"toString":"x"}');

    expect(formatResponseWithoutBookingField(toStringKey)).toBe('{"toString":"x"}');
    expect(formatResponseWithoutBookingField([toStringKey])).toBe('[{"toString":"x"}]');
    expect(formatResponseWithoutBookingField({ a: 1 })).toBe('{"a":1}');
    expect(formatResponseWithoutBookingField([["a"]])).toBe('[["a"]]');
  });
});
