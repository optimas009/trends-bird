import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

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

export class UpdateMediaDto {
  @Transform(({ value }: { value: unknown }) => normalizeNullableString(value))
  @IsOptional()
  @IsString({ message: 'Alt text must be a string' })
  @MaxLength(500, {
    message: 'Alt text must not exceed 500 characters',
  })
  altText?: string | null;

  @Transform(({ value }: { value: unknown }) => normalizeNullableString(value))
  @IsOptional()
  @IsString({ message: 'Title must be a string' })
  @MaxLength(255, {
    message: 'Title must not exceed 255 characters',
  })
  title?: string | null;
}
