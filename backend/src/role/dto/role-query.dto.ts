import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { RoleStatus } from '../../generated/prisma/client';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeStatus(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

export class RoleQueryDto {
  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsOptional()
  @IsString({ message: 'Search must be a string' })
  @MaxLength(100, {
    message: 'Search must not exceed 100 characters',
  })
  search?: string;

  @Transform(({ value }: { value: unknown }) => normalizeStatus(value))
  @IsOptional()
  @IsEnum(RoleStatus, {
    message: 'Status must be ACTIVE or INACTIVE',
  })
  status?: RoleStatus;

  @Type(() => Number)
  @IsInt({ message: 'Page must be an integer' })
  @Min(1, { message: 'Page must be at least 1' })
  page = 1;

  @Type(() => Number)
  @IsInt({ message: 'Limit must be an integer' })
  @Min(1, { message: 'Limit must be at least 1' })
  @Max(100, { message: 'Limit must not exceed 100' })
  limit = 10;
}
