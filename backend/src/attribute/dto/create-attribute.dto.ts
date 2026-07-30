import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  Matches,
  ValidateNested,
} from 'class-validator';
import { AttributeType } from '../../generated/prisma/client';
import { CreateAttributeValueDto } from './create-attribute-value.dto';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeSlug(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

function normalizeType(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

export class CreateAttributeDto {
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

  @Transform(({ value }: { value: unknown }) => normalizeType(value))
  @IsEnum(AttributeType, {
    message:
      'Type must be DROPDOWN, RADIO, CHECKBOX, COLOR_SWATCH or IMAGE_SWATCH',
  })
  type!: AttributeType;

  @IsOptional()
  @IsArray({ message: 'Values must be an array' })
  @ArrayMaxSize(100, {
    message: 'An attribute cannot contain more than 100 values',
  })
  @ValidateNested({ each: true })
  @Type(() => CreateAttributeValueDto)
  values?: CreateAttributeValueDto[];
}
