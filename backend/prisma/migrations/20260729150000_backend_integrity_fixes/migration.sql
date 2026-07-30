-- Preserve media records when the uploader account is deleted.
ALTER TABLE "media" DROP CONSTRAINT IF EXISTS "media_uploaded_by_id_fkey";
ALTER TABLE "media" ALTER COLUMN "uploaded_by_id" DROP NOT NULL;
ALTER TABLE "media"
  ADD CONSTRAINT "media_uploaded_by_id_fkey"
  FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Product media may be attached to the product itself or to one of the
-- attribute values used by that product. The relation remains product-owned,
-- so deleting the product removes all of its attachments.
ALTER TABLE "product_media"
  ADD COLUMN IF NOT EXISTS "attribute_value_id" UUID;

ALTER TABLE "product_media"
  ADD CONSTRAINT "product_media_attribute_value_id_fkey"
  FOREIGN KEY ("attribute_value_id") REFERENCES "attribute_values"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

DROP INDEX IF EXISTS "product_media_product_id_media_id_key";
CREATE UNIQUE INDEX IF NOT EXISTS "product_media_product_asset_key"
  ON "product_media" ("product_id", "media_id")
  WHERE "attribute_value_id" IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "product_media_attribute_asset_key"
  ON "product_media" ("product_id", "attribute_value_id", "media_id")
  WHERE "attribute_value_id" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "product_media_attribute_value_id_idx"
  ON "product_media" ("attribute_value_id");
CREATE INDEX IF NOT EXISTS "product_media_product_attribute_sort_idx"
  ON "product_media" ("product_id", "attribute_value_id", "sort_order");

-- Variant media supports thumbnail and gallery semantics just like product media.
ALTER TABLE "product_variant_media"
  ADD COLUMN IF NOT EXISTS "is_thumbnail" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "is_gallery" BOOLEAN NOT NULL DEFAULT true;

-- Enforce thumbnail invariants safely under concurrent writes.
CREATE UNIQUE INDEX IF NOT EXISTS "product_media_one_thumbnail_per_product"
  ON "product_media" ("product_id")
  WHERE "is_thumbnail" = true AND "attribute_value_id" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "product_variant_media_one_thumbnail_per_variant"
  ON "product_variant_media" ("variant_id")
  WHERE "is_thumbnail" = true;

-- Case-insensitive uniqueness for human-entered identifiers.
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_ci_key"
  ON "users" (LOWER("email"));
CREATE UNIQUE INDEX IF NOT EXISTS "roles_name_ci_key"
  ON "roles" (LOWER("name"));
CREATE UNIQUE INDEX IF NOT EXISTS "permission_groups_name_ci_key"
  ON "permission_groups" (LOWER("name"));
CREATE UNIQUE INDEX IF NOT EXISTS "brands_name_ci_key"
  ON "brands" (LOWER("name"));
CREATE UNIQUE INDEX IF NOT EXISTS "attributes_name_ci_key"
  ON "attributes" (LOWER("name"));
CREATE UNIQUE INDEX IF NOT EXISTS "attribute_values_attribute_value_ci_key"
  ON "attribute_values" ("attribute_id", LOWER("value"));
CREATE UNIQUE INDEX IF NOT EXISTS "products_sku_ci_key"
  ON "products" (LOWER("sku")) WHERE "sku" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "product_variants_sku_ci_key"
  ON "product_variants" (LOWER("sku"));

-- Database-level catalog invariants. DTO/service validation gives friendly
-- errors; these checks prevent invalid rows during races or direct SQL writes.
ALTER TABLE "products"
  ADD CONSTRAINT "products_non_negative_values_check"
  CHECK (
    ("price" IS NULL OR "price" >= 0) AND
    ("sale_price" IS NULL OR "sale_price" >= 0) AND
    ("stock" IS NULL OR "stock" >= 0) AND
    "low_stock_threshold" >= 0 AND
    ("weight" IS NULL OR "weight" >= 0) AND
    "sort_order" >= 0
  ),
  ADD CONSTRAINT "products_sale_price_check"
  CHECK ("sale_price" IS NULL OR ("price" IS NOT NULL AND "sale_price" <= "price")),
  ADD CONSTRAINT "products_type_values_check"
  CHECK (
    ("type" = 'SIMPLE' AND "price" IS NOT NULL AND "stock" IS NOT NULL) OR
    ("type" = 'VARIABLE' AND "price" IS NULL AND "sale_price" IS NULL AND "stock" IS NULL)
  );

ALTER TABLE "product_variants"
  ADD CONSTRAINT "product_variants_non_negative_values_check"
  CHECK (
    "price" >= 0 AND
    ("sale_price" IS NULL OR "sale_price" >= 0) AND
    "stock" >= 0 AND
    "low_stock_threshold" >= 0 AND
    ("weight" IS NULL OR "weight" >= 0)
  ),
  ADD CONSTRAINT "product_variants_sale_price_check"
  CHECK ("sale_price" IS NULL OR "sale_price" <= "price");

ALTER TABLE "product_media"
  ADD CONSTRAINT "product_media_sort_order_check" CHECK ("sort_order" >= 0),
  ADD CONSTRAINT "product_media_attribute_thumbnail_check"
  CHECK ("attribute_value_id" IS NULL OR "is_thumbnail" = false);
ALTER TABLE "product_variant_media"
  ADD CONSTRAINT "product_variant_media_sort_order_check" CHECK ("sort_order" >= 0);
ALTER TABLE "categories"
  ADD CONSTRAINT "categories_sort_order_check" CHECK ("sort_order" >= 0);
ALTER TABLE "attribute_values"
  ADD CONSTRAINT "attribute_values_sort_order_check" CHECK ("sort_order" >= 0);

-- Denormalized aggregate values make API-side sorting correct for both simple
-- and variable products.
ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "min_price" DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS "max_price" DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS "total_stock" INTEGER NOT NULL DEFAULT 0;

UPDATE "products" p
SET
  "min_price" = CASE
    WHEN p."type" = 'SIMPLE' THEN COALESCE(p."sale_price", p."price")
    ELSE (
      SELECT MIN(COALESCE(v."sale_price", v."price"))
      FROM "product_variants" v
      WHERE v."product_id" = p."id" AND v."is_active" = true
    )
  END,
  "max_price" = CASE
    WHEN p."type" = 'SIMPLE' THEN COALESCE(p."sale_price", p."price")
    ELSE (
      SELECT MAX(COALESCE(v."sale_price", v."price"))
      FROM "product_variants" v
      WHERE v."product_id" = p."id" AND v."is_active" = true
    )
  END,
  "total_stock" = CASE
    WHEN p."type" = 'SIMPLE' THEN COALESCE(p."stock", 0)
    ELSE COALESCE((
      SELECT SUM(v."stock")
      FROM "product_variants" v
      WHERE v."product_id" = p."id" AND v."is_active" = true
    ), 0)
  END;

CREATE INDEX IF NOT EXISTS "products_min_price_idx" ON "products"("min_price");
CREATE INDEX IF NOT EXISTS "products_total_stock_idx" ON "products"("total_stock");
ALTER TABLE "products"
  ADD CONSTRAINT "products_total_stock_check" CHECK ("total_stock" >= 0);
