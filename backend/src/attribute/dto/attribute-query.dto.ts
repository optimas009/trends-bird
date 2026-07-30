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
import { AttributeType } from '../../generated/prisma/client';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeType(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

export class AttributeQueryDto {
  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsOptional()
  @IsString({ message: 'Search must be a string' })
  @MaxLength(100, {
    message: 'Search must not exceed 100 characters',
  })
  search?: string;

  @Transform(({ value }: { value: unknown }) => normalizeType(value))
  @IsOptional()
  @IsEnum(AttributeType, {
    message:
      'Type must be DROPDOWN, RADIO, CHECKBOX, COLOR_SWATCH or IMAGE_SWATCH',
  })
  type?: AttributeType;

  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'Page must be an integer' })
  @Min(1, {
    message: 'Page must be at least 1',
  })
  page: number = 1;

  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'Limit must be an integer' })
  @Min(1, {
    message: 'Limit must be at least 1',
  })
  @Max(100, {
    message: 'Limit must not exceed 100',
  })
  limit: number = 20;
}
