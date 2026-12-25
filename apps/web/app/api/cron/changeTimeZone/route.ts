import { defaultResponderForAppDir } from "app/api/defaultResponderForAppDir";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import dayjs from "@calcom/dayjs";
import { ScheduleRepository } from "@calcom/features/schedules/repositories/ScheduleRepository";
import prisma from "@calcom/prisma";

const travelScheduleSelect = {
  id: true,
  startDate: true,
  endDate: true,
  timeZone: true,
  prevTimeZone: true,
  user: {
    select: {
      id: true,
      timeZone: true,
      defaultScheduleId: true,
    },
  },
};

async function postHandler(request: NextRequest) {
  const apiKey = request.headers.get("authorization") || request.nextUrl.searchParams.get("apiKey");

  if (process.env.CRON_API_KEY !== apiKey) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  let timeZonesChanged = 0;
  const restoredTimeZones = new Map<number, string>();

  const setNewTimeZone = async (timeZone: string, user: { id: number; defaultScheduleId: number | null }) => {
    await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        timeZone: timeZone,
      },
    });
    timeZonesChanged++;

    const scheduleRepository = new ScheduleRepository(prisma);
    if (!(await scheduleRepository.hasDefaultSchedule(user))) return;

    const defaultScheduleId = await scheduleRepository.getDefaultScheduleId(user.id);

    if (!user.defaultScheduleId) {
      // set default schedule if not already set
      await prisma.user.update({
        where: {
          id: user.id,
        },
        data: {
          defaultScheduleId,
        },
      });
    }

    await prisma.schedule.updateMany({
      where: {
        id: defaultScheduleId,
      },
      data: {
        timeZone: timeZone,
      },
    });
  };

  /* travelSchedules should be deleted automatically when timezone is set back to original tz,
    but we do this in case there cron job didn't run for some reason
  */
  const schedulesToDelete = await prisma.travelSchedule.findMany({
    where: {
      OR: [
        {
          startDate: {
            lt: dayjs.utc().subtract(2, "day").toDate(),
          },
          endDate: null,
        },
        {
          endDate: {
            lt: dayjs.utc().subtract(2, "day").toDate(),
          },
        },
      ],
    },
    select: travelScheduleSelect,
  });

  for (const travelSchedule of schedulesToDelete) {
    if (travelSchedule.prevTimeZone) {
      await setNewTimeZone(travelSchedule.prevTimeZone, travelSchedule.user);
    }
    await prisma.travelSchedule.delete({
      where: {
        id: travelSchedule.id,
      },
    });
  }

  const travelSchedulesCloseToCurrentDate = await prisma.travelSchedule.findMany({
    where: {
      OR: [
        {
          startDate: {
            gte: dayjs.utc().subtract(2, "day").toDate(),
            lte: dayjs.utc().add(1, "day").toDate(),
          },
        },
        {
          endDate: {
            gte: dayjs.utc().subtract(2, "day").toDate(),
            lte: dayjs.utc().add(1, "day").toDate(),
          },
        },
      ],
    },
    orderBy: [{ endDate: { sort: "asc", nulls: "last" } }, { startDate: "asc" }],
    select: travelScheduleSelect,
  });

  const travelScheduleIdsToDelete = [];

  for (const travelSchedule of travelSchedulesCloseToCurrentDate) {
    const userTz = travelSchedule.user.timeZone;
    const offset = dayjs().tz(userTz).utcOffset();

    // midnight of user's time zone in utc time
    const startDateUTC = travelSchedule.endDate
      ? dayjs(travelSchedule.startDate).subtract(offset, "minute")
      : dayjs(travelSchedule.startDate);
    // 23:59 of user's time zone in utc time
    const endDateUTC = dayjs(travelSchedule.endDate).subtract(offset, "minute");
    const hasEnded = !!travelSchedule.endDate && !dayjs.utc().isBefore(endDateUTC);
    if (!dayjs.utc().isBefore(startDateUTC) && !hasEnded && !travelSchedule.prevTimeZone) {
      // if travel schedule has started and prevTimeZone is not yet set, we need to change time zone
      if (!travelSchedule.endDate) {
        const { count: activeTrips } = await prisma.travelSchedule.updateMany({
          where: {
            userId: travelSchedule.user.id,
            prevTimeZone: { not: null },
            id: { notIn: travelScheduleIdsToDelete },
          },
          data: { prevTimeZone: travelSchedule.timeZone },
        });
        if (activeTrips === 0) await setNewTimeZone(travelSchedule.timeZone, travelSchedule.user);
        travelScheduleIdsToDelete.push(travelSchedule.id);
      } else {
        const prevTimeZone = restoredTimeZones.get(travelSchedule.user.id) ?? travelSchedule.user.timeZone;
        await setNewTimeZone(travelSchedule.timeZone, travelSchedule.user);
        await prisma.travelSchedule.update({
          where: {
            id: travelSchedule.id,
          },
          data: {
            prevTimeZone,
          },
        });
      }
    }
    if (hasEnded) {
      if (travelSchedule.prevTimeZone) {
        // travel schedule ended, change back to original timezone
        await setNewTimeZone(travelSchedule.prevTimeZone, travelSchedule.user);
        if (travelSchedule.timeZone === userTz) {
          restoredTimeZones.set(travelSchedule.user.id, travelSchedule.prevTimeZone);
        }
      }
      travelScheduleIdsToDelete.push(travelSchedule.id);
    }
  }

  await prisma.travelSchedule.deleteMany({
    where: {
      id: {
        in: travelScheduleIdsToDelete,
      },
    },
  });

  return NextResponse.json({ timeZonesChanged });
}

export const POST = defaultResponderForAppDir(postHandler);
