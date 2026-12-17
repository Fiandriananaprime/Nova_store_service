-- Compatibility bootstrap generated from prisma/schema.prisma.
-- Prefer: npx prisma migrate deploy --config=prisma7.config.ts
-- This script mirrors the initial migration; existing databases must not run it blindly.

-- Initial migration generated from the existing Prisma schema.
-- Existing databases must be schema-checked and baselined before deployment.

CREATE TYPE "SpecType" AS ENUM ('TEXT', 'NUMBER', 'BOOLEAN', 'SELECT', 'MULTI_SELECT');
CREATE TYPE "BusinessType" AS ENUM ('individual', 'company');
CREATE TYPE "ReturnShippingPayer" AS ENUM ('seller_if_defective', 'always_seller', 'always_buyer');

CREATE TABLE "category_specs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "category_id" UUID NOT NULL,
  "key" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "type" "SpecType" NOT NULL,
  "required" BOOLEAN NOT NULL DEFAULT FALSE,
  "filterable" BOOLEAN NOT NULL DEFAULT FALSE,
  "searchable" BOOLEAN NOT NULL DEFAULT FALSE,
  "options" JSONB,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "category_specs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "seller_shipping_settings" (
  "store_id" UUID NOT NULL,
  "zone1" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  "zone2" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  "zone3" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  "free_shipping_threshold" DECIMAL(12, 2),
  "processing_hours" INTEGER NOT NULL DEFAULT 0,
  "return_window_days" INTEGER NOT NULL DEFAULT 0,
  "return_shipping_payer" "ReturnShippingPayer" NOT NULL DEFAULT 'seller_if_defective',
  CONSTRAINT "seller_shipping_settings_pkey" PRIMARY KEY ("store_id")
);

CREATE TABLE "categories" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL,
  "parent_id" UUID,
  "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "stores" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "slug" VARCHAR(150) NOT NULL,
  "logo_url" TEXT,
  "cover_url" TEXT,
  "verified" BOOLEAN NOT NULL DEFAULT FALSE,
  "rating" DECIMAL(3, 2) NOT NULL DEFAULT 0,
  "reviews_count" INTEGER NOT NULL DEFAULT 0,
  "products_count" INTEGER NOT NULL DEFAULT 0,
  "location" TEXT NOT NULL,
  "followers_count" INTEGER NOT NULL DEFAULT 0,
  "description" TEXT,
  "phone" VARCHAR(30) NOT NULL,
  "email" VARCHAR(255) NOT NULL,
  "website" TEXT,
  "business_type" "BusinessType" NOT NULL,
  "vacation_mode" BOOLEAN NOT NULL DEFAULT FALSE,
  "business_hours" JSONB NOT NULL DEFAULT '{"monday":{"open":"08:00","close":"16:00","closed":false},"tuesday":{"open":"08:00","close":"16:00","closed":false},"wednesday":{"open":"08:00","close":"16:00","closed":false},"thursday":{"open":"08:00","close":"16:00","closed":false},"friday":{"open":"08:00","close":"16:00","closed":false},"saturday":{"open":"08:00","close":"16:00","closed":false},"sunday":{"open":"08:00","close":"16:00","closed":false}}'::jsonb,
  "social_links" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "stores_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "featured_stores" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "store_id" UUID NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 0,
  "starts_at" TIMESTAMPTZ(6) NOT NULL,
  "ends_at" TIMESTAMPTZ(6),
  CONSTRAINT "featured_stores_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "store_policies" (
  "store_id" UUID NOT NULL,
  "return_policy" TEXT NOT NULL,
  "refund_policy" TEXT NOT NULL,
  "cancellation_policy" TEXT NOT NULL,
  "privacy_policy" TEXT NOT NULL,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "store_policies_pkey" PRIMARY KEY ("store_id")
);

CREATE TABLE "store_followers" (
  "store_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "store_followers_pkey" PRIMARY KEY ("store_id", "user_id")
);

ALTER TABLE "category_specs" ADD CONSTRAINT "category_specs_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "seller_shipping_settings" ADD CONSTRAINT "seller_shipping_settings_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "categories" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "featured_stores" ADD CONSTRAINT "featured_stores_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "store_policies" ADD CONSTRAINT "store_policies_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "store_followers" ADD CONSTRAINT "store_followers_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "category_specs_category_id_key_key" ON "category_specs" ("category_id", "key");
CREATE INDEX "category_specs_category_id_idx" ON "category_specs" ("category_id");
CREATE INDEX "idx_categories_parent" ON "categories" ("parent_id");
CREATE INDEX "idx_categories_active" ON "categories" ("is_active");
CREATE UNIQUE INDEX "stores_user_id_key" ON "stores" ("user_id");
CREATE UNIQUE INDEX "stores_slug_key" ON "stores" ("slug");
CREATE INDEX "idx_stores_verified_location" ON "stores" ("verified", "location");
CREATE INDEX "featured_stores_position_idx" ON "featured_stores" ("position");
CREATE INDEX "featured_stores_starts_at_ends_at_idx" ON "featured_stores" ("starts_at", "ends_at");
CREATE INDEX "store_followers_user_id_idx" ON "store_followers" ("user_id");
