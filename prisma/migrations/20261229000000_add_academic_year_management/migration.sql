CREATE TABLE "AcademicYear" (
  "id" TEXT NOT NULL,
  "year" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AcademicYear_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AcademicYear_year_key" ON "AcademicYear"("year");
CREATE UNIQUE INDEX "AcademicYear_one_active_idx" ON "AcademicYear"("isActive") WHERE "isActive" = true;
CREATE INDEX "Application_aadhaarNumber_idx" ON "Application"("aadhaarNumber");

INSERT INTO "AcademicYear" ("id", "year", "isActive")
VALUES ('academic-year-2027-2028', '2027-2028', true)
ON CONFLICT ("year") DO NOTHING;
