import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Gender } from '../../generated/prisma/client';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeEmail(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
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

function normalizeNullableGender(value: unknown): unknown {
  if (value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    return value;
  }

  const normalizedValue = value.trim().toUpperCase();

  return normalizedValue || null;
}

export class UpdateUserDto {
  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsOptional()
  @IsString({ message: 'Name must be a string' })
  @MinLength(2, {
    message: 'Name must contain at least 2 characters',
  })
  @MaxLength(100, {
    message: 'Name must not exceed 100 characters',
  })
  name?: string;

  @Transform(({ value }: { value: unknown }) => normalizeEmail(value))
  @IsOptional()
  @IsEmail({}, { message: 'Email must be a valid email address' })
  @MaxLength(255, {
    message: 'Email must not exceed 255 characters',
  })
  email?: string;

  @IsOptional()
  @IsString({ message: 'Password must be a string' })
  @MinLength(8, {
    message: 'Password must contain at least 8 characters',
  })
  @MaxLength(128, {
    message: 'Password must not exceed 128 characters',
  })
  password?: string;

  @Transform(({ value }: { value: unknown }) => normalizeNullableString(value))
  @IsOptional()
  @IsString({ message: 'Phone must be a string' })
  @Matches(/^\+?[1-9]\d{7,14}$/, {
    message: 'Phone must be a valid international phone number',
  })
  phone?: string | null;

  @Transform(({ value }: { value: unknown }) => normalizeNullableGender(value))
  @IsOptional()
  @IsEnum(Gender, {
    message: 'Gender must be MALE, FEMALE, OTHER, or PREFER_NOT_TO_SAY',
  })
  gender?: Gender | null;

  @Transform(({ value }: { value: unknown }) => normalizeNullableString(value))
  @IsOptional()
  @IsUrl(
    {
      require_protocol: true,
    },
    {
      message: 'Avatar URL must be a valid URL',
    },
  )
  @MaxLength(2048, {
    message: 'Avatar URL must not exceed 2048 characters',
  })
  avatarUrl?: string | null;

  @IsOptional()
  @IsUUID('4', {
    message: 'Role ID must be a valid UUID',
  })
  roleId?: string;

  @IsOptional()
  @IsBoolean({ message: 'Active status must be a boolean' })
  isActive?: boolean;
}
