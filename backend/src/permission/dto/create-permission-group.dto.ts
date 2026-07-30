import { Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeActions(value: unknown): unknown {
  if (!Array.isArray(value)) {
    return value;
  }

  return value.map((action: unknown) =>
    typeof action === 'string' ? action.trim().toLowerCase() : action,
  );
}

export class CreatePermissionGroupDto {
  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsString({ message: 'Name must be a string' })
  @IsNotEmpty({ message: 'Name is required' })
  @MinLength(2, {
    message: 'Name must contain at least 2 characters',
  })
  @MaxLength(50, {
    message: 'Name must not exceed 50 characters',
  })
  name!: string;

  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  @MaxLength(500, {
    message: 'Description must not exceed 500 characters',
  })
  description?: string;

  @Transform(({ value }: { value: unknown }) => normalizeActions(value))
  @IsArray({ message: 'Actions must be an array' })
  @ArrayNotEmpty({ message: 'At least one action is required' })
  @ArrayUnique({ message: 'Actions must not contain duplicates' })
  @IsString({
    each: true,
    message: 'Every action must be a string',
  })
  @Matches(/^[a-z][a-z0-9-]*$/, {
    each: true,
    message: 'Each action must use lowercase letters, numbers, or hyphens',
  })
  @MaxLength(50, {
    each: true,
    message: 'Each action must not exceed 50 characters',
  })
  actions!: string[];
}
