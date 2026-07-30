import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  Matches,
} from 'class-validator';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeSlug(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

export class CreateAttributeValueDto {
  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsString({ message: 'Value must be a string' })
  @MinLength(1, {
    message: 'Value is required',
  })
  @MaxLength(150, {
    message: 'Value must not exceed 150 characters',
  })
  value!: string;

  @Transform(({ value }: { value: unknown }) => normalizeSlug(value))
  @IsString({ message: 'Slug must be a string' })
  @MaxLength(160, {
    message: 'Slug must not exceed 160 characters',
  })
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message:
      'Slug may contain lowercase letters, numbers and single hyphens only',
  })
  slug!: string;

  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsOptional()
  @IsString({ message: 'Reference value must be a string' })
  @MaxLength(500, {
    message: 'Reference value must not exceed 500 characters',
  })
  referenceValue?: string | null;

  @IsOptional()
  @IsUUID('4', {
    message: 'Media ID must be a valid UUID',
  })
  mediaId?: string | null;

  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'Sort order must be an integer' })
  @Min(0, {
    message: 'Sort order cannot be negative',
  })
  sortOrder?: number;
}
