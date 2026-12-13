import { DECORATORS } from "@nestjs/swagger/dist/constants";
import { describe, expect, it } from "vitest";
import * as bookingFields from "./booking-fields.output";

describe("booking field OpenAPI metadata", () => {
  for (const [name, model] of Object.entries(bookingFields)) {
    if (!name.endsWith("FieldOutput_2024_06_14")) continue;

    it(`documents the isDefault value of ${name}`, () => {
      const expected = name.endsWith("DefaultFieldOutput_2024_06_14");
      expect(
        Reflect.getMetadata(DECORATORS.API_MODEL_PROPERTIES, model.prototype, "isDefault")
      ).toMatchObject({
        type: Boolean,
        example: expected,
        default: expected,
        not: { enum: [!expected] },
      });
    });
  }

  it("documents the inherited email requirement as a boolean", () => {
    const email = bookingFields.EmailDefaultFieldOutput_2024_06_14.prototype;
    expect(Reflect.getMetadata(DECORATORS.API_MODEL_PROPERTIES, email, "required")).toMatchObject({
      type: Boolean,
    });
  });
});
