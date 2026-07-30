import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  MediaType,
  Prisma,
  ProductStatus,
  ProductType,
  StockStatus,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductQueryDto } from './dto/product-query.dto';
import { UpdateProductDto } from './dto/update-product.dto';

interface ProductMediaInput {
  mediaId: string;
  attributeValueId: string | null;
  isThumbnail: boolean;
  isGallery: boolean;
  sortOrder: number;
}

interface VariantMediaInput {
  mediaId: string;
  isThumbnail: boolean;
  isGallery: boolean;
  sortOrder: number;
}

interface ProductVariantInput {
  id: string | null;
  sku: string;
  attributeValueIds: string[];
  price: number;
  salePrice: number | null;
  stock: number;
  lowStockThreshold: number;
  weight: number | null;
  isActive: boolean;
  media: VariantMediaInput[];
}

interface ValidatedProductVariantInput extends ProductVariantInput {
  combinationKey: string;
}

interface ProductInput {
  name: string;
  slug: string;
  sku: string | null;
  type: ProductType;
  status: ProductStatus;
  shortDescription: string | null;
  longDescription: string | null;
  price: number | null;
  salePrice: number | null;
  stock: number | null;
  lowStockThreshold: number;
  weight: number | null;
  brandId: string | null;
  categoryIds: string[];
  media: ProductMediaInput[];
  variants: ProductVariantInput[];
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: number;
}

interface ValidatedProductInput extends Omit<ProductInput, 'variants'> {
  variants: ValidatedProductVariantInput[];
}

type ProductCatalogClient = Pick<
  Prisma.TransactionClient,
  'product' | 'productVariant'
>;

const mediaSelect = {
  id: true,
  fileName: true,
  originalName: true,
  publicUrl: true,
  thumbnailUrl: true,
  altText: true,
  title: true,
  type: true,
  mimeType: true,
  width: true,
  height: true,
} satisfies Prisma.MediaSelect;

const productDetailInclude = {
  brand: {
    include: {
      logo: {
        select: mediaSelect,
      },
    },
  },
  categories: {
    orderBy: {
      createdAt: 'asc',
    },
    include: {
      category: {
        include: {
          image: {
            select: mediaSelect,
          },
        },
      },
    },
  },
  media: {
    orderBy: [
      {
        isThumbnail: 'desc',
      },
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
      attributeValue: {
        include: {
          attribute: true,
        },
      },
    },
  },
  variants: {
    orderBy: {
      createdAt: 'asc',
    },
    include: {
      attributeValues: {
        orderBy: {
          createdAt: 'asc',
        },
        include: {
          attributeValue: {
            include: {
              attribute: true,
              media: {
                select: mediaSelect,
              },
            },
          },
        },
      },
      media: {
        orderBy: [
          {
            isThumbnail: 'desc',
          },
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
        },
      },
    },
  },
} satisfies Prisma.ProductInclude;

@Injectable()
export class ProductService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createDto: CreateProductDto) {
    const input = this.normalizeCreateInput(createDto);
    const validated = await this.validateProductInput(input);

    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockSkuNamespace(tx);
        await this.ensureSkuAvailability(
          tx,
          validated.sku,
          validated.variants,
        );

        return tx.product.create({
          data: {
            name: validated.name,
            slug: validated.slug,
            sku: validated.sku,
            type: validated.type,
            status: validated.status,
            shortDescription: validated.shortDescription,
            longDescription: validated.longDescription,
            price: validated.price,
            salePrice: validated.salePrice,
            stock: validated.stock,
            minPrice: this.calculateMinPrice(validated),
            maxPrice: this.calculateMaxPrice(validated),
            totalStock: this.calculateTotalStock(validated),
            stockStatus:
              validated.type === ProductType.SIMPLE && validated.stock !== null
                ? this.deriveStockStatus(
                    validated.stock,
                    validated.lowStockThreshold,
                  )
                : null,
            lowStockThreshold: validated.lowStockThreshold,
            weight: validated.weight,
            isActive: validated.isActive,
            isFeatured: validated.isFeatured,
            sortOrder: validated.sortOrder,
            ...(validated.brandId
              ? {
                  brand: {
                    connect: {
                      id: validated.brandId,
                    },
                  },
                }
              : {}),
            categories:
              validated.categoryIds.length > 0
                ? {
                    create: validated.categoryIds.map((categoryId) => ({
                      category: {
                        connect: {
                          id: categoryId,
                        },
                      },
                    })),
                  }
                : undefined,
            media:
              validated.media.length > 0
                ? {
                    create: validated.media.map((item) => ({
                      media: {
                        connect: {
                          id: item.mediaId,
                        },
                      },
                      attributeValue:
                        item.attributeValueId === null
                          ? undefined
                          : {
                              connect: {
                                id: item.attributeValueId,
                              },
                            },
                      isThumbnail: item.isThumbnail,
                      isGallery: item.isGallery,
                      sortOrder: item.sortOrder,
                    })),
                  }
                : undefined,
            variants:
              validated.variants.length > 0
                ? {
                    create: validated.variants.map((variant) =>
                      this.buildVariantCreateData(variant),
                    ),
                  }
                : undefined,
          },
          include: productDetailInclude,
        });
      });
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  async findAll(query: ProductQueryDto) {
    const page = query.page;
    const limit = query.limit;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {};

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
          sku: {
            contains: query.search,
            mode: 'insensitive',
          },
        },
        {
          variants: {
            some: {
              sku: {
                contains: query.search,
                mode: 'insensitive',
              },
            },
          },
        },
      ];
    }

    if (query.categoryId) {
      where.categories = {
        some: {
          categoryId: query.categoryId,
        },
      };
    }

    if (query.brandId) {
      where.brandId = query.brandId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.type) {
      where.type = query.type;
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    const sortField =
      query.sortBy === 'price'
        ? 'minPrice'
        : query.sortBy === 'stock'
          ? 'totalStock'
          : query.sortBy;

    const orderBy = {
      [sortField]: query.sortOrder,
    } as Prisma.ProductOrderByWithRelationInput;

    const [products, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          brand: {
            include: {
              logo: {
                select: mediaSelect,
              },
            },
          },
          categories: {
            include: {
              category: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  isActive: true,
                },
              },
            },
          },
          media: {
            where: {
              isThumbnail: true,
            },
            take: 1,
            include: {
              media: {
                select: mediaSelect,
              },
            },
          },
          variants: {
            select: {
              price: true,
              salePrice: true,
              stock: true,
              isActive: true,
            },
          },
          _count: {
            select: {
              variants: true,
              categories: true,
              media: true,
            },
          },
        },
      }),
      this.prisma.product.count({
        where,
      }),
    ]);

    return {
      data: products.map((product) => {
        const priceRange = {
          min: product.minPrice === null ? null : Number(product.minPrice),
          max: product.maxPrice === null ? null : Number(product.maxPrice),
        };

        const variantStock =
          product.type === ProductType.VARIABLE ? product.totalStock : null;

        return {
          id: product.id,
          name: product.name,
          slug: product.slug,
          sku: product.sku,
          type: product.type,
          status: product.status,
          shortDescription: product.shortDescription,
          price: product.price === null ? null : Number(product.price),
          salePrice:
            product.salePrice === null ? null : Number(product.salePrice),
          priceRange,
          stock: product.stock,
          totalVariantStock: variantStock,
          stockStatus:
            product.type === ProductType.VARIABLE
              ? this.deriveStockStatus(
                  product.totalStock,
                  product.lowStockThreshold,
                )
              : product.stockStatus,
          isActive: product.isActive,
          isFeatured: product.isFeatured,
          sortOrder: product.sortOrder,
          brand: product.brand,
          categories: product.categories.map((relation) => relation.category),
          thumbnail: product.media[0]?.media ?? null,
          counts: product._count,
          createdAt: product.createdAt,
          updatedAt: product.updatedAt,
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: {
        id,
      },
      include: productDetailInclude,
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async update(id: string, updateDto: UpdateProductDto) {
    const existingProduct = await this.prisma.product.findUnique({
      where: {
        id,
      },
      include: {
        categories: {
          select: {
            categoryId: true,
          },
        },
        media: {
          select: {
            mediaId: true,
            attributeValueId: true,
            isThumbnail: true,
            isGallery: true,
            sortOrder: true,
          },
        },
        variants: {
          include: {
            attributeValues: {
              select: {
                attributeValueId: true,
              },
            },
            media: {
              select: {
                mediaId: true,
                isThumbnail: true,
                isGallery: true,
                sortOrder: true,
              },
            },
          },
        },
      },
    });

    if (!existingProduct) {
      throw new NotFoundException('Product not found');
    }

    if (updateDto.variants !== undefined) {
      this.validateVariantUpdateIds(
        updateDto.variants.map((variant) => variant.id ?? null),
        existingProduct.variants.map((variant) => variant.id),
      );
    }

    const input: ProductInput = {
      name:
        updateDto.name !== undefined ? updateDto.name : existingProduct.name,
      slug:
        updateDto.slug !== undefined ? updateDto.slug : existingProduct.slug,
      sku: updateDto.sku !== undefined ? updateDto.sku : existingProduct.sku,
      type:
        updateDto.type !== undefined ? updateDto.type : existingProduct.type,
      status:
        updateDto.status !== undefined
          ? updateDto.status
          : existingProduct.status,
      shortDescription:
        updateDto.shortDescription !== undefined
          ? updateDto.shortDescription
          : existingProduct.shortDescription,
      longDescription:
        updateDto.longDescription !== undefined
          ? updateDto.longDescription
          : existingProduct.longDescription,
      price:
        updateDto.price !== undefined
          ? updateDto.price
          : this.decimalToNumber(existingProduct.price),
      salePrice:
        updateDto.salePrice !== undefined
          ? updateDto.salePrice
          : this.decimalToNumber(existingProduct.salePrice),
      stock:
        updateDto.stock !== undefined ? updateDto.stock : existingProduct.stock,
      lowStockThreshold:
        updateDto.lowStockThreshold !== undefined
          ? updateDto.lowStockThreshold
          : existingProduct.lowStockThreshold,
      weight:
        updateDto.weight !== undefined
          ? updateDto.weight
          : this.decimalToNumber(existingProduct.weight),
      brandId:
        updateDto.brandId !== undefined
          ? updateDto.brandId
          : existingProduct.brandId,
      categoryIds:
        updateDto.categoryIds !== undefined
          ? updateDto.categoryIds
          : existingProduct.categories.map((relation) => relation.categoryId),
      media:
        updateDto.media !== undefined
          ? updateDto.media.map((item) => ({
              mediaId: item.mediaId,
              attributeValueId: item.attributeValueId ?? null,
              isThumbnail: item.isThumbnail ?? false,
              isGallery: item.isGallery ?? true,
              sortOrder: item.sortOrder ?? 0,
            }))
          : existingProduct.media.map((item) => ({
              mediaId: item.mediaId,
              attributeValueId: item.attributeValueId,
              isThumbnail: item.isThumbnail,
              isGallery: item.isGallery,
              sortOrder: item.sortOrder,
            })),
      variants:
        updateDto.variants !== undefined
          ? updateDto.variants.map((variant) => ({
              id: variant.id ?? null,
              sku: variant.sku,
              attributeValueIds: variant.attributeValueIds,
              price: variant.price,
              salePrice: variant.salePrice ?? null,
              stock: variant.stock,
              lowStockThreshold: variant.lowStockThreshold ?? 5,
              weight: variant.weight ?? null,
              isActive: variant.isActive ?? true,
              media: (variant.media ?? []).map((item) => ({
                mediaId: item.mediaId,
                isThumbnail: item.isThumbnail ?? false,
                isGallery: item.isGallery ?? true,
                sortOrder: item.sortOrder ?? 0,
              })),
            }))
          : existingProduct.variants.map((variant) => ({
              id: variant.id,
              sku: variant.sku,
              attributeValueIds: variant.attributeValues.map(
                (relation) => relation.attributeValueId,
              ),
              price: Number(variant.price),
              salePrice: this.decimalToNumber(variant.salePrice),
              stock: variant.stock,
              lowStockThreshold: variant.lowStockThreshold,
              weight: this.decimalToNumber(variant.weight),
              isActive: variant.isActive,
              media: variant.media.map((item) => ({
                mediaId: item.mediaId,
                isThumbnail: item.isThumbnail,
                isGallery: item.isGallery,
                sortOrder: item.sortOrder,
              })),
            })),
      isActive:
        updateDto.isActive !== undefined
          ? updateDto.isActive
          : existingProduct.isActive,
      isFeatured:
        updateDto.isFeatured !== undefined
          ? updateDto.isFeatured
          : existingProduct.isFeatured,
      sortOrder:
        updateDto.sortOrder !== undefined
          ? updateDto.sortOrder
          : existingProduct.sortOrder,
    };

    const validated = await this.validateProductInput(input, id);

    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockSkuNamespace(tx);
        await this.ensureSkuAvailability(
          tx,
          validated.sku,
          validated.variants,
          id,
        );

        await tx.product.update({
          where: {
            id,
          },
          data: {
            name: validated.name,
            slug: validated.slug,
            sku: validated.sku,
            type: validated.type,
            status: validated.status,
            shortDescription: validated.shortDescription,
            longDescription: validated.longDescription,
            price: validated.price,
            salePrice: validated.salePrice,
            stock: validated.stock,
            minPrice: this.calculateMinPrice(validated),
            maxPrice: this.calculateMaxPrice(validated),
            totalStock: this.calculateTotalStock(validated),
            stockStatus:
              validated.type === ProductType.SIMPLE && validated.stock !== null
                ? this.deriveStockStatus(
                    validated.stock,
                    validated.lowStockThreshold,
                  )
                : null,
            lowStockThreshold: validated.lowStockThreshold,
            weight: validated.weight,
            isActive: validated.isActive,
            isFeatured: validated.isFeatured,
            sortOrder: validated.sortOrder,
            brand:
              validated.brandId === null
                ? {
                    disconnect: true,
                  }
                : {
                    connect: {
                      id: validated.brandId,
                    },
                  },
          },
        });

        if (updateDto.categoryIds !== undefined) {
          await tx.productCategory.deleteMany({
            where: {
              productId: id,
            },
          });

          if (validated.categoryIds.length > 0) {
            await tx.productCategory.createMany({
              data: validated.categoryIds.map((categoryId) => ({
                productId: id,
                categoryId,
              })),
            });
          }
        }

        if (updateDto.media !== undefined) {
          await tx.productMedia.deleteMany({
            where: {
              productId: id,
            },
          });

          if (validated.media.length > 0) {
            await tx.productMedia.createMany({
              data: validated.media.map((item) => ({
                productId: id,
                mediaId: item.mediaId,
                attributeValueId: item.attributeValueId,
                isThumbnail: item.isThumbnail,
                isGallery: item.isGallery,
                sortOrder: item.sortOrder,
              })),
            });
          }
        }

        if (updateDto.variants !== undefined) {
          await this.synchronizeVariants(tx, id, validated.variants);
        }

        const updatedProduct = await tx.product.findUnique({
          where: {
            id,
          },
          include: productDetailInclude,
        });

        if (!updatedProduct) {
          throw new NotFoundException('Product not found');
        }

        return updatedProduct;
      });
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  async remove(id: string) {
    const product = await this.prisma.product.findUnique({
      where: {
        id,
      },
      select: {
        id: true,
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    try {
      await this.prisma.product.delete({
        where: {
          id,
        },
      });

      return {
        message: 'Product deleted successfully',
      };
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  private normalizeCreateInput(createDto: CreateProductDto): ProductInput {
    if (createDto.variants?.some((variant) => variant.id !== undefined)) {
      throw new BadRequestException(
        'Variant IDs cannot be supplied when creating a product',
      );
    }

    return {
      name: createDto.name,
      slug: createDto.slug,
      sku: createDto.sku ?? null,
      type: createDto.type,
      status: createDto.status ?? ProductStatus.DRAFT,
      shortDescription: createDto.shortDescription ?? null,
      longDescription: createDto.longDescription ?? null,
      price: createDto.price ?? null,
      salePrice: createDto.salePrice ?? null,
      stock: createDto.stock ?? null,
      lowStockThreshold: createDto.lowStockThreshold ?? 5,
      weight: createDto.weight ?? null,
      brandId: createDto.brandId ?? null,
      categoryIds: createDto.categoryIds ?? [],
      media: (createDto.media ?? []).map((item) => ({
        mediaId: item.mediaId,
        attributeValueId: item.attributeValueId ?? null,
        isThumbnail: item.isThumbnail ?? false,
        isGallery: item.isGallery ?? true,
        sortOrder: item.sortOrder ?? 0,
      })),
      variants: (createDto.variants ?? []).map((variant) => ({
        id: null,
        sku: variant.sku,
        attributeValueIds: variant.attributeValueIds,
        price: variant.price,
        salePrice: variant.salePrice ?? null,
        stock: variant.stock,
        lowStockThreshold: variant.lowStockThreshold ?? 5,
        weight: variant.weight ?? null,
        isActive: variant.isActive ?? true,
        media: (variant.media ?? []).map((item) => ({
          mediaId: item.mediaId,
          isThumbnail: item.isThumbnail ?? false,
          isGallery: item.isGallery ?? true,
          sortOrder: item.sortOrder ?? 0,
        })),
      })),
      isActive: createDto.isActive ?? true,
      isFeatured: createDto.isFeatured ?? false,
      sortOrder: createDto.sortOrder ?? 0,
    };
  }

  private async validateProductInput(
    input: ProductInput,
    excludedProductId?: string,
  ): Promise<ValidatedProductInput> {
    await this.ensureSlugAvailable(input.slug, excludedProductId);

    this.validateProductType(input);
    this.validateSalePrice(input.price, input.salePrice);

    await this.validateBrand(input.brandId);
    await this.validateCategories(input.categoryIds);
    await this.validateProductMedia(input.media, input.variants);

    const validatedVariants = await this.validateVariants(input.variants);

    await this.ensureSkuAvailability(
      this.prisma,
      input.sku,
      validatedVariants,
      excludedProductId,
    );

    return {
      ...input,
      longDescription: this.sanitizeDescription(input.longDescription),
      variants: validatedVariants,
    };
  }

  private validateProductType(input: ProductInput): void {
    if (input.type === ProductType.SIMPLE) {
      if (input.price === null) {
        throw new BadRequestException('A simple product requires a price');
      }

      if (input.stock === null) {
        throw new BadRequestException('A simple product requires stock');
      }

      if (!input.sku) {
        throw new BadRequestException('A simple product requires an SKU');
      }

      if (input.variants.length > 0) {
        throw new BadRequestException(
          'A simple product cannot contain variants',
        );
      }

      return;
    }

    if (
      input.price !== null ||
      input.salePrice !== null ||
      input.stock !== null
    ) {
      throw new BadRequestException(
        'Price, sale price and stock must be stored on variants for a variable product',
      );
    }

    if (input.variants.length === 0) {
      throw new BadRequestException(
        'A variable product requires at least one variant',
      );
    }
  }

  private validateSalePrice(
    price: number | null,
    salePrice: number | null,
  ): void {
    if (price !== null && salePrice !== null && salePrice > price) {
      throw new BadRequestException('Sale price cannot exceed price');
    }
  }

  private async validateBrand(brandId: string | null): Promise<void> {
    if (!brandId) {
      return;
    }

    const brand = await this.prisma.brand.findUnique({
      where: {
        id: brandId,
      },
      select: {
        id: true,
      },
    });

    if (!brand) {
      throw new BadRequestException('Brand does not exist');
    }
  }

  private async validateCategories(categoryIds: string[]): Promise<void> {
    const uniqueIds = new Set(categoryIds);

    if (uniqueIds.size !== categoryIds.length) {
      throw new BadRequestException('Category IDs must not contain duplicates');
    }

    if (categoryIds.length === 0) {
      return;
    }

    const count = await this.prisma.category.count({
      where: {
        id: {
          in: categoryIds,
        },
      },
    });

    if (count !== categoryIds.length) {
      throw new BadRequestException('One or more categories do not exist');
    }
  }

  private async validateProductMedia(
    mediaInput: ProductMediaInput[],
    variants: ProductVariantInput[],
  ): Promise<void> {
    if (mediaInput.length === 0) {
      return;
    }

    const attachmentKeys = new Set<string>();

    for (const item of mediaInput) {
      const attachmentKey = `${item.attributeValueId ?? 'product'}:${item.mediaId}`;

      if (attachmentKeys.has(attachmentKey)) {
        throw new BadRequestException(
          'Product media attachments must not contain duplicate media in the same context',
        );
      }

      attachmentKeys.add(attachmentKey);

      if (item.attributeValueId !== null && item.isThumbnail) {
        throw new BadRequestException(
          'Attribute-value media cannot be used as the product thumbnail',
        );
      }
    }

    const productLevelMedia = mediaInput.filter(
      (item) => item.attributeValueId === null,
    );
    const thumbnails = productLevelMedia.filter((item) => item.isThumbnail);

    if (thumbnails.length !== 1) {
      throw new BadRequestException(
        'A product with media must have exactly one product-level thumbnail',
      );
    }

    const mediaIds = [...new Set(mediaInput.map((item) => item.mediaId))];
    const attributeValueIds = [
      ...new Set(
        mediaInput
          .map((item) => item.attributeValueId)
          .filter((id): id is string => id !== null),
      ),
    ];

    const [mediaRecords, attributeValues] = await Promise.all([
      this.prisma.media.findMany({
        where: {
          id: {
            in: mediaIds,
          },
        },
        select: {
          id: true,
          type: true,
        },
      }),
      attributeValueIds.length === 0
        ? Promise.resolve([])
        : this.prisma.attributeValue.findMany({
            where: {
              id: {
                in: attributeValueIds,
              },
            },
            select: {
              id: true,
            },
          }),
    ]);

    if (mediaRecords.length !== mediaIds.length) {
      throw new BadRequestException(
        'One or more product media assets do not exist',
      );
    }

    if (attributeValues.length !== attributeValueIds.length) {
      throw new BadRequestException(
        'One or more media attachment attribute values do not exist',
      );
    }

    const mediaMap = new Map(mediaRecords.map((media) => [media.id, media]));
    const thumbnail = mediaMap.get(thumbnails[0].mediaId);

    if (!thumbnail || thumbnail.type !== MediaType.IMAGE) {
      throw new BadRequestException(
        'The product thumbnail must reference an image',
      );
    }

    const variantAttributeValueIds = new Set(
      variants.flatMap((variant) => variant.attributeValueIds),
    );

    for (const item of mediaInput) {
      if (item.attributeValueId === null) {
        continue;
      }

      if (!variantAttributeValueIds.has(item.attributeValueId)) {
        throw new BadRequestException(
          'Attribute-value media must target a value used by one of the product variants',
        );
      }

      if (mediaMap.get(item.mediaId)?.type !== MediaType.IMAGE) {
        throw new BadRequestException(
          'Attribute-value media must reference images',
        );
      }
    }
  }

  private async validateVariants(
    variants: ProductVariantInput[],
  ): Promise<ValidatedProductVariantInput[]> {
    if (variants.length === 0) {
      return [];
    }

    const skuSet = new Set<string>();
    const allAttributeValueIds = new Set<string>();
    const allMediaIds = new Set<string>();

    for (const variant of variants) {
      if (skuSet.has(variant.sku)) {
        throw new ConflictException('Variant SKUs must be unique');
      }

      skuSet.add(variant.sku);

      this.validateSalePrice(variant.price, variant.salePrice);

      const valueSet = new Set(variant.attributeValueIds);

      if (valueSet.size !== variant.attributeValueIds.length) {
        throw new BadRequestException(
          'A variant cannot contain duplicate attribute values',
        );
      }

      for (const attributeValueId of variant.attributeValueIds) {
        allAttributeValueIds.add(attributeValueId);
      }

      const variantMediaSet = new Set<string>();

      for (const media of variant.media) {
        if (variantMediaSet.has(media.mediaId)) {
          throw new BadRequestException(
            'Variant media IDs must not contain duplicates',
          );
        }

        variantMediaSet.add(media.mediaId);
        allMediaIds.add(media.mediaId);
      }

      if (variant.media.filter((item) => item.isThumbnail).length > 1) {
        throw new BadRequestException(
          'A variant can have at most one thumbnail',
        );
      }
    }

    const attributeValues = await this.prisma.attributeValue.findMany({
      where: {
        id: {
          in: [...allAttributeValueIds],
        },
      },
      select: {
        id: true,
        attributeId: true,
      },
    });

    if (attributeValues.length !== allAttributeValueIds.size) {
      throw new BadRequestException(
        'One or more attribute values do not exist',
      );
    }

    const attributeValueMap = new Map(
      attributeValues.map((value) => [value.id, value]),
    );

    if (allMediaIds.size > 0) {
      const mediaRecords = await this.prisma.media.findMany({
        where: {
          id: {
            in: [...allMediaIds],
          },
        },
        select: {
          id: true,
          type: true,
        },
      });

      if (mediaRecords.length !== allMediaIds.size) {
        throw new BadRequestException(
          'One or more variant media assets do not exist',
        );
      }

      if (mediaRecords.some((media) => media.type !== MediaType.IMAGE)) {
        throw new BadRequestException('Variant media must reference images');
      }
    }

    const combinationSet = new Set<string>();
    let expectedAttributeKey: string | null = null;

    return variants.map((variant) => {
      const attributeIds = new Set<string>();

      for (const attributeValueId of variant.attributeValueIds) {
        const attributeValue = attributeValueMap.get(attributeValueId);

        if (!attributeValue) {
          throw new BadRequestException('Attribute value does not exist');
        }

        if (attributeIds.has(attributeValue.attributeId)) {
          throw new BadRequestException(
            'A variant cannot use more than one value from the same attribute',
          );
        }

        attributeIds.add(attributeValue.attributeId);
      }

      const attributeKey = [...attributeIds].sort().join(':');

      if (expectedAttributeKey === null) {
        expectedAttributeKey = attributeKey;
      } else if (attributeKey !== expectedAttributeKey) {
        throw new BadRequestException(
          'Every variant of a product must use the same participating attributes',
        );
      }

      const combinationKey = [...variant.attributeValueIds].sort().join(':');

      if (combinationSet.has(combinationKey)) {
        throw new ConflictException(
          'Two variants cannot have the same attribute combination',
        );
      }

      combinationSet.add(combinationKey);

      return {
        ...variant,
        combinationKey,
      };
    });
  }

  private validateVariantUpdateIds(
    requestedIds: Array<string | null>,
    existingIds: string[],
  ): void {
    const suppliedIds = requestedIds.filter((id): id is string => id !== null);

    if (new Set(suppliedIds).size !== suppliedIds.length) {
      throw new BadRequestException('Variant IDs must not contain duplicates');
    }

    const existingIdSet = new Set(existingIds);

    if (suppliedIds.some((id) => !existingIdSet.has(id))) {
      throw new BadRequestException(
        'One or more variant IDs do not belong to this product',
      );
    }
  }

  private async synchronizeVariants(
    transaction: Prisma.TransactionClient,
    productId: string,
    variants: ValidatedProductVariantInput[],
  ): Promise<void> {
    const retainedIds = variants
      .map((variant) => variant.id)
      .filter((id): id is string => id !== null);

    await transaction.productVariant.deleteMany({
      where: {
        productId,
        ...(retainedIds.length > 0
          ? {
              id: {
                notIn: retainedIds,
              },
            }
          : {}),
      },
    });

    const retainedVariants = variants.filter(
      (variant): variant is ValidatedProductVariantInput & { id: string } =>
        variant.id !== null,
    );

    // Move retained variants into a temporary SKU/combination namespace first.
    // This permits legitimate swaps without violating unique indexes mid-update.
    for (const variant of retainedVariants) {
      const temporaryKey = randomUUID();

      await transaction.productVariant.update({
        where: {
          id: variant.id,
        },
        data: {
          sku: `__SYSTEM_TMP_${temporaryKey}`,
          combinationKey: `__system_tmp_${temporaryKey}`,
        },
      });
    }

    for (const variant of retainedVariants) {
      await transaction.productVariantAttributeValue.deleteMany({
        where: {
          variantId: variant.id,
        },
      });
      await transaction.productVariantMedia.deleteMany({
        where: {
          variantId: variant.id,
        },
      });

      await transaction.productVariant.update({
        where: {
          id: variant.id,
        },
        data: {
          sku: variant.sku,
          combinationKey: variant.combinationKey,
          price: variant.price,
          salePrice: variant.salePrice,
          stock: variant.stock,
          stockStatus: this.deriveStockStatus(
            variant.stock,
            variant.lowStockThreshold,
          ),
          lowStockThreshold: variant.lowStockThreshold,
          weight: variant.weight,
          isActive: variant.isActive,
        },
      });

      await transaction.productVariantAttributeValue.createMany({
        data: variant.attributeValueIds.map((attributeValueId) => ({
          variantId: variant.id,
          attributeValueId,
        })),
      });

      if (variant.media.length > 0) {
        await transaction.productVariantMedia.createMany({
          data: variant.media.map((item) => ({
            variantId: variant.id,
            mediaId: item.mediaId,
            isThumbnail: item.isThumbnail,
            isGallery: item.isGallery,
            sortOrder: item.sortOrder,
          })),
        });
      }
    }

    for (const variant of variants.filter((item) => item.id === null)) {
      await transaction.productVariant.create({
        data: {
          product: {
            connect: {
              id: productId,
            },
          },
          ...this.buildVariantCreateData(variant),
        },
      });
    }
  }

  private async ensureSlugAvailable(
    slug: string,
    excludedProductId?: string,
  ): Promise<void> {
    const existingProduct = await this.prisma.product.findFirst({
      where: {
        slug,
        ...(excludedProductId
          ? {
              id: {
                not: excludedProductId,
              },
            }
          : {}),
      },
      select: {
        id: true,
      },
    });

    if (existingProduct) {
      throw new ConflictException('A product with this slug already exists');
    }
  }

  private async lockSkuNamespace(
    transaction: Prisma.TransactionClient,
  ): Promise<void> {
    await transaction.$executeRawUnsafe(
      "SELECT pg_advisory_xact_lock(hashtext('product-sku-uniqueness'))",
    );
  }

  private async ensureSkuAvailability(
    database: ProductCatalogClient,
    productSku: string | null,
    variants: ValidatedProductVariantInput[],
    excludedProductId?: string,
  ): Promise<void> {
    const variantSkus = variants.map((variant) => variant.sku);
    const inputSkuSet = new Set(variantSkus);

    if (inputSkuSet.size !== variantSkus.length) {
      throw new ConflictException('Variant SKUs must be unique');
    }

    if (productSku && inputSkuSet.has(productSku)) {
      throw new ConflictException(
        'Product SKU and variant SKUs must be unique',
      );
    }

    const allSkus = [...(productSku ? [productSku] : []), ...variantSkus];

    if (allSkus.length === 0) {
      return;
    }

    const [products, existingVariants] = await Promise.all([
      database.product.findMany({
        where: {
          sku: {
            in: allSkus,
          },
          ...(excludedProductId
            ? {
                id: {
                  not: excludedProductId,
                },
              }
            : {}),
        },
        select: {
          sku: true,
        },
      }),
      database.productVariant.findMany({
        where: {
          sku: {
            in: allSkus,
          },
          ...(excludedProductId
            ? {
                productId: {
                  not: excludedProductId,
                },
              }
            : {}),
        },
        select: {
          sku: true,
        },
      }),
    ]);

    if (products.length > 0 || existingVariants.length > 0) {
      throw new ConflictException('SKU already exists');
    }
  }

  private buildVariantCreateData(variant: ValidatedProductVariantInput) {
    return {
      sku: variant.sku,
      combinationKey: variant.combinationKey,
      price: variant.price,
      salePrice: variant.salePrice,
      stock: variant.stock,
      stockStatus: this.deriveStockStatus(
        variant.stock,
        variant.lowStockThreshold,
      ),
      lowStockThreshold: variant.lowStockThreshold,
      weight: variant.weight,
      isActive: variant.isActive,
      attributeValues: {
        create: variant.attributeValueIds.map((attributeValueId) => ({
          attributeValue: {
            connect: {
              id: attributeValueId,
            },
          },
        })),
      },
      media:
        variant.media.length > 0
          ? {
              create: variant.media.map((item) => ({
                media: {
                  connect: {
                    id: item.mediaId,
                  },
                },
                isThumbnail: item.isThumbnail,
                isGallery: item.isGallery,
                sortOrder: item.sortOrder,
              })),
            }
          : undefined,
    };
  }

  private calculateMinPrice(input: ValidatedProductInput): number | null {
    if (input.type === ProductType.SIMPLE) {
      return input.salePrice ?? input.price;
    }

    const prices = input.variants
      .filter((variant) => variant.isActive)
      .map((variant) => variant.salePrice ?? variant.price);

    return prices.length > 0 ? Math.min(...prices) : null;
  }

  private calculateMaxPrice(input: ValidatedProductInput): number | null {
    if (input.type === ProductType.SIMPLE) {
      return input.salePrice ?? input.price;
    }

    const prices = input.variants
      .filter((variant) => variant.isActive)
      .map((variant) => variant.salePrice ?? variant.price);

    return prices.length > 0 ? Math.max(...prices) : null;
  }

  private calculateTotalStock(input: ValidatedProductInput): number {
    if (input.type === ProductType.SIMPLE) {
      return input.stock ?? 0;
    }

    return input.variants
      .filter((variant) => variant.isActive)
      .reduce((total, variant) => total + variant.stock, 0);
  }

  private sanitizeDescription(value: string | null): string | null {
    if (value === null) {
      return null;
    }

    // Product descriptions are stored as plain text. Removing all tags is a
    // conservative defence against stored XSS without relying on the client.
    const withoutTags = value
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
      .replace(/<[^>]*>/g, '')
      .replace(/[<>]/g, '')
      .replace(/\u0000/g, '')
      .trim();

    return withoutTags || null;
  }

  private deriveStockStatus(
    stock: number,
    lowStockThreshold: number,
  ): StockStatus {
    if (stock === 0) {
      return StockStatus.OUT_OF_STOCK;
    }

    if (stock <= lowStockThreshold) {
      return StockStatus.LOW_STOCK;
    }

    return StockStatus.IN_STOCK;
  }

  private decimalToNumber(value: unknown): number | null {
    if (value === null || value === undefined) {
      return null;
    }

    return Number(value);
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

        if (fields.some((field) => field.includes('slug'))) {
          throw new ConflictException(
            'A product with this slug already exists',
          );
        }

        if (fields.some((field) => field.includes('sku'))) {
          throw new ConflictException('SKU already exists');
        }

        if (fields.some((field) => field.includes('combination_key'))) {
          throw new ConflictException(
            'Two variants cannot have the same attribute combination',
          );
        }

        throw new ConflictException(
          'A product with these details already exists',
        );
      }

      if (error.code === 'P2003' || error.code === 'P2014') {
        throw new ConflictException(
          'The product references a missing or protected catalog record',
        );
      }

      if (error.code === 'P2025') {
        throw new NotFoundException('Product not found');
      }
    }

    throw error;
  }
}
