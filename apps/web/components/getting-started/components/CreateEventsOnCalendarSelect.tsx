import DestinationCalendarSelector from "@calcom/features/calendars/components/DestinationCalendarSelector";
import { aimRestrictDestinationChoices } from "@calcom/features/calendars/lib/aimDestinationChoices";
import { useLocale } from "@calcom/lib/hooks/useLocale";
import type { RouterInputs } from "@calcom/trpc/react";
import { trpc } from "@calcom/trpc/react";
import useMeQuery from "@calcom/trpc/react/hooks/useMeQuery";

interface ICreateEventsOnCalendarSelectProps {
  calendar?: RouterInputs["viewer"]["calendars"]["setDestinationCalendar"] | null;
}

const CreateEventsOnCalendarSelect = (props: ICreateEventsOnCalendarSelectProps) => {
  const { calendar } = props;
  const { t } = useLocale();
  const mutation = trpc.viewer.calendars.setDestinationCalendar.useMutation();
  const connectedCalendarsQuery = trpc.viewer.calendars.connectedCalendars.useQuery();
  const { data: me } = useMeQuery();
  // AIM: only the user's own Annuity Gator calendar can receive bookings (aimDestinationChoices).
  const calendarsQueryData = connectedCalendarsQuery.data && {
    ...connectedCalendarsQuery.data,
    connectedCalendars: aimRestrictDestinationChoices(connectedCalendarsQuery.data.connectedCalendars, me?.email),
  };

  return (
    <>
      <div className="mt-6 flex flex-row">
        <div className="w-full">
          <label htmlFor="createEventsOn" className="text-default flex text-sm font-medium">
            {t("create_events_on")}
          </label>
          <div className="mt-2">
            <DestinationCalendarSelector
              value={calendar ? calendar.externalId : undefined}
              onChange={(calendar) => {
                mutation.mutate(calendar);
              }}
              hidePlaceholder
              calendarsQueryData={calendarsQueryData}
            />
          </div>
        </div>
      </div>
    </>
  );
};

export { CreateEventsOnCalendarSelect };
