-- CreateExtension (gen_random_uuid destegi; temiz shadow DB ortamlarinda da calismasi icin)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('OWNER', 'STAFF');

-- CreateEnum
CREATE TYPE "product_gender" AS ENUM ('WOMEN', 'MEN_UNISEX');

-- CreateEnum
CREATE TYPE "product_series_type" AS ENUM ('STANDARD', 'SPECIAL_SERIES');

-- CreateEnum
CREATE TYPE "packaging_type" AS ENUM ('STANDARD', 'SPECIAL_BOXED');

-- CreateEnum
CREATE TYPE "contact_channel" AS ENUM ('IN_STORE', 'PHONE', 'WHATSAPP', 'INSTAGRAM', 'TIKTOK');

-- CreateEnum
CREATE TYPE "order_status" AS ENUM ('COMPLETED', 'MISSING_ITEM', 'CANCELLED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "item_fulfillment_status" AS ENUM ('DELIVERED', 'MISSING');

-- CreateEnum
CREATE TYPE "payment_method" AS ENUM ('CASH', 'CARD', 'TRANSFER', 'MIXED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "full_name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "user_role" NOT NULL DEFAULT 'STAFF',
    "refresh_token_hash" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "full_name" VARCHAR(120) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "contact_channel" "contact_channel" NOT NULL DEFAULT 'IN_STORE',
    "preferred_families" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferred_notes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "loyalty_note" TEXT,
    "kvkk_consent_at" TIMESTAMPTZ(6),
    "last_order_at" TIMESTAMPTZ(6),
    "total_orders_count" INTEGER NOT NULL DEFAULT 0,
    "created_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(16) NOT NULL,
    "gender" "product_gender" NOT NULL,
    "series_type" "product_series_type" NOT NULL DEFAULT 'STANDARD',
    "fragrance_family" VARCHAR(64) NOT NULL,
    "top_notes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "middle_notes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "base_notes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "all_notes_normalized" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_variants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "product_id" UUID NOT NULL,
    "sku" VARCHAR(64) NOT NULL,
    "volume_ml" INTEGER NOT NULL,
    "packaging_type" "packaging_type" NOT NULL DEFAULT 'STANDARD',
    "unit_price" DECIMAL(10,2) NOT NULL,
    "stock_quantity" INTEGER NOT NULL DEFAULT 0,
    "min_stock_threshold" INTEGER NOT NULL DEFAULT 3,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "product_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_number" VARCHAR(32) NOT NULL,
    "customer_id" UUID NOT NULL,
    "created_by_user_id" UUID NOT NULL,
    "channel" "contact_channel" NOT NULL DEFAULT 'IN_STORE',
    "status" "order_status" NOT NULL DEFAULT 'COMPLETED',
    "payment_method" "payment_method" NOT NULL DEFAULT 'CASH',
    "subtotal_amount" DECIMAL(10,2) NOT NULL,
    "discount_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "total_amount" DECIMAL(10,2) NOT NULL,
    "order_note" TEXT,
    "ordered_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "product_variant_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price_snapshot" DECIMAL(10,2) NOT NULL,
    "line_total" DECIMAL(10,2) NOT NULL,
    "fulfillment_status" "item_fulfillment_status" NOT NULL DEFAULT 'DELIVERED',
    "fulfilled_at" TIMESTAMPTZ(6),
    "is_gift" BOOLEAN NOT NULL DEFAULT false,
    "gift_recipient" VARCHAR(120),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "actor_user_id" UUID,
    "action" VARCHAR(64) NOT NULL,
    "entity_type" VARCHAR(50) NOT NULL,
    "entity_id" UUID,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "ip_address" INET,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_customers_created_by_user_id" ON "customers"("created_by_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "products_code_gender_key" ON "products"("code", "gender");

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_sku_key" ON "product_variants"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "uq_product_variants_product_volume_packaging" ON "product_variants"("product_id", "volume_ml", "packaging_type");

-- CreateIndex
CREATE UNIQUE INDEX "uq_product_variants_id_product" ON "product_variants"("id", "product_id");

-- CreateIndex
CREATE UNIQUE INDEX "orders_order_number_key" ON "orders"("order_number");

-- CreateIndex
CREATE INDEX "idx_orders_customer_ordered_at_desc" ON "orders"("customer_id", "ordered_at" DESC);

-- CreateIndex
CREATE INDEX "idx_orders_status_ordered_at_desc" ON "orders"("status", "ordered_at" DESC);

-- CreateIndex
CREATE INDEX "idx_orders_channel_ordered_at_desc" ON "orders"("channel", "ordered_at" DESC);

-- CreateIndex
CREATE INDEX "idx_orders_created_by_user_id" ON "orders"("created_by_user_id");

-- CreateIndex
CREATE INDEX "idx_order_items_product_order" ON "order_items"("product_id", "order_id");

-- CreateIndex
CREATE INDEX "idx_order_items_order_id" ON "order_items"("order_id");

-- CreateIndex
CREATE INDEX "idx_order_items_variant_id" ON "order_items"("product_variant_id");

-- CreateIndex
CREATE INDEX "idx_audit_logs_entity_created_at" ON "audit_logs"("entity_type", "entity_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_audit_logs_actor_created_at" ON "audit_logs"("actor_user_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_variant_id_product_id_fkey" FOREIGN KEY ("product_variant_id", "product_id") REFERENCES "product_variants"("id", "product_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
