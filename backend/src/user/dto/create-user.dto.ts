import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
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

function normalizeGender(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

function normalizeOptionalString(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }

  const normalizedValue = value.trim();

  return normalizedValue || undefined;
}

export class CreateUserDto {
  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsString({ message: 'Name must be a string' })
  @IsNotEmpty({ message: 'Name is required' })
  @MinLength(2, {
    message: 'Name must contain at least 2 characters',
  })
  @MaxLength(100, {
    message: 'Name must not exceed 100 characters',
  })
  name!: string;

  @Transform(({ value }: { value: unknown }) => normalizeEmail(value))
  @IsEmail({}, { message: 'Email must be a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  @MaxLength(255, {
    message: 'Email must not exceed 255 characters',
  })
  email!: string;

  @IsString({ message: 'Password must be a string' })
  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(8, {
    message: 'Password must contain at least 8 characters',
  })
  @MaxLength(128, {
    message: 'Password must not exceed 128 characters',
  })
  password!: string;

  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString({ message: 'Phone must be a string' })
  @Matches(/^\+?[1-9]\d{7,14}$/, {
    message: 'Phone must be a valid international phone number',
  })
  phone?: string;

  @Transform(({ value }: { value: unknown }) => normalizeGender(value))
  @IsOptional()
  @IsEnum(Gender, {
    message: 'Gender must be MALE, FEMALE, OTHER, or PREFER_NOT_TO_SAY',
  })
  gender?: Gender;

  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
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
  avatarUrl?: string;

  @IsUUID('4', {
    message: 'Role ID must be a valid UUID',
  })
  roleId!: string;

  @IsOptional()
  @IsBoolean({ message: 'Active status must be a boolean' })
  isActive?: boolean;
}
