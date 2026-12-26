-- CreateTable
CREATE TABLE "EventTypeReminder" (
    "id" SERIAL NOT NULL,
    "eventTypeId" INTEGER NOT NULL,
    "minutesBefore" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventTypeReminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingReminderDelivery" (
    "id" SERIAL NOT NULL,
    "bookingId" INTEGER NOT NULL,
    "minutesBefore" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingReminderDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EventTypeReminder_eventTypeId_minutesBefore_key" ON "EventTypeReminder"("eventTypeId", "minutesBefore");

-- CreateIndex
CREATE INDEX "EventTypeReminder_eventTypeId_idx" ON "EventTypeReminder"("eventTypeId");

-- CreateIndex
CREATE INDEX "BookingReminderDelivery_bookingId_idx" ON "BookingReminderDelivery"("bookingId");

-- CreateIndex
CREATE INDEX "BookingReminderDelivery_minutesBefore_idx" ON "BookingReminderDelivery"("minutesBefore");

-- AddForeignKey
ALTER TABLE "EventTypeReminder" ADD CONSTRAINT "EventTypeReminder_eventTypeId_fkey" FOREIGN KEY ("eventTypeId") REFERENCES "EventType"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingReminderDelivery" ADD CONSTRAINT "BookingReminderDelivery_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
