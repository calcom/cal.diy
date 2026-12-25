-- AlterTable
ALTER TABLE "Task" ADD COLUMN "lockedAt" TIMESTAMP(3),
ADD COLUMN "lockedBy" TEXT;
