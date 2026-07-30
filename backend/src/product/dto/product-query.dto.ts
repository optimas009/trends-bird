import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ProductStatus, ProductType } from '../../generated/prisma/client';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeEnum(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

function transformBoolean(value: unknown): unknown {
  if (value === 'true' || value === true) {
    return true;
  }

  if (value === 'false' || value === false) {
    return false;
  }

  return value;
}

export class ProductQueryDto {
  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsOptional()
  @IsString({
    message: 'Search must be a string',
  })
  @MaxLength(100, {
    message: 'Search must not exceed 100 characters',
  })
  search?: string;

  @IsOptional()
  @IsUUID('4', {
    message: 'Category ID must be a valid UUID',
  })
  categoryId?: string;

  @IsOptional()
  @IsUUID('4', {
    message: 'Brand ID must be a valid UUID',
  })
  brandId?: string;

  @Transform(({ value }: { value: unknown }) => normalizeEnum(value))
  @IsOptional()
  @IsEnum(ProductStatus, {
    message: 'Status must be DRAFT, PUBLISHED or ARCHIVED',
  })
  status?: ProductStatus;

  @Transform(({ value }: { value: unknown }) => normalizeEnum(value))
  @IsOptional()
  @IsEnum(ProductType, {
    message: 'Type must be SIMPLE or VARIABLE',
  })
  type?: ProductType;

  @Transform(({ value }: { value: unknown }) => transformBoolean(value))
  @IsOptional()
  @IsBoolean({
    message: 'Active filter must be true or false',
  })
  isActive?: boolean;

  @IsOptional()
  @IsIn(['createdAt', 'updatedAt', 'name', 'price', 'stock', 'sortOrder'])
  sortBy: 'createdAt' | 'updatedAt' | 'name' | 'price' | 'stock' | 'sortOrder' =
    'createdAt';

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'desc';

  @Type(() => Number)
  @IsOptional()
  @IsInt({
    message: 'Page must be an integer',
  })
  @Min(1, {
    message: 'Page must be at least 1',
  })
  page: number = 1;

  @Type(() => Number)
  @IsOptional()
  @IsInt({
    message: 'Limit must be an integer',
  })
  @Min(1, {
    message: 'Limit must be at least 1',
  })
  @Max(100, {
    message: 'Limit must not exceed 100',
  })
  limit: number = 20;
}
