import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AttributeType, MediaType, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AttributeQueryDto } from './dto/attribute-query.dto';
import { CreateAttributeValueDto } from './dto/create-attribute-value.dto';
import { CreateAttributeDto } from './dto/create-attribute.dto';
import { UpdateAttributeValueDto } from './dto/update-attribute-value.dto';
import { UpdateAttributeDto } from './dto/update-attribute.dto';

const mediaSelect = {
  id: true,
  publicUrl: true,
  thumbnailUrl: true,
  altText: true,
  title: true,
  type: true,
  mimeType: true,
} satisfies Prisma.MediaSelect;

const attributeDetailInclude = {
  values: {
    orderBy: [
      {
        sortOrder: 'asc',
      },
      {
        createdAt: 'asc',
      },
    ],
    include: {
      media: {
        select: mediaSelect,
      },
      _count: {
        select: {
          variantValues: true,
          productMediaAttachments: true,
        },
      },
    },
  },
  _count: {
    select: {
      values: true,
    },
  },
} satisfies Prisma.AttributeInclude;

@Injectable()
export class AttributeService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createDto: CreateAttributeDto) {
    await this.ensureNameAvailable(createDto.name);
    await this.ensureSlugAvailable(createDto.slug);

    const values = createDto.values ?? [];

    this.ensureInputValuesAreUnique(values);

    for (const valueDto of values) {
      await this.validateValueForType(
        createDto.type,
        valueDto.referenceValue,
        valueDto.mediaId,
      );
    }

    try {
      return await this.prisma.attribute.create({
        data: {
          name: createDto.name,
          slug: createDto.slug,
          type: createDto.type,
          values:
            values.length > 0
              ? {
                  create: values.map((valueDto) => ({
                    value: valueDto.value,
                    slug: valueDto.slug,
                    referenceValue: valueDto.referenceValue ?? null,
                    sortOrder: valueDto.sortOrder ?? 0,
                    ...(valueDto.mediaId
                      ? {
                          media: {
                            connect: {
                              id: valueDto.mediaId,
                            },
                          },
                        }
                      : {}),
                  })),
                }
              : undefined,
        },
        include: attributeDetailInclude,
      });
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  async findAll(query: AttributeQueryDto) {
    const page = query.page;
    const limit = query.limit;
    const skip = (page - 1) * limit;

    const where: Prisma.AttributeWhereInput = {};

    if (query.type !== undefined) {
      where.type = query.type;
    }

    if (query.search) {
      where.OR = [
        {
          name: {
            contains: query.search,
            mode: 'insensitive',
          },
        },
        {
          slug: {
            contains: query.search,
            mode: 'insensitive',
          },
        },
        {
          values: {
            some: {
              value: {
                contains: query.search,
                mode: 'insensitive',
              },
            },
          },
        },
      ];
    }

    const [attributes, total] = await this.prisma.$transaction([
      this.prisma.attribute.findMany({
        where,
        skip,
        take: limit,
        orderBy: [
          {
            name: 'asc',
          },
          {
            createdAt: 'desc',
          },
        ],
        include: {
          _count: {
            select: {
              values: true,
            },
          },
        },
      }),
      this.prisma.attribute.count({
        where,
      }),
    ]);

    return {
      data: attributes,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const attribute = await this.prisma.attribute.findUnique({
      where: {
        id,
      },
      include: attributeDetailInclude,
    });

    if (!attribute) {
      throw new NotFoundException('Attribute not found');
    }

    return attribute;
  }

  async update(id: string, updateDto: UpdateAttributeDto) {
    const existingAttribute = await this.prisma.attribute.findUnique({
      where: {
        id,
      },
      include: {
        values: {
          select: {
            referenceValue: true,
            mediaId: true,
          },
        },
      },
    });

    if (!existingAttribute) {
      throw new NotFoundException('Attribute not found');
    }

    if (
      updateDto.name !== undefined &&
      updateDto.name !== existingAttribute.name
    ) {
      await this.ensureNameAvailable(updateDto.name, id);
    }

    if (
      updateDto.slug !== undefined &&
      updateDto.slug !== existingAttribute.slug
    ) {
      await this.ensureSlugAvailable(updateDto.slug, id);
    }

    if (
      updateDto.type !== undefined &&
      updateDto.type !== existingAttribute.type
    ) {
      for (const value of existingAttribute.values) {
        await this.validateValueForType(
          updateDto.type,
          value.referenceValue,
          value.mediaId,
        );
      }
    }

    const data: Prisma.AttributeUpdateInput = {};

    if (updateDto.name !== undefined) {
      data.name = updateDto.name;
    }

    if (updateDto.slug !== undefined) {
      data.slug = updateDto.slug;
    }

    if (updateDto.type !== undefined) {
      data.type = updateDto.type;
    }

    try {
      return await this.prisma.attribute.update({
        where: {
          id,
        },
        data,
        include: attributeDetailInclude,
      });
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  async remove(id: string) {
    const attribute = await this.prisma.attribute.findUnique({
      where: {
        id,
      },
      select: {
        id: true,
      },
    });

    if (!attribute) {
      throw new NotFoundException('Attribute not found');
    }

    const referencedValueCount = await this.prisma.attributeValue.count({
      where: {
        attributeId: id,
        OR: [
          {
            variantValues: {
              some: {},
            },
          },
          {
            productMediaAttachments: {
              some: {},
            },
          },
        ],
      },
    });

    if (referencedValueCount > 0) {
      throw new ConflictException(
        'Attribute cannot be deleted while product variants or media attachments reference its values',
      );
    }

    try {
      await this.prisma.attribute.delete({
        where: {
          id,
        },
      });

      return {
        message: 'Attribute deleted successfully',
      };
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  async addValue(attributeId: string, createDto: CreateAttributeValueDto) {
    const attribute = await this.prisma.attribute.findUnique({
      where: {
        id: attributeId,
      },
      select: {
        id: true,
        type: true,
      },
    });

    if (!attribute) {
      throw new NotFoundException('Attribute not found');
    }

    await this.ensureValueAvailable(
      attributeId,
      createDto.value,
      createDto.slug,
    );

    await this.validateValueForType(
      attribute.type,
      createDto.referenceValue,
      createDto.mediaId,
    );

    try {
      return await this.prisma.attributeValue.create({
        data: {
          attribute: {
            connect: {
              id: attributeId,
            },
          },
          value: createDto.value,
          slug: createDto.slug,
          referenceValue: createDto.referenceValue ?? null,
          sortOrder: createDto.sortOrder ?? 0,
          ...(createDto.mediaId
            ? {
                media: {
                  connect: {
                    id: createDto.mediaId,
                  },
                },
              }
            : {}),
        },
        include: {
          media: {
            select: mediaSelect,
          },
          attribute: true,
          _count: {
            select: {
              variantValues: true,
              productMediaAttachments: true,
            },
          },
        },
      });
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  async updateValue(
    attributeId: string,
    valueId: string,
    updateDto: UpdateAttributeValueDto,
  ) {
    const existingValue = await this.prisma.attributeValue.findFirst({
      where: {
        id: valueId,
        attributeId,
      },
      include: {
        attribute: {
          select: {
            id: true,
            type: true,
          },
        },
      },
    });

    if (!existingValue) {
      throw new NotFoundException('Attribute value not found');
    }

    const finalValue = updateDto.value ?? existingValue.value;
    const finalSlug = updateDto.slug ?? existingValue.slug;
    const finalReferenceValue =
      updateDto.referenceValue !== undefined
        ? updateDto.referenceValue
        : existingValue.referenceValue;
    const finalMediaId =
      updateDto.mediaId !== undefined
        ? updateDto.mediaId
        : existingValue.mediaId;

    if (
      finalValue !== existingValue.value ||
      finalSlug !== existingValue.slug
    ) {
      await this.ensureValueAvailable(
        attributeId,
        finalValue,
        finalSlug,
        valueId,
      );
    }

    await this.validateValueForType(
      existingValue.attribute.type,
      finalReferenceValue,
      finalMediaId,
    );

    const data: Prisma.AttributeValueUpdateInput = {};

    if (updateDto.value !== undefined) {
      data.value = updateDto.value;
    }

    if (updateDto.slug !== undefined) {
      data.slug = updateDto.slug;
    }

    if (updateDto.referenceValue !== undefined) {
      data.referenceValue = updateDto.referenceValue;
    }

    if (updateDto.sortOrder !== undefined) {
      data.sortOrder = updateDto.sortOrder;
    }

    if (updateDto.mediaId !== undefined) {
      data.media =
        updateDto.mediaId === null
          ? {
              disconnect: true,
            }
          : {
              connect: {
                id: updateDto.mediaId,
              },
            };
    }

    try {
      return await this.prisma.attributeValue.update({
        where: {
          id: valueId,
        },
        data,
        include: {
          media: {
            select: mediaSelect,
          },
          attribute: true,
          _count: {
            select: {
              variantValues: true,
              productMediaAttachments: true,
            },
          },
        },
      });
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  async removeValue(attributeId: string, valueId: string) {
    const existingValue = await this.prisma.attributeValue.findFirst({
      where: {
        id: valueId,
        attributeId,
      },
      select: {
        id: true,
        _count: {
          select: {
            variantValues: true,
            productMediaAttachments: true,
          },
        },
      },
    });

    if (!existingValue) {
      throw new NotFoundException('Attribute value not found');
    }

    if (
      existingValue._count.variantValues > 0 ||
      existingValue._count.productMediaAttachments > 0
    ) {
      throw new ConflictException(
        'Attribute value cannot be deleted while product variants or media attachments reference it',
      );
    }

    try {
      await this.prisma.attributeValue.delete({
        where: {
          id: valueId,
        },
      });

      return {
        message: 'Attribute value deleted successfully',
      };
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  private ensureInputValuesAreUnique(values: CreateAttributeValueDto[]): void {
    const valueNames = new Set<string>();
    const slugs = new Set<string>();

    for (const valueDto of values) {
      const normalizedValue = valueDto.value.toLowerCase();

      if (valueNames.has(normalizedValue)) {
        throw new ConflictException(
          'Attribute values must be unique within the attribute',
        );
      }

      if (slugs.has(valueDto.slug)) {
        throw new ConflictException(
          'Attribute value slugs must be unique within the attribute',
        );
      }

      valueNames.add(normalizedValue);
      slugs.add(valueDto.slug);
    }
  }

  private async validateValueForType(
    type: AttributeType,
    referenceValue?: string | null,
    mediaId?: string | null,
  ): Promise<void> {
    if (type === AttributeType.COLOR_SWATCH) {
      if (!referenceValue) {
        throw new BadRequestException(
          'Colour swatch values require a reference value',
        );
      }

      if (!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(referenceValue)) {
        throw new BadRequestException(
          'Colour swatch reference value must be a valid hexadecimal colour',
        );
      }
    }

    if (type === AttributeType.IMAGE_SWATCH && !mediaId) {
      throw new BadRequestException(
        'Image swatch values require a media image',
      );
    }

    if (mediaId) {
      const media = await this.prisma.media.findUnique({
        where: {
          id: mediaId,
        },
        select: {
          id: true,
          type: true,
        },
      });

      if (!media) {
        throw new BadRequestException('Attribute value media does not exist');
      }

      if (media.type !== MediaType.IMAGE) {
        throw new BadRequestException(
          'Attribute value media must reference an image',
        );
      }
    }
  }

  private async ensureNameAvailable(
    name: string,
    excludedId?: string,
  ): Promise<void> {
    const existingAttribute = await this.prisma.attribute.findFirst({
      where: {
        name: {
          equals: name,
          mode: 'insensitive',
        },
        ...(excludedId
          ? {
              id: {
                not: excludedId,
              },
            }
          : {}),
      },
      select: {
        id: true,
      },
    });

    if (existingAttribute) {
      throw new ConflictException('An attribute with this name already exists');
    }
  }

  private async ensureSlugAvailable(
    slug: string,
    excludedId?: string,
  ): Promise<void> {
    const existingAttribute = await this.prisma.attribute.findFirst({
      where: {
        slug,
        ...(excludedId
          ? {
              id: {
                not: excludedId,
              },
            }
          : {}),
      },
      select: {
        id: true,
      },
    });

    if (existingAttribute) {
      throw new ConflictException('An attribute with this slug already exists');
    }
  }

  private async ensureValueAvailable(
    attributeId: string,
    value: string,
    slug: string,
    excludedId?: string,
  ): Promise<void> {
    const existingValue = await this.prisma.attributeValue.findFirst({
      where: {
        attributeId,
        ...(excludedId
          ? {
              id: {
                not: excludedId,
              },
            }
          : {}),
        OR: [
          {
            value: {
              equals: value,
              mode: 'insensitive',
            },
          },
          {
            slug,
          },
        ],
      },
      select: {
        id: true,
        value: true,
        slug: true,
      },
    });

    if (!existingValue) {
      return;
    }

    if (existingValue.value.toLowerCase() === value.toLowerCase()) {
      throw new ConflictException(
        'This value already exists within the attribute',
      );
    }

    throw new ConflictException(
      'This value slug already exists within the attribute',
    );
  }

  private handleDatabaseError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        const target = error.meta?.target;

        const fields: string[] = Array.isArray(target)
          ? target.filter((field): field is string => typeof field === 'string')
          : typeof target === 'string'
            ? [target]
            : [];

        if (fields.some((field) => field.includes('name'))) {
          throw new ConflictException(
            'An attribute with this name already exists',
          );
        }

        if (
          fields.some((field) => field.includes('slug')) &&
          fields.some((field) => field.includes('attribute'))
        ) {
          throw new ConflictException(
            'This value slug already exists within the attribute',
          );
        }

        if (fields.some((field) => field.includes('slug'))) {
          throw new ConflictException(
            'An attribute with this slug already exists',
          );
        }

        if (fields.some((field) => field.includes('value'))) {
          throw new ConflictException(
            'This value already exists within the attribute',
          );
        }

        throw new ConflictException(
          'An attribute or value with these details already exists',
        );
      }

      if (error.code === 'P2003' || error.code === 'P2014') {
        throw new ConflictException(
          'Attribute or value cannot be deleted while product variants or media attachments reference it',
        );
      }

      if (error.code === 'P2025') {
        throw new NotFoundException('Attribute or attribute value not found');
      }
    }

    throw error;
  }
}
