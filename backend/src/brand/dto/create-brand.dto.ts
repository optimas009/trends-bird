import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  Matches,
} from 'class-validator';
import { BrandStatus } from '../../generated/prisma/client';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeSlug(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

function normalizeStatus(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

export class CreateBrandDto {
  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsString({ message: 'Name must be a string' })
  @MinLength(2, {
    message: 'Name must contain at least 2 characters',
  })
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
      'Slug may contain lowercase letters, numbers and single hyphens only',
  })
  slug!: string;

  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  @MaxLength(2000, {
    message: 'Description must not exceed 2000 characters',
  })
  description?: string | null;

  @IsOptional()
  @IsUUID('4', {
    message: 'Logo ID must be a valid UUID',
  })
  logoId?: string | null;

  @Transform(({ value }: { value: unknown }) => normalizeStatus(value))
  @IsOptional()
  @IsEnum(BrandStatus, {
    message: 'Status must be ACTIVE or INACTIVE',
  })
  status?: BrandStatus;
}
