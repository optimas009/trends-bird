import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MediaType, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CategoryQueryDto } from './dto/category-query.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

export interface CategoryTreeNode {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageId: string | null;
  parentId: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  image: {
    id: string;
    publicUrl: string;
    thumbnailUrl: string | null;
    altText: string | null;
    title: string | null;
  } | null;
  children: CategoryTreeNode[];
}

@Injectable()
export class CategoryService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCategoryDto) {
    this.validateName(dto.name);

    await this.ensureSlugIsAvailable(dto.slug);
    await this.validateImage(dto.imageId);
    await this.validateParent(dto.parentId);

    try {
      return await this.prisma.category.create({
        data: {
          name: dto.name,
          slug: dto.slug,
          description: dto.description ?? null,
          imageId: dto.imageId ?? null,
          parentId: dto.parentId ?? null,
          isActive: dto.isActive ?? true,
          sortOrder: dto.sortOrder ?? 0,
        },
        include: {
          image: {
            select: {
              id: true,
              publicUrl: true,
              thumbnailUrl: true,
              altText: true,
              title: true,
            },
          },
          parent: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          _count: {
            select: {
              children: true,
            },
          },
        },
      });
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  async findAll(query: CategoryQueryDto) {
    const { page, limit, search, isActive } = query;

    const where: Prisma.CategoryWhereInput = {
      ...(isActive !== undefined ? { isActive } : {}),
      ...(search
        ? {
            OR: [
              {
                name: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
              {
                slug: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
              {
                description: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.category.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [
          {
            sortOrder: 'asc',
          },
          {
            name: 'asc',
          },
        ],
        include: {
          image: {
            select: {
              id: true,
              publicUrl: true,
              thumbnailUrl: true,
              altText: true,
              title: true,
            },
          },
          parent: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          _count: {
            select: {
              children: true,
            },
          },
        },
      }),
      this.prisma.category.count({
        where,
      }),
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async findTree(): Promise<CategoryTreeNode[]> {
    const categories = await this.prisma.category.findMany({
      orderBy: [
        {
          sortOrder: 'asc',
        },
        {
          name: 'asc',
        },
      ],
      include: {
        image: {
          select: {
            id: true,
            publicUrl: true,
            thumbnailUrl: true,
            altText: true,
            title: true,
          },
        },
      },
    });

    const nodes = new Map<string, CategoryTreeNode>();

    for (const category of categories) {
      nodes.set(category.id, {
        ...category,
        children: [],
      });
    }

    const roots: CategoryTreeNode[] = [];

    for (const category of categories) {
      const node = nodes.get(category.id);

      if (!node) {
        continue;
      }

      if (category.parentId) {
        const parent = nodes.get(category.parentId);

        if (parent) {
          parent.children.push(node);
          continue;
        }
      }

      roots.push(node);
    }

    return roots;
  }

  async findOne(id: string) {
    const category = await this.prisma.category.findUnique({
      where: {
        id,
      },
      include: {
        image: {
          select: {
            id: true,
            publicUrl: true,
            thumbnailUrl: true,
            altText: true,
            title: true,
          },
        },
        parent: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        children: {
          orderBy: [
            {
              sortOrder: 'asc',
            },
            {
              name: 'asc',
            },
          ],
          select: {
            id: true,
            name: true,
            slug: true,
            isActive: true,
            sortOrder: true,
          },
        },
      },
    });

    if (!category) {
      throw new NotFoundException('Category was not found');
    }

    return category;
  }

  async update(id: string, dto: UpdateCategoryDto) {
    await this.findCategoryRecord(id);

    if (dto.name !== undefined) {
      this.validateName(dto.name);
    }

    if (dto.slug !== undefined) {
      await this.ensureSlugIsAvailable(dto.slug, id);
    }

    if (dto.imageId !== undefined) {
      await this.validateImage(dto.imageId);
    }

    if (dto.parentId !== undefined) {
      await this.validateParent(dto.parentId, id);
    }

    const data: Prisma.CategoryUncheckedUpdateInput = {};

    if (dto.name !== undefined) {
      data.name = dto.name;
    }

    if (dto.slug !== undefined) {
      data.slug = dto.slug;
    }

    if (dto.description !== undefined) {
      data.description = dto.description;
    }

    if (dto.imageId !== undefined) {
      data.imageId = dto.imageId;
    }

    if (dto.parentId !== undefined) {
      data.parentId = dto.parentId;
    }

    if (dto.isActive !== undefined) {
      data.isActive = dto.isActive;
    }

    if (dto.sortOrder !== undefined) {
      data.sortOrder = dto.sortOrder;
    }

    try {
      return await this.prisma.category.update({
        where: {
          id,
        },
        data,
        include: {
          image: {
            select: {
              id: true,
              publicUrl: true,
              thumbnailUrl: true,
              altText: true,
              title: true,
            },
          },
          parent: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          _count: {
            select: {
              children: true,
            },
          },
        },
      });
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  async remove(id: string) {
    const category = await this.prisma.category.findUnique({
      where: {
        id,
      },
      select: {
        id: true,
        _count: {
          select: {
            children: true,
            products: true,
          },
        },
      },
    });

    if (!category) {
      throw new NotFoundException('Category was not found');
    }

    if (category._count.children > 0) {
      throw new ConflictException(
        'Category cannot be deleted while it has child categories',
      );
    }

    if (category._count.products > 0) {
      throw new ConflictException(
        'Category cannot be deleted while products reference it',
      );
    }

    try {
      await this.prisma.category.delete({
        where: {
          id,
        },
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2003' || error.code === 'P2014') {
          throw new ConflictException(
            'Category cannot be deleted while other records reference it',
          );
        }

        if (error.code === 'P2025') {
          throw new NotFoundException('Category was not found');
        }
      }

      throw error;
    }

    return {
      message: 'Category deleted successfully',
    };
  }

  private validateName(name: string): void {
    if (!name.trim()) {
      throw new BadRequestException('Category name must not be empty');
    }
  }

  private async findCategoryRecord(id: string) {
    const category = await this.prisma.category.findUnique({
      where: {
        id,
      },
      select: {
        id: true,
        parentId: true,
      },
    });

    if (!category) {
      throw new NotFoundException('Category was not found');
    }

    return category;
  }

  private async ensureSlugIsAvailable(
    slug: string,
    excludedCategoryId?: string,
  ): Promise<void> {
    const existingCategory = await this.prisma.category.findFirst({
      where: {
        slug: {
          equals: slug,
          mode: 'insensitive',
        },
        ...(excludedCategoryId
          ? {
              id: {
                not: excludedCategoryId,
              },
            }
          : {}),
      },
      select: {
        id: true,
      },
    });

    if (existingCategory) {
      throw new ConflictException('A category with this slug already exists');
    }
  }

  private async validateImage(
    imageId: string | null | undefined,
  ): Promise<void> {
    if (!imageId) {
      return;
    }

    const media = await this.prisma.media.findUnique({
      where: {
        id: imageId,
      },
      select: {
        type: true,
      },
    });

    if (!media) {
      throw new NotFoundException('Selected category image was not found');
    }

    if (media.type !== MediaType.IMAGE) {
      throw new BadRequestException(
        'A category image must reference image media',
      );
    }
  }

  private async validateParent(
    parentId: string | null | undefined,
    categoryId?: string,
  ): Promise<void> {
    if (!parentId) {
      return;
    }

    if (parentId === categoryId) {
      throw new BadRequestException('A category cannot be its own parent');
    }

    const parent = await this.prisma.category.findUnique({
      where: {
        id: parentId,
      },
      select: {
        id: true,
        parentId: true,
      },
    });

    if (!parent) {
      throw new NotFoundException('Parent category was not found');
    }

    if (!categoryId) {
      return;
    }

    const visitedIds = new Set<string>();

    let currentCategory: {
      id: string;
      parentId: string | null;
    } | null = parent;

    while (currentCategory) {
      if (currentCategory.id === categoryId) {
        throw new BadRequestException(
          'Category parent change would create a cycle',
        );
      }

      if (visitedIds.has(currentCategory.id)) {
        throw new BadRequestException(
          'The existing category hierarchy contains a cycle',
        );
      }

      visitedIds.add(currentCategory.id);

      if (!currentCategory.parentId) {
        break;
      }

      currentCategory = await this.prisma.category.findUnique({
        where: {
          id: currentCategory.parentId,
        },
        select: {
          id: true,
          parentId: true,
        },
      });
    }
  }

  private handleDatabaseError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException('A category with this slug already exists');
      }

      if (error.code === 'P2025') {
        throw new NotFoundException('Category was not found');
      }
    }

    throw error;
  }
}
