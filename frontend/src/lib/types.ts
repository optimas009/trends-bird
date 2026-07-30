export interface ApiMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiEnvelope<T> {
  success: true;
  data: T;
  meta?: ApiMeta;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    fields?: Record<string, string[]>;
  };
}

export interface RoleSummary {
  id: string;
  name: string;
  description?: string | null;
  status: "ACTIVE" | "INACTIVE";
}

export interface Permission {
  id: string;
  name: string;
  description?: string | null;
  group?: { id: string; name: string };
  _count?: { rolePermissions: number };
}

export interface PermissionGroup {
  id: string;
  name: string;
  description?: string | null;
  permissions: Permission[];
  createdAt?: string;
  updatedAt?: string;
}

export interface Role extends RoleSummary {
  userCount: number;
  permissions: Permission[];
  createdAt: string;
  updatedAt: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  gender?: string | null;
  avatarUrl?: string | null;
  isActive: boolean;
  role: RoleSummary;
  permissions: string[];
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  gender?: string | null;
  avatarUrl?: string | null;
  isActive: boolean;
  lastLoginAt?: string | null;
  role: RoleSummary;
  createdAt: string;
  updatedAt: string;
}

export interface MediaRecord {
  id: string;
  fileName: string;
  originalName: string;
  storedPath: string;
  publicUrl: string;
  mimeType: string;
  type: "IMAGE" | "VIDEO";
  size: number;
  width?: number | null;
  height?: number | null;
  thumbnailPath?: string | null;
  thumbnailUrl?: string | null;
  altText?: string | null;
  title?: string | null;
  uploadedBy?: { id: string; name: string; email: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageId?: string | null;
  image?: Pick<
    MediaRecord,
    "id" | "publicUrl" | "thumbnailUrl" | "altText" | "title"
  > | null;
  parentId?: string | null;
  parent?: { id: string; name: string; slug: string } | null;
  children?: Category[];
  isActive: boolean;
  sortOrder: number;
  _count?: { children: number };
  createdAt: string;
  updatedAt: string;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  logoId?: string | null;
  logo?: Pick<
    MediaRecord,
    "id" | "publicUrl" | "thumbnailUrl" | "altText" | "title"
  > | null;
  status: "ACTIVE" | "INACTIVE";
  _count?: { products: number };
  createdAt: string;
  updatedAt: string;
}

export type AttributeType =
  | "DROPDOWN"
  | "RADIO"
  | "CHECKBOX"
  | "COLOR_SWATCH"
  | "IMAGE_SWATCH";

export interface AttributeValue {
  id: string;
  attributeId: string;
  value: string;
  slug: string;
  referenceValue?: string | null;
  mediaId?: string | null;
  media?: MediaRecord | null;
  sortOrder: number;
  _count?: { variantValues: number; productMediaAttachments: number };
  createdAt: string;
  updatedAt: string;
}

export interface AttributeRecord {
  id: string;
  name: string;
  slug: string;
  type: AttributeType;
  values?: AttributeValue[];
  _count?: { values: number };
  createdAt: string;
  updatedAt: string;
}

export interface ProductMediaAttachment {
  id?: string;
  mediaId: string;
  attributeValueId?: string | null;
  media?: MediaRecord;
  attributeValue?: AttributeValue | null;
  isThumbnail?: boolean;
  isGallery?: boolean;
  sortOrder?: number;
}

export interface ProductVariant {
  id?: string;
  sku: string;
  attributeValueIds: string[];
  attributeValues?: Array<{
    attributeValue: AttributeValue & { attribute?: AttributeRecord };
  }>;
  price: number | string;
  salePrice?: number | string | null;
  stock: number | string;
  stockStatus?: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
  lowStockThreshold?: number | string;
  weight?: number | string | null;
  isActive?: boolean;
  media?: ProductMediaAttachment[];
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku?: string | null;
  type: "SIMPLE" | "VARIABLE";
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  shortDescription?: string | null;
  longDescription?: string | null;
  price?: string | number | null;
  salePrice?: string | number | null;
  stock?: number | null;
  minPrice?: string | number | null;
  maxPrice?: string | number | null;
  totalStock: number;
  stockStatus?: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" | null;
  lowStockThreshold: number;
  weight?: string | number | null;
  brandId?: string | null;
  brand?: Brand | null;
  categories?: Array<{ category: Category }>;
  media?: ProductMediaAttachment[];
  variants?: ProductVariant[];
  thumbnail?: MediaRecord | null;
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}
