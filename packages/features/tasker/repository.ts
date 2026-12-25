import { prisma } from "@calcom/prisma";
import type { PrismaClient } from "@calcom/prisma";
import { Prisma } from "@calcom/prisma/client";
import type { Task as TaskModel } from "@calcom/prisma/client";

import { type TaskTypes } from "./tasker";

const whereSucceeded: Prisma.TaskWhereInput = {
  succeededAt: { not: null },
};

const whereMaxAttemptsReached: Prisma.TaskWhereInput = {
  attempts: {
    equals: {
      // @ts-expect-error prisma is tripping: '_ref' does not exist in type 'FieldRef<"Task", "Int">'
      _ref: "maxAttempts",
      _container: "Task",
    },
  },
};

/** A claim not renewed for this long is considered abandoned (e.g. the pass crashed) and can be taken over */
const TASK_LOCK_TIMEOUT = Prisma.sql`interval '10 minutes'`;

/** This is a function to ensure new Date is always fresh */
const makeWhereUpcomingTasks = (): Prisma.TaskWhereInput => ({
  // Get only tasks that have not succeeded yet
  succeededAt: null,
  // Get only tasks that are scheduled to run now or in the past
  scheduledAt: {
    lt: new Date(),
  },
  // Get only tasks where maxAttemps has not been reached
  attempts: {
    lt: {
      // @ts-expect-error prisma is tripping: '_ref' does not exist in type 'FieldRef<"Task", "Int">'
      _ref: "maxAttempts",
      _container: "Task",
    },
  },
});

type Dependencies = {
  prismaClient: PrismaClient;
};

export class TaskRepository {
  constructor(private readonly deps: Dependencies) {}

  async create(
    type: TaskTypes,
    payload: string,
    options: { scheduledAt?: Date; maxAttempts?: number; referenceUid?: string } = {}
  ) {
    const { scheduledAt, maxAttempts, referenceUid } = options;
    console.info("Creating task", { type, payload, scheduledAt, maxAttempts });
    const newTask = await this.deps.prismaClient.task.create({
      data: {
        payload,
        type,
        scheduledAt,
        maxAttempts,
        referenceUid,
      },
    });
    return newTask.id;
  }

  /**
   * Atomically claims up to 1000 due tasks for the pass identified by `lockedBy`.
   * Uses the database clock so lease expiry does not depend on instance clocks.
   */
  async getNextBatch(lockedBy: string) {
    console.info("Getting next batch of tasks", { lockedBy });
    const tasks = await this.deps.prismaClient.$queryRaw<TaskModel[]>`
      UPDATE "Task"
      SET "lockedAt" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'), "lockedBy" = ${lockedBy}
      WHERE "id" IN (
        SELECT "id" FROM "Task"
        WHERE "succeededAt" IS NULL
          AND "scheduledAt" < (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
          AND "attempts" < "maxAttempts"
          AND (
            "lockedAt" IS NULL
            OR "lockedAt" < (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - ${TASK_LOCK_TIMEOUT}
          )
        ORDER BY "scheduledAt" ASC
        LIMIT 1000
        FOR UPDATE SKIP LOCKED
      )
      RETURNING *`;
    return tasks.sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
  }

  /** Extends the lease while the handler runs. Returns false if the claim is no longer held. */
  async renewLock(taskId: string, lockedBy: string) {
    const count = await this.deps.prismaClient.$executeRaw`
      UPDATE "Task" SET "lockedAt" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
      WHERE "id" = ${taskId} AND "lockedBy" = ${lockedBy}`;
    return count === 1;
  }

  /** Releases the claim without counting an attempt */
  async releaseLock(taskId: string, lockedBy: string) {
    return this.deps.prismaClient.task.updateMany({
      where: { id: taskId, lockedBy },
      data: { lockedAt: null, lockedBy: null },
    });
  }

  async getFailed() {
    return this.deps.prismaClient.task.findMany({
      where: whereMaxAttemptsReached,
    });
  }

  async getSucceeded() {
    return this.deps.prismaClient.task.findMany({
      where: whereSucceeded,
    });
  }

  async count() {
    return this.deps.prismaClient.task.count();
  }

  async countUpcoming() {
    return this.deps.prismaClient.task.count({
      where: makeWhereUpcomingTasks(),
    });
  }

  async countFailed() {
    return this.deps.prismaClient.task.count({
      where: whereMaxAttemptsReached,
    });
  }

  async countSucceeded() {
    return this.deps.prismaClient.task.count({
      where: whereSucceeded,
    });
  }

  async retry({
    taskId,
    lockedBy,
    lastError,
    minRetryIntervalMins,
  }: {
    taskId: string;
    lockedBy: string;
    lastError?: string;
    minRetryIntervalMins?: number | null;
  }) {
    const failedAttemptTime = new Date();
    const updatedScheduledAt = minRetryIntervalMins
      ? new Date(failedAttemptTime.getTime() + 1000 * 60 * minRetryIntervalMins)
      : undefined;

    // Only the pass that still holds the claim may record the attempt
    return this.deps.prismaClient.task.updateMany({
      where: {
        id: taskId,
        lockedBy,
      },
      data: {
        attempts: { increment: 1 },
        lastError,
        lastFailedAttemptAt: failedAttemptTime,
        lockedAt: null,
        lockedBy: null,
        ...(updatedScheduledAt && {
          scheduledAt: updatedScheduledAt,
        }),
      },
    });
  }

  async succeed(taskId: string, lockedBy: string) {
    return this.deps.prismaClient.task.updateMany({
      where: {
        id: taskId,
        lockedBy,
      },
      data: {
        attempts: { increment: 1 },
        succeededAt: new Date(),
        lockedAt: null,
        lockedBy: null,
      },
    });
  }

  /**
   * Update the payload of a task
   *
   * @param taskId - The ID of the task to update
   * @param newPayload - The new payload string
   */
  async updatePayload(taskId: string, newPayload: string) {
    return this.deps.prismaClient.task.update({
      where: {
        id: taskId,
      },
      data: {
        payload: newPayload,
      },
    });
  }

  async cancel(taskId: string) {
    return this.deps.prismaClient.task.delete({
      where: {
        id: taskId,
      },
    });
  }

  async cancelWithReference(referenceUid: string, type: TaskTypes): Promise<{ id: string } | null> {
    // prismaClient.task.delete throws an error if the task does not exist, so we catch it and return null
    try {
      return await this.deps.prismaClient.task.delete({
        where: {
          referenceUid_type: {
            referenceUid,
            type,
          },
        },
        select: {
          id: true,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        // P2025 is the error code for "Record to delete does not exist"
        console.warn(`Task with reference ${referenceUid} and type ${type} does not exist. No action taken.`);
        return null;
      }
      throw error;
    }
  }

  async cleanup() {
    // TODO: Uncomment this later
    // return this.deps.prismaClient.task.deleteMany({
    //   where: {
    //     OR: [
    //       // Get tasks that have succeeded
    //       whereSucceeded,
    //       // Get tasks where maxAttemps has been reached
    //       whereMaxAttemptsReached,
    //     ],
    //   },
    // });
  }

}

// Export singleton instance for backward compatibility
// This allows existing code using Task.create(), Task.succeed(), etc. to continue working
export const Task = new TaskRepository({ prismaClient: prisma });
