import { TooltipProvider } from "@radix-ui/react-tooltip";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import * as React from "react";
import { FormProvider, useForm } from "react-hook-form";
import type { UseFormReturn } from "react-hook-form";
import { beforeEach, vi } from "vitest";

import { useRouterQuery } from "@calcom/lib/hooks/useRouterQuery";

import { FormBuilderField } from "./FormBuilderField";

vi.mock("@formkit/auto-animate/react", () => ({
  useAutoAnimate: () => [null],
}));

vi.mock("@calcom/lib/hooks/useRouterQuery", () => ({
  useRouterQuery: vi.fn().mockReturnValue({}),
}));

vi.mock("@calcom/features/bookings/Booker/store", () => ({
  useBookerStore: vi.fn().mockReturnValue(undefined),
}));

vi.mock("@calcom/trpc/react", () => ({
  trpc: {
    viewer: {
      public: {
        countryCode: {
          useQuery: vi.fn().mockReturnValue({ data: { countryCode: "US" } }),
        },
      },
    },
  },
}));

vi.mock("@calcom/web/components/phone-input", async () => {
  const actual = await vi.importActual<typeof import("@calcom/web/components/phone-input/PhoneInput")>(
    "@calcom/web/components/phone-input/PhoneInput"
  );
  return { default: actual.default };
});

const renderComponent = ({
  props: props,
  formDefaultValues,
}: {
  props: Parameters<typeof FormBuilderField>[0];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  formDefaultValues?: any;
}) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let formMethods: UseFormReturn<any> | undefined;
  const Wrapper = ({ children }: { children: React.ReactNode }) => {
    const form = useForm({
      defaultValues: formDefaultValues,
    });
    formMethods = form;
    return (
      <TooltipProvider>
        <FormProvider {...form}>{children}</FormProvider>
      </TooltipProvider>
    );
  };
  render(<FormBuilderField {...props} />, { wrapper: Wrapper });
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  return { formMethods: formMethods! };
};

describe("FormBuilderField", () => {
  beforeEach(() => {
    vi.mocked(useRouterQuery).mockReturnValue({});
  });

  it("verify a text type input field", () => {
    const { formMethods } = renderComponent({
      props: {
        field: {
          name: "textInput1",
          type: "text",
          label: "Text Input 1",
          placeholder: "Enter text",
        },
        readOnly: false,
        className: "",
      },
      formDefaultValues: {},
    });
    expect(component.getFieldInput({ label: "Text Input 1" }).value).toEqual("");
    component.fillFieldInput({ label: "Text Input 1", value: "test" });
    expectScenario.toHaveFieldValue({
      label: "Text Input 1",
      identifier: "textInput1",
      value: "test",
      formMethods,
    });
  });

  it("disables a prefilled field when values are populated asynchronously via form.reset()", () => {
    vi.mocked(useRouterQuery).mockReturnValue({
      customerCode: "CUST-123",
    });

    const { formMethods } = renderComponent({
      props: {
        field: {
          name: "customerCode",
          type: "text",
          label: "Customer Code",
          placeholder: "Enter code",
          disableOnPrefill: true,
        },
        readOnly: false,
        className: "",
      },
      formDefaultValues: {},
    });

    const input = component.getFieldInput({ label: "Customer Code" });
    expect(input.disabled).toBe(false);

    act(() => {
      formMethods.reset({
        responses: {
          customerCode: "CUST-123",
        },
      });
    });

    expect(component.getFieldInput({ label: "Customer Code" }).value).toEqual("CUST-123");
    expect(component.getFieldInput({ label: "Customer Code" }).disabled).toBe(true);
  });

  it("keeps a prefilled phone field disabled after PhoneInput mount sanitization", async () => {
    vi.mocked(useRouterQuery).mockReturnValue({
      customPhone: " 15551234567",
    });

    const { formMethods } = renderComponent({
      props: {
        field: {
          name: "customPhone",
          type: "phone",
          label: "Phone Number",
          disableOnPrefill: true,
        },
        readOnly: false,
        className: "",
      },
      formDefaultValues: {
        responses: {
          customPhone: "15551234567",
        },
      },
    });

    await waitFor(() => {
      const phoneInput = document.querySelector('input[name="customPhone"]') as HTMLInputElement | null;
      expect(phoneInput).not.toBeNull();
      expect(phoneInput?.disabled).toBe(true);
      expect(formMethods.getValues("responses.customPhone")).toEqual("+15551234567");
      expect(formMethods.formState.dirtyFields?.responses?.customPhone).toBeFalsy();
    });
  });
});

const component = {
  getFieldInput: ({ label }: { label: string }) =>
    screen.getByRole("textbox", { name: label }) as HTMLInputElement,
  fillFieldInput: ({ label, value }: { label: string; value: string }) => {
    fireEvent.change(component.getFieldInput({ label }), { target: { value } });
  },
};

const expectScenario = {
  toHaveFieldValue: ({
    identifier,
    label,
    value,
    formMethods,
  }: {
    identifier: string;
    label: string;
    value: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    formMethods: UseFormReturn<any>;
  }) => {
    expect(component.getFieldInput({ label }).value).toEqual(value);
    expect(formMethods.getValues(`responses.${identifier}`)).toEqual(value);
  },
};
