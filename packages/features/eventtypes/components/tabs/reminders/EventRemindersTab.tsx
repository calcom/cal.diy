"use client";

import type { FormValues } from "@calcom/features/eventtypes/lib/types";
import { useLocale } from "@calcom/lib/hooks/useLocale";
import { Button } from "@calcom/ui/components/button";
import { Label, Select } from "@calcom/ui/components/form";
import { Controller, useFieldArray, useFormContext } from "react-hook-form";

const REMINDER_MINUTES = [10, 30, 60, 180, 1440, 2880];

export const EventRemindersTab = () => {
  const { t } = useLocale();
  const formMethods = useFormContext<FormValues>();
  const { fields, append, remove } = useFieldArray({
    control: formMethods.control,
    name: "reminders",
  });

  const options = REMINDER_MINUTES.map((minutes) => ({
    value: minutes,
    label: t("reminder_before_event", { count: minutes }),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-emphasis text-base font-semibold">{t("reminders_tab_title")}</h3>
        <p className="text-subtle mt-1 text-sm">{t("reminders_tab_description")}</p>
      </div>

      <div className="border-subtle space-y-4 rounded-lg border p-6">
        {fields.length === 0 ? (
          <p className="text-subtle text-sm">{t("no_reminders")}</p>
        ) : (
          <div className="space-y-3">
            {fields.map((field, index) => (
              <div key={field.id} className="flex items-center gap-3">
                <div className="flex-1">
                  <Label htmlFor={`reminder-${field.id}`}>{t("reminder")}</Label>
                  <Controller
                    name={`reminders.${index}.minutesBefore`}
                    control={formMethods.control}
                    render={({ field: controllerField }) => (
                      <Select
                        inputId={`reminder-${field.id}`}
                        options={options}
                        value={options.find((option) => option.value === controllerField.value) ?? null}
                        isSearchable={false}
                        onChange={(option) => controllerField.onChange(option?.value)}
                      />
                    )}
                  />
                </div>
                <Button
                  type="button"
                  color="destructive"
                  variant="icon"
                  StartIcon="trash"
                  tooltip={t("remove")}
                  onClick={() => remove(index)}
                />
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-4">
          <p className="text-subtle text-xs">{t("reminder_limit_reached")}</p>
          <Button
            type="button"
            color="secondary"
            StartIcon="plus"
            disabled={fields.length >= 3}
            onClick={() => append({ minutesBefore: 60 })}>
            {t("add_reminder")}
          </Button>
        </div>
      </div>
    </div>
  );
};
