import { TooltipProvider } from "@radix-ui/react-tooltip";
import { fireEvent, render, screen } from "@testing-library/react";
import type * as React from "react";
import type { UseFormReturn } from "react-hook-form";
import { FormProvider, useForm } from "react-hook-form";
import { vi } from "vitest";
import { FormBuilderField } from "./FormBuilderField";

vi.mock("@formkit/auto-animate/react", () => ({
  useAutoAnimate: () => [null],
}));

vi.mock("@calcom/trpc/react", () => ({
  trpc: {
    viewer: {
      public: {
        countryCode: {
          useQuery: () => ({ data: { countryCode: "US" } }),
        },
      },
    },
  },
}));

const renderComponent = ({
  props,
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

  it("associates visible label as accessible name for url booking field", () => {
    renderComponent({
      props: {
        field: {
          name: "companyWebsite",
          type: "url",
          label: "Company website",
          required: true,
        },
        readOnly: false,
        className: "",
      },
      formDefaultValues: {},
    });
    expect(screen.getByRole("textbox", { name: /Company website/ })).toBeInTheDocument();
  });

  it("associates visible label as accessible name for phone booking field", async () => {
    renderComponent({
      props: {
        field: {
          name: "mobileNumber",
          type: "phone",
          label: "Mobile number",
          required: true,
        },
        readOnly: false,
        className: "",
      },
      formDefaultValues: {},
    });
    expect(await screen.findByRole("textbox", { name: /Mobile number/ })).toBeInTheDocument();
  });

  it("associates visible label as accessible name for select booking field", async () => {
    renderComponent({
      props: {
        field: {
          name: "teamSize",
          type: "select",
          label: "Team size",
          required: true,
          options: [
            { label: "1-10", value: "1-10" },
            { label: "11-50", value: "11-50" },
          ],
        },
        readOnly: false,
        className: "",
      },
      formDefaultValues: {},
    });
    expect(await screen.findByRole("combobox", { name: /Team size/ })).toBeInTheDocument();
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
