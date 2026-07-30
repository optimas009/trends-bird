import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { UploadApiResponse } from 'cloudinary';
import { randomUUID } from 'node:crypto';
import { MediaType, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CLOUDINARY_CLIENT,
  type CloudinaryClient,
} from './cloudinary.provider';
import { MediaQueryDto } from './dto/media-query.dto';
import { UpdateMediaDto } from './dto/update-media.dto';
import {
  ALLOWED_MEDIA_MIME_TYPES,
  MEDIA_MAX_FILE_SIZE,
  MEDIA_MAX_FILES_PER_REQUEST,
} from './media.constants';

type CloudinaryResourceType = 'image' | 'video';

interface ValidatedFile {
  file: Express.Multer.File;
  detectedMimeType: string;
  detectedExtension: string;
  mediaType: MediaType;
  resourceType: CloudinaryResourceType;
}

interface UploadedAsset {
  uploadResult: UploadApiResponse;
  validatedFile: ValidatedFile;
  generatedFileName: string;
}

interface CloudinaryDestroyResult {
  result: string;
}

@Injectable()
export class MediaService {
  private readonly cloudinaryFolder: string;

  private readonly thumbnailTransformation = 'w_300,h_300,c_fill,g_auto';

  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOUDINARY_CLIENT)
    private readonly cloudinary: CloudinaryClient,
  ) {
    this.cloudinaryFolder =
      process.env.CLOUDINARY_FOLDER?.trim() || 'trends-bird-admin/media';
  }

  async uploadMany(
    files: Express.Multer.File[] | undefined,
    uploadedById: string,
  ) {
    if (!files?.length) {
      throw new BadRequestException('At least one media file is required');
    }

    if (files.length > MEDIA_MAX_FILES_PER_REQUEST) {
      throw new BadRequestException(
        `A maximum of ${MEDIA_MAX_FILES_PER_REQUEST} files can be uploaded per request`,
      );
    }

    const validatedFiles: ValidatedFile[] = [];

    for (const file of files) {
      validatedFiles.push(await this.validateFile(file));
    }

    const uploadedAssets: UploadedAsset[] = [];

    try {
      for (const validatedFile of validatedFiles) {
        const generatedName = randomUUID();

        const uploadResult = await this.uploadToCloudinary(
          validatedFile.file.buffer,
          validatedFile.resourceType,
          generatedName,
        );

        const extension =
          uploadResult.format || validatedFile.detectedExtension;

        uploadedAssets.push({
          uploadResult,
          validatedFile,
          generatedFileName: `${generatedName}.${extension}`,
        });
      }
    } catch {
      await this.cleanupCloudinaryAssets(uploadedAssets);

      throw new BadGatewayException(
        'One or more files could not be uploaded to Cloudinary',
      );
    }

    try {
      return await this.prisma.$transaction(
        uploadedAssets.map((asset) => {
          const thumbnailUrl =
            asset.validatedFile.mediaType === MediaType.IMAGE
              ? this.createThumbnailUrl(asset.uploadResult.public_id)
              : null;

          const data: Prisma.MediaUncheckedCreateInput = {
            fileName: asset.generatedFileName,
            originalName: asset.validatedFile.file.originalname,
            storedPath: asset.uploadResult.public_id,
            publicUrl: asset.uploadResult.secure_url,
            mimeType: asset.validatedFile.detectedMimeType,
            type: asset.validatedFile.mediaType,
            size: asset.uploadResult.bytes ?? asset.validatedFile.file.size,
            width: asset.uploadResult.width ?? null,
            height: asset.uploadResult.height ?? null,
            thumbnailPath: thumbnailUrl ? this.thumbnailTransformation : null,
            thumbnailUrl,
            uploadedById,
          };

          return this.prisma.media.create({
            data,
            include: {
              uploadedBy: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
            },
          });
        }),
      );
    } catch {
      await this.cleanupCloudinaryAssets(uploadedAssets);

      throw new InternalServerErrorException(
        'Media records could not be saved',
      );
    }
  }

  async findAll(query: MediaQueryDto) {
    const { page, limit, search, type } = query;

    const where: Prisma.MediaWhereInput = {
      ...(type ? { type } : {}),
      ...(search
        ? {
            OR: [
              {
                originalName: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
              {
                fileName: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
              {
                title: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
              {
                altText: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.media.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
        include: {
          uploadedBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      }),
      this.prisma.media.count({ where }),
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const media = await this.prisma.media.findUnique({
      where: { id },
      include: {
        uploadedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!media) {
      throw new NotFoundException('Media was not found');
    }

    return media;
  }

  async update(id: string, dto: UpdateMediaDto) {
    await this.findOne(id);

    return this.prisma.media.update({
      where: { id },
      data: {
        ...(dto.altText !== undefined ? { altText: dto.altText } : {}),
        ...(dto.title !== undefined ? { title: dto.title } : {}),
      },
      include: {
        uploadedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  }

  async remove(id: string) {
    const media = await this.prisma.media.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            productAttachments: true,
            variantAttachments: true,
            attributeValues: true,
            categories: true,
            brands: true,
          },
        },
      },
    });

    if (!media) {
      throw new NotFoundException('Media was not found');
    }

    if (
      media._count.productAttachments > 0 ||
      media._count.variantAttachments > 0 ||
      media._count.attributeValues > 0 ||
      media._count.categories > 0 ||
      media._count.brands > 0
    ) {
      throw new ConflictException(
        'Media cannot be deleted while attached to a product, variant, attribute value, category, or brand',
      );
    }

    try {
      await this.prisma.media.delete({
        where: { id },
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2003' || error.code === 'P2014') {
          throw new ConflictException(
            'Media cannot be deleted while it is still in use',
          );
        }

        if (error.code === 'P2025') {
          throw new NotFoundException('Media was not found');
        }
      }

      throw new InternalServerErrorException(
        'The media database record could not be deleted',
      );
    }

    try {
      await this.destroyCloudinaryAsset(media.storedPath, media.type);
    } catch {
      try {
        await this.restoreMediaRecord(media);
      } catch {
        throw new InternalServerErrorException(
          'Cloudinary deletion failed and the media database record could not be restored',
        );
      }

      throw new BadGatewayException(
        'Cloudinary deletion failed; the media database record was restored',
      );
    }

    return {
      message: 'Media deleted successfully',
    };
  }

  private async restoreMediaRecord(media: {
    id: string;
    fileName: string;
    originalName: string;
    storedPath: string;
    publicUrl: string;
    mimeType: string;
    type: MediaType;
    size: number;
    width: number | null;
    height: number | null;
    thumbnailPath: string | null;
    thumbnailUrl: string | null;
    altText: string | null;
    title: string | null;
    uploadedById: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): Promise<void> {
    const uploaderStillExists = media.uploadedById
      ? await this.prisma.user.findUnique({
          where: { id: media.uploadedById },
          select: { id: true },
        })
      : null;

    await this.prisma.media.create({
      data: {
        id: media.id,
        fileName: media.fileName,
        originalName: media.originalName,
        storedPath: media.storedPath,
        publicUrl: media.publicUrl,
        mimeType: media.mimeType,
        type: media.type,
        size: media.size,
        width: media.width,
        height: media.height,
        thumbnailPath: media.thumbnailPath,
        thumbnailUrl: media.thumbnailUrl,
        altText: media.altText,
        title: media.title,
        uploadedById: uploaderStillExists?.id ?? null,
        createdAt: media.createdAt,
        updatedAt: media.updatedAt,
      } as Prisma.MediaUncheckedCreateInput,
    });
  }

  private async validateFile(
    file: Express.Multer.File,
  ): Promise<ValidatedFile> {
    if (!file.buffer?.length) {
      throw new BadRequestException(
        `${file.originalname}: the uploaded file is empty`,
      );
    }

    if (file.size > MEDIA_MAX_FILE_SIZE) {
      throw new BadRequestException(
        `${file.originalname}: file size exceeds the 20 MB limit`,
      );
    }

    // file-type is ESM-only. A dynamic import keeps the compiled CommonJS
    // Nest application compatible with the package at runtime.
    const { fileTypeFromBuffer } = await import('file-type');
    const detectedType = await fileTypeFromBuffer(file.buffer);

    if (!detectedType || !ALLOWED_MEDIA_MIME_TYPES.has(detectedType.mime)) {
      throw new BadRequestException(
        `${file.originalname}: unsupported or unrecognized file type`,
      );
    }

    const isImage = detectedType.mime.startsWith('image/');

    return {
      file,
      detectedMimeType: detectedType.mime,
      detectedExtension: detectedType.ext,
      mediaType: isImage ? MediaType.IMAGE : MediaType.VIDEO,
      resourceType: isImage ? 'image' : 'video',
    };
  }

  private uploadToCloudinary(
    buffer: Buffer,
    resourceType: CloudinaryResourceType,
    publicId: string,
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      const uploadStream = this.cloudinary.uploader.upload_stream(
        {
          folder: this.cloudinaryFolder,
          public_id: publicId,
          resource_type: resourceType,
          overwrite: false,
        },
        (error, result) => {
          if (error) {
            reject(this.toError(error, 'Cloudinary upload failed'));
            return;
          }

          if (!result) {
            reject(new Error('Cloudinary did not return an upload result'));
            return;
          }

          resolve(result);
        },
      );

      uploadStream.end(buffer);
    });
  }

  private createThumbnailUrl(publicId: string): string {
    return this.cloudinary.url(publicId, {
      secure: true,
      resource_type: 'image',
      transformation: [
        {
          width: 300,
          height: 300,
          crop: 'fill',
          gravity: 'auto',
        },
      ],
    });
  }

  private async destroyCloudinaryAsset(
    publicId: string,
    mediaType: MediaType,
  ): Promise<void> {
    const response: unknown = await this.cloudinary.uploader.destroy(publicId, {
      resource_type: mediaType === MediaType.IMAGE ? 'image' : 'video',
      invalidate: true,
    });

    if (!this.isCloudinaryDestroyResult(response)) {
      throw new Error('Cloudinary returned an invalid deletion response');
    }

    if (response.result !== 'ok' && response.result !== 'not found') {
      throw new Error(`Cloudinary deletion failed: ${response.result}`);
    }
  }

  private async cleanupCloudinaryAssets(
    assets: UploadedAsset[],
  ): Promise<void> {
    await Promise.allSettled(
      assets.map((asset) =>
        this.destroyCloudinaryAsset(
          asset.uploadResult.public_id,
          asset.validatedFile.mediaType,
        ),
      ),
    );
  }

  private isCloudinaryDestroyResult(
    value: unknown,
  ): value is CloudinaryDestroyResult {
    if (typeof value !== 'object' || value === null) {
      return false;
    }

    const record = value as Record<string, unknown>;

    return typeof record.result === 'string';
  }

  private toError(reason: unknown, fallbackMessage: string): Error {
    if (reason instanceof Error) {
      return reason;
    }

    if (typeof reason === 'object' && reason !== null) {
      const record = reason as Record<string, unknown>;

      if (typeof record.message === 'string') {
        return new Error(record.message);
      }
    }

    if (typeof reason === 'string') {
      return new Error(reason);
    }

    return new Error(fallbackMessage);
  }
}
