-- Record ids become cuids (owner decision, 12 December 2026). Ids are filled in by Prisma's
-- @default(cuid()), so the database defaults are dropped. Existing UUIDs are kept: they are
-- cast to text in place, with no data lost.

-- DropForeignKey
ALTER TABLE "job_applications" DROP CONSTRAINT "job_applications_job_id_fkey";

-- AlterTable
ALTER TABLE "case_studies" DROP CONSTRAINT "case_studies_pkey",
ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "id" SET DATA TYPE TEXT,
ADD CONSTRAINT "case_studies_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "enquiries" DROP CONSTRAINT "enquiries_pkey",
ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "id" SET DATA TYPE TEXT,
ADD CONSTRAINT "enquiries_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "job_applications" DROP CONSTRAINT "job_applications_pkey",
ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "id" SET DATA TYPE TEXT,
ALTER COLUMN "job_id" SET DATA TYPE TEXT,
ADD CONSTRAINT "job_applications_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "job_listings" DROP CONSTRAINT "job_listings_pkey",
ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "id" SET DATA TYPE TEXT,
ADD CONSTRAINT "job_listings_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "services" DROP CONSTRAINT "services_pkey",
ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "id" SET DATA TYPE TEXT,
ADD CONSTRAINT "services_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "testimonials" DROP CONSTRAINT "testimonials_pkey",
ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "id" SET DATA TYPE TEXT,
ADD CONSTRAINT "testimonials_pkey" PRIMARY KEY ("id");

-- AddForeignKey
ALTER TABLE "job_applications" ADD CONSTRAINT "job_applications_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "job_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

