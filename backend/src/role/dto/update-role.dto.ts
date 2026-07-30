import { Transform } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { RoleStatus } from '../../generated/prisma/client';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeStatus(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

export class UpdateRoleDto {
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

  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  @MaxLength(500, {
    message: 'Description must not exceed 500 characters',
  })
  description?: string;

  @Transform(({ value }: { value: unknown }) => normalizeStatus(value))
  @IsOptional()
  @IsEnum(RoleStatus, {
    message: 'Status must be ACTIVE or INACTIVE',
  })
  status?: RoleStatus;

  @IsOptional()
  @IsArray({ message: 'Permission IDs must be an array' })
  @ArrayUnique({
    message: 'Permission IDs must not contain duplicates',
  })
  @IsUUID('4', {
    each: true,
    message: 'Every permission ID must be a valid UUID',
  })
  permissionIds?: string[];

  @IsOptional()
  @IsBoolean({ message: 'Grant all must be a boolean' })
  grantAll?: boolean;
}
