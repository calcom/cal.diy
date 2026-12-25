import { randomUUID } from "crypto";

import { Task } from "./repository";
import tasksMap, { tasksConfig } from "./tasks";

const TASK_LOCK_RENEW_INTERVAL_MS = 1000 * 60;

/**
 * TaskProcessor handles the processing of tasks from the queue.
 * This is separated from task creation to avoid importing all task handlers
 * when only creating tasks, which eliminates compilation overhead.
 */
export class TaskProcessor {
  async processQueue(): Promise<void> {
    const lockedBy = randomUUID();
    const tasks = await Task.getNextBatch(lockedBy);
    console.info(`Processing ${tasks.length} tasks`, tasks);

    const tasksPromises = tasks.map(async (task) => {
      console.info(
        `Processing task ${task.id}, attempt:${task.attempts} maxAttempts:${task.maxAttempts} lastFailedAttempt:${task.lastFailedAttemptAt}`,
        task
      );
      let taskHandler;
      const taskConfig = tasksConfig[task.type as keyof typeof tasksConfig];
      try {
        const taskHandlerGetter = tasksMap[task.type as keyof typeof tasksMap];
        if (!taskHandlerGetter) throw new Error(`Task handler not found for type ${task.type}`);
        taskHandler = await taskHandlerGetter();
      } catch (error) {
        await Task.releaseLock(task.id, lockedBy);
        throw error;
      }
      // Keep renewing the lease so a long running handler is not claimed again by another pass
      const heartbeat = setInterval(() => {
        Task.renewLock(task.id, lockedBy)
          .then((held) => {
            if (!held) console.warn(`Lost claim on task ${task.id}`);
          })
          .catch((error) => console.warn(`Failed to renew claim on task ${task.id}: ${error}`));
      }, TASK_LOCK_RENEW_INTERVAL_MS);
      return taskHandler(task.payload, task.id)
        .finally(() => clearInterval(heartbeat))
        .then(async () => {
          await Task.succeed(task.id, lockedBy);
        })
        .catch(async (error) => {
          console.info(`Retrying task ${task.id}: ${error}`);
          await Task.retry({
            taskId: task.id,
            lockedBy,
            lastError: error instanceof Error ? error.message : "Unknown error",
            minRetryIntervalMins:
              taskConfig && "minRetryIntervalMins" in taskConfig ? taskConfig.minRetryIntervalMins : null,
          });
        });
    });
    const settled = await Promise.allSettled(tasksPromises);
    const failed = settled.filter((result) => result.status === "rejected");
    const succeded = settled.filter((result) => result.status === "fulfilled");
    console.info({ failed, succeded });
  }
}
