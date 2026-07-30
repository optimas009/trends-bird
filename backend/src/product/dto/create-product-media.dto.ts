import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsUUID, Min } from 'class-validator';

export class CreateProductMediaDto {
  @IsUUID('4', {
    message: 'Media ID must be a valid UUID',
  })
  mediaId!: string;

  @IsOptional()
  @IsUUID('4', {
    message: 'Attribute value ID must be a valid UUID',
  })
  attributeValueId?: string;

  @IsOptional()
  @IsBoolean({
    message: 'Thumbnail flag must be a boolean',
  })
  isThumbnail?: boolean;

  @IsOptional()
  @IsBoolean({
    message: 'Gallery flag must be a boolean',
  })
  isGallery?: boolean;

  @Type(() => Number)
  @IsOptional()
  @IsInt({
    message: 'Sort order must be an integer',
  })
  @Min(0, {
    message: 'Sort order cannot be negative',
  })
  sortOrder?: number;
}

export class CreateProductVariantMediaDto {
  @IsUUID('4', {
    message: 'Media ID must be a valid UUID',
  })
  mediaId!: string;

  @IsOptional()
  @IsBoolean({
    message: 'Variant thumbnail flag must be a boolean',
  })
  isThumbnail?: boolean;

  @IsOptional()
  @IsBoolean({
    message: 'Variant gallery flag must be a boolean',
  })
  isGallery?: boolean;

  @Type(() => Number)
  @IsOptional()
  @IsInt({
    message: 'Sort order must be an integer',
  })
  @Min(0, {
    message: 'Sort order cannot be negative',
  })
  sortOrder?: number;
}
