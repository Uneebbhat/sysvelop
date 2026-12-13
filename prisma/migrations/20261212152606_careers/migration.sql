-- CreateEnum
CREATE TYPE "job_kind" AS ENUM ('JOB', 'INTERNSHIP');

-- CreateEnum
CREATE TYPE "employment_type" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACT');

-- CreateEnum
CREATE TYPE "application_status" AS ENUM ('NEW', 'REVIEWED', 'SHORTLISTED', 'REJECTED');

-- CreateTable
CREATE TABLE "job_listings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" VARCHAR(80) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "kind" "job_kind" NOT NULL,
    "employment_type" "employment_type" NOT NULL,
    "location" VARCHAR(100) NOT NULL DEFAULT 'Remote',
    "summary" TEXT NOT NULL,
    "about" TEXT NOT NULL,
    "responsibilities" TEXT[],
    "requirements" TEXT[],
    "nice_to_have" TEXT[],
    "compensation" VARCHAR(120) NOT NULL DEFAULT '',
    "closes_at" DATE,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "position" SERIAL NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "job_id" UUID NOT NULL,
    "full_name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "whatsapp" VARCHAR(20) NOT NULL,
    "location" VARCHAR(100) NOT NULL,
    "portfolio_url" VARCHAR(300) NOT NULL,
    "linkedin_url" VARCHAR(300) NOT NULL,
    "github_url" VARCHAR(300) NOT NULL DEFAULT '',
    "cover_letter" TEXT NOT NULL DEFAULT '',
    "availability" VARCHAR(100) NOT NULL DEFAULT '',
    "cv" BYTEA NOT NULL,
    "cv_name" VARCHAR(200) NOT NULL,
    "cv_size" INTEGER NOT NULL,
    "status" "application_status" NOT NULL DEFAULT 'NEW',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "job_listings_slug_key" ON "job_listings"("slug");

-- CreateIndex
CREATE INDEX "job_listings_published_position_idx" ON "job_listings"("published", "position");

-- CreateIndex
CREATE INDEX "job_applications_job_id_idx" ON "job_applications"("job_id");

-- CreateIndex
CREATE INDEX "job_applications_status_idx" ON "job_applications"("status");

-- CreateIndex
CREATE INDEX "job_applications_created_at_idx" ON "job_applications"("created_at");

-- AddForeignKey
ALTER TABLE "job_applications" ADD CONSTRAINT "job_applications_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "job_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
