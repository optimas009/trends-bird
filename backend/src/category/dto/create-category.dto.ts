import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

function trimRequiredString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeNullableString(value: unknown): unknown {
  if (value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    return value;
  }

  const normalizedValue = value.trim();

  return normalizedValue || null;
}

function normalizeSlug(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

export class CreateCategoryDto {
  @Transform(({ value }: { value: unknown }) => trimRequiredString(value))
  @IsString({ message: 'Name must be a string' })
  @MaxLength(150, {
    message: 'Name must not exceed 150 characters',
  })
  name!: string;

  @Transform(({ value }: { value: unknown }) => normalizeSlug(value))
  @IsString({ message: 'Slug must be a string' })
  @MaxLength(160, {
    message: 'Slug must not exceed 160 characters',
  })
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message:
      'Slug may contain lowercase letters, numbers, and single hyphens only',
  })
  slug!: string;

  @Transform(({ value }: { value: unknown }) => normalizeNullableString(value))
  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  @MaxLength(2000, {
    message: 'Description must not exceed 2000 characters',
  })
  description?: string | null;

  @Transform(({ value }: { value: unknown }) => normalizeNullableString(value))
  @IsOptional()
  @IsUUID('4', {
    message: 'Image ID must be a valid UUID',
  })
  imageId?: string | null;

  @Transform(({ value }: { value: unknown }) => normalizeNullableString(value))
  @IsOptional()
  @IsUUID('4', {
    message: 'Parent ID must be a valid UUID',
  })
  parentId?: string | null;

  @IsOptional()
  @IsBoolean({
    message: 'Active status must be a boolean',
  })
  isActive?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt({
    message: 'Sort order must be an integer',
  })
  @Min(0, {
    message: 'Sort order must be at least 0',
  })
  sortOrder?: number;
}
