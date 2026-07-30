import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function parseBoolean(value: unknown): unknown {
  if (value === true || value === 'true') {
    return true;
  }

  if (value === false || value === 'false') {
    return false;
  }

  return value;
}

export class UserQueryDto {
  @Transform(({ value }: { value: unknown }) => trimString(value))
  @IsOptional()
  @IsString({ message: 'Search must be a string' })
  @MaxLength(100, {
    message: 'Search must not exceed 100 characters',
  })
  search?: string;

  @IsOptional()
  @IsUUID('4', {
    message: 'Role ID must be a valid UUID',
  })
  roleId?: string;

  @Transform(({ value }: { value: unknown }) => parseBoolean(value))
  @IsOptional()
  @IsBoolean({
    message: 'Active status must be true or false',
  })
  isActive?: boolean;

  @Type(() => Number)
  @IsInt({ message: 'Page must be an integer' })
  @Min(1, { message: 'Page must be at least 1' })
  page = 1;

  @Type(() => Number)
  @IsInt({ message: 'Limit must be an integer' })
  @Min(1, { message: 'Limit must be at least 1' })
  @Max(100, {
    message: 'Limit must not exceed 100',
  })
  limit = 10;
}
