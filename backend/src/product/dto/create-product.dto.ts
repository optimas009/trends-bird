import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  Matches,
  ValidateNested,
} from 'class-validator';
import { ProductStatus, ProductType } from '../../generated/prisma/client';
import { CreateProductMediaDto } from './create-product-media.dto';
import { CreateProductVariantDto } from './create-product-variant.dto';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeSlug(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

function normalizeSku(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

function normalizeEnum(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

function transformNumber(value: unknown): unknown {
  if (value === null || value === undefined || value === '') {
    return value;
  }

  return typeof value === 'number' ? value : Number(value);
}

export class CreateProductDto {
  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsString({
    message: 'Name must be a string',
  })
  @MinLength(2, {
    message: 'Name must contain at least 2 characters',
  })
  @MaxLength(200, {
    message: 'Name must not exceed 200 characters',
  })
  name!: string;

  @Transform(({ value }: { value: unknown }) => normalizeSlug(value))
  @IsString({
    message: 'Slug must be a string',
  })
  @MaxLength(220, {
    message: 'Slug must not exceed 220 characters',
  })
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message:
      'Slug may contain lowercase letters, numbers and single hyphens only',
  })
  slug!: string;

  @Transform(({ value }: { value: unknown }) => normalizeSku(value))
  @IsOptional()
  @IsString({
    message: 'SKU must be a string',
  })
  @MinLength(1, {
    message: 'SKU cannot be empty',
  })
  @MaxLength(100, {
    message: 'SKU must not exceed 100 characters',
  })
  sku?: string | null;

  @Transform(({ value }: { value: unknown }) => normalizeEnum(value))
  @IsEnum(ProductType, {
    message: 'Type must be SIMPLE or VARIABLE',
  })
  type!: ProductType;

  @Transform(({ value }: { value: unknown }) => normalizeEnum(value))
  @IsOptional()
  @IsEnum(ProductStatus, {
    message: 'Status must be DRAFT, PUBLISHED or ARCHIVED',
  })
  status?: ProductStatus;

  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsOptional()
  @IsString({
    message: 'Short description must be a string',
  })
  @MaxLength(1000, {
    message: 'Short description must not exceed 1000 characters',
  })
  shortDescription?: string | null;

  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsOptional()
  @IsString({
    message: 'Long description must be a string',
  })
  @MaxLength(50000, {
    message: 'Long description must not exceed 50000 characters',
  })
  longDescription?: string | null;

  @Transform(({ value }: { value: unknown }) => transformNumber(value))
  @IsOptional()
  @IsNumber(
    {
      allowInfinity: false,
      allowNaN: false,
      maxDecimalPlaces: 2,
    },
    {
      message: 'Price must be a valid number with at most 2 decimal places',
    },
  )
  @Min(0, {
    message: 'Price cannot be negative',
  })
  price?: number | null;

  @Transform(({ value }: { value: unknown }) => transformNumber(value))
  @IsOptional()
  @IsNumber(
    {
      allowInfinity: false,
      allowNaN: false,
      maxDecimalPlaces: 2,
    },
    {
      message:
        'Sale price must be a valid number with at most 2 decimal places',
    },
  )
  @Min(0, {
    message: 'Sale price cannot be negative',
  })
  salePrice?: number | null;

  @Type(() => Number)
  @IsOptional()
  @IsInt({
    message: 'Stock must be an integer',
  })
  @Min(0, {
    message: 'Stock cannot be negative',
  })
  stock?: number | null;

  @Type(() => Number)
  @IsOptional()
  @IsInt({
    message: 'Low stock threshold must be an integer',
  })
  @Min(0, {
    message: 'Low stock threshold cannot be negative',
  })
  lowStockThreshold?: number;

  @Transform(({ value }: { value: unknown }) => transformNumber(value))
  @IsOptional()
  @IsNumber(
    {
      allowInfinity: false,
      allowNaN: false,
      maxDecimalPlaces: 3,
    },
    {
      message: 'Weight must be a valid number with at most 3 decimal places',
    },
  )
  @Min(0, {
    message: 'Weight cannot be negative',
  })
  weight?: number | null;

  @IsOptional()
  @IsUUID('4', {
    message: 'Brand ID must be a valid UUID',
  })
  brandId?: string | null;

  @IsOptional()
  @IsArray({
    message: 'Category IDs must be an array',
  })
  @ArrayMaxSize(100, {
    message: 'A product cannot contain more than 100 categories',
  })
  @ArrayUnique({
    message: 'Category IDs must not contain duplicates',
  })
  @IsUUID('4', {
    each: true,
    message: 'Every category ID must be a valid UUID',
  })
  categoryIds?: string[];

  @IsOptional()
  @IsArray({
    message: 'Product media must be an array',
  })
  @ArrayMaxSize(50, {
    message: 'A product cannot contain more than 50 media items',
  })
  @ValidateNested({
    each: true,
  })
  @Type(() => CreateProductMediaDto)
  media?: CreateProductMediaDto[];

  @IsOptional()
  @IsArray({
    message: 'Variants must be an array',
  })
  @ArrayMaxSize(500, {
    message: 'A product cannot contain more than 500 variants',
  })
  @ValidateNested({
    each: true,
  })
  @Type(() => CreateProductVariantDto)
  variants?: CreateProductVariantDto[];

  @IsOptional()
  @IsBoolean({
    message: 'Active flag must be a boolean',
  })
  isActive?: boolean;

  @IsOptional()
  @IsBoolean({
    message: 'Featured flag must be a boolean',
  })
  isFeatured?: boolean;

  @Type(() => Number)
  @IsOptional()
  @IsInt({
    message: 'Sort order must be an integer',
  })
  @Min(0, {
    message: 'Sort order cannot be negative',
  })
  sortOrder?: number;
}
