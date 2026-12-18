BEGIN;
-- CreateTable
CREATE TABLE "Practice" (
    "id" TEXT NOT NULL,
    "owner" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "transcript" JSONB NOT NULL,
    "review" JSONB,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Practice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Allowance" (
    "id" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Allowance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Practice_owner_created_idx" ON "Practice"("owner", "created");

ALTER TABLE "Practice" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Allowance" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "Practice", "Allowance" FROM anon, authenticated;
COMMIT;
