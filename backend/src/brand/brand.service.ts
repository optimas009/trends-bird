import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BrandStatus, MediaType, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BrandQueryDto } from './dto/brand-query.dto';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';

@Injectable()
export class BrandService {
  private readonly brandInclude = {
    logo: {
      select: {
        id: true,
        publicUrl: true,
        thumbnailUrl: true,
        altText: true,
        title: true,
      },
    },
  } as const;

  constructor(private readonly prisma: PrismaService) {}

  async create(createDto: CreateBrandDto) {
    await this.ensureNameAvailable(createDto.name);
    await this.ensureSlugAvailable(createDto.slug);

    if (createDto.logoId !== undefined && createDto.logoId !== null) {
      await this.validateLogo(createDto.logoId);
    }

    try {
      return await this.prisma.brand.create({
        data: {
          name: createDto.name,
          slug: createDto.slug,
          description: createDto.description ?? null,
          status: createDto.status ?? BrandStatus.ACTIVE,
          ...(createDto.logoId
            ? {
                logo: {
                  connect: {
                    id: createDto.logoId,
                  },
                },
              }
            : {}),
        },
        include: this.brandInclude,
      });
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  async findAll(query: BrandQueryDto) {
    const page = query.page;
    const limit = query.limit;
    const skip = (page - 1) * limit;

    const where: Prisma.BrandWhereInput = {};

    if (query.status !== undefined) {
      where.status = query.status;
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
          description: {
            contains: query.search,
            mode: 'insensitive',
          },
        },
      ];
    }

    const [brands, total] = await this.prisma.$transaction([
      this.prisma.brand.findMany({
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
        include: this.brandInclude,
      }),
      this.prisma.brand.count({
        where,
      }),
    ]);

    return {
      data: brands,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const brand = await this.prisma.brand.findUnique({
      where: {
        id,
      },
      include: this.brandInclude,
    });

    if (!brand) {
      throw new NotFoundException('Brand not found');
    }

    return brand;
  }

  async update(id: string, updateDto: UpdateBrandDto) {
    const existingBrand = await this.prisma.brand.findUnique({
      where: {
        id,
      },
    });

    if (!existingBrand) {
      throw new NotFoundException('Brand not found');
    }

    if (updateDto.name !== undefined && updateDto.name !== existingBrand.name) {
      await this.ensureNameAvailable(updateDto.name, id);
    }

    if (updateDto.slug !== undefined && updateDto.slug !== existingBrand.slug) {
      await this.ensureSlugAvailable(updateDto.slug, id);
    }

    if (updateDto.logoId !== undefined && updateDto.logoId !== null) {
      await this.validateLogo(updateDto.logoId);
    }

    const data: Prisma.BrandUpdateInput = {};

    if (updateDto.name !== undefined) {
      data.name = updateDto.name;
    }

    if (updateDto.slug !== undefined) {
      data.slug = updateDto.slug;
    }

    if (updateDto.description !== undefined) {
      data.description = updateDto.description;
    }

    if (updateDto.status !== undefined) {
      data.status = updateDto.status;
    }

    if (updateDto.logoId !== undefined) {
      data.logo =
        updateDto.logoId === null
          ? {
              disconnect: true,
            }
          : {
              connect: {
                id: updateDto.logoId,
              },
            };
    }

    try {
      return await this.prisma.brand.update({
        where: {
          id,
        },
        data,
        include: this.brandInclude,
      });
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  async remove(id: string) {
    const brand = await this.prisma.brand.findUnique({
      where: {
        id,
      },
      select: {
        id: true,
        _count: {
          select: {
            products: true,
          },
        },
      },
    });

    if (!brand) {
      throw new NotFoundException('Brand not found');
    }

    if (brand._count.products > 0) {
      throw new ConflictException(
        'Brand cannot be deleted while products reference it',
      );
    }

    try {
      await this.prisma.brand.delete({
        where: {
          id,
        },
      });

      return {
        message: 'Brand deleted successfully',
      };
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2003' || error.code === 'P2014') {
          throw new ConflictException(
            'Brand cannot be deleted while products reference it',
          );
        }

        if (error.code === 'P2025') {
          throw new NotFoundException('Brand not found');
        }
      }

      throw error;
    }
  }

  private async ensureNameAvailable(
    name: string,
    excludedId?: string,
  ): Promise<void> {
    const existingBrand = await this.prisma.brand.findFirst({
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

    if (existingBrand) {
      throw new ConflictException('A brand with this name already exists');
    }
  }

  private async ensureSlugAvailable(
    slug: string,
    excludedId?: string,
  ): Promise<void> {
    const existingBrand = await this.prisma.brand.findFirst({
      where: {
        slug: {
          equals: slug,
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

    if (existingBrand) {
      throw new ConflictException('A brand with this slug already exists');
    }
  }

  private async validateLogo(logoId: string): Promise<void> {
    const media = await this.prisma.media.findUnique({
      where: {
        id: logoId,
      },
      select: {
        id: true,
        type: true,
      },
    });

    if (!media) {
      throw new BadRequestException('Logo media does not exist');
    }

    if (media.type !== MediaType.IMAGE) {
      throw new BadRequestException('Brand logo must reference an image');
    }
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
          throw new ConflictException('A brand with this name already exists');
        }

        if (fields.some((field) => field.includes('slug'))) {
          throw new ConflictException('A brand with this slug already exists');
        }

        throw new ConflictException(
          'A brand with these details already exists',
        );
      }

      if (error.code === 'P2025') {
        throw new NotFoundException('Brand not found');
      }
    }

    throw error;
  }
}
