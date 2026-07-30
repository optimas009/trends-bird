import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { CreateProductVariantMediaDto } from './create-product-media.dto';

function normalizeSku(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

function transformNumber(value: unknown): unknown {
  if (value === null || value === undefined || value === '') {
    return value;
  }

  return typeof value === 'number' ? value : Number(value);
}

export class CreateProductVariantDto {
  @IsOptional()
  @IsUUID('4', {
    message: 'Variant ID must be a valid UUID',
  })
  id?: string;

  @Transform(({ value }: { value: unknown }) => normalizeSku(value))
  @IsString({
    message: 'Variant SKU must be a string',
  })
  @MinLength(1, {
    message: 'Variant SKU is required',
  })
  @MaxLength(100, {
    message: 'Variant SKU must not exceed 100 characters',
  })
  sku!: string;

  @IsArray({
    message: 'Attribute value IDs must be an array',
  })
  @ArrayMinSize(1, {
    message: 'A variant requires at least one attribute value',
  })
  @ArrayMaxSize(20, {
    message: 'A variant cannot contain more than 20 attribute values',
  })
  @ArrayUnique({
    message: 'Variant attribute value IDs must not contain duplicates',
  })
  @IsUUID('4', {
    each: true,
    message: 'Every attribute value ID must be a valid UUID',
  })
  attributeValueIds!: string[];

  @Transform(({ value }: { value: unknown }) => transformNumber(value))
  @IsNumber(
    {
      allowInfinity: false,
      allowNaN: false,
      maxDecimalPlaces: 2,
    },
    {
      message:
        'Variant price must be a valid number with at most 2 decimal places',
    },
  )
  @Min(0, {
    message: 'Variant price cannot be negative',
  })
  price!: number;

  @Transform(({ value }: { value: unknown }) => transformNumber(value))
  @IsOptional()
  @IsNumber(
    {
      allowInfinity: false,
      allowNaN: false,
      maxDecimalPlaces: 2,
    },
    {
      message:
        'Variant sale price must be a valid number with at most 2 decimal places',
    },
  )
  @Min(0, {
    message: 'Variant sale price cannot be negative',
  })
  salePrice?: number | null;

  @Type(() => Number)
  @IsInt({
    message: 'Variant stock must be an integer',
  })
  @Min(0, {
    message: 'Variant stock cannot be negative',
  })
  stock!: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt({
    message: 'Low stock threshold must be an integer',
  })
  @Min(0, {
    message: 'Low stock threshold cannot be negative',
  })
  lowStockThreshold?: number;

  @Transform(({ value }: { value: unknown }) => transformNumber(value))
  @IsOptional()
  @IsNumber(
    {
      allowInfinity: false,
      allowNaN: false,
      maxDecimalPlaces: 3,
    },
    {
      message:
        'Variant weight must be a valid number with at most 3 decimal places',
    },
  )
  @Min(0, {
    message: 'Variant weight cannot be negative',
  })
  weight?: number | null;

  @IsOptional()
  @IsBoolean({
    message: 'Variant active flag must be a boolean',
  })
  isActive?: boolean;

  @IsOptional()
  @IsArray({
    message: 'Variant media must be an array',
  })
  @ArrayMaxSize(20, {
    message: 'A variant cannot contain more than 20 media items',
  })
  @ValidateNested({
    each: true,
  })
  @Type(() => CreateProductVariantMediaDto)
  media?: CreateProductVariantMediaDto[];
}
