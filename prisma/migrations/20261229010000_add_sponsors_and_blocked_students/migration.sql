ALTER TABLE "Application" ADD COLUMN "sponsor" TEXT;

CREATE TABLE "BlockedStudent" (
  "id" TEXT NOT NULL,
  "aadhaarNumber" TEXT NOT NULL,
  "studentName" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "blockedBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BlockedStudent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BlockedStudent_aadhaarNumber_key" ON "BlockedStudent"("aadhaarNumber");
