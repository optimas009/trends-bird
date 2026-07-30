import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  AttributeType,
  BrandStatus,
  PrismaClient,
  ProductStatus,
  ProductType,
  StockStatus,
} from '../src/generated/prisma/client';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required to run the catalog seed');
}

const adapter = new PrismaPg({
  connectionString: databaseUrl,
});

const prisma = new PrismaClient({ adapter });

function deriveStockStatus(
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

function combinationKey(attributeValueIds: string[]): string {
  return [...attributeValueIds].sort().join(':');
}

async function seedCategories() {
  const electronics = await prisma.category.upsert({
    where: { slug: 'electronics' },
    update: {
      name: 'Electronics',
      description: 'Electronic devices and accessories',
      parentId: null,
      isActive: true,
      sortOrder: 1,
    },
    create: {
      name: 'Electronics',
      slug: 'electronics',
      description: 'Electronic devices and accessories',
      isActive: true,
      sortOrder: 1,
    },
  });

  const mobilePhones = await prisma.category.upsert({
    where: { slug: 'mobile-phones' },
    update: {
      name: 'Mobile Phones',
      description: 'Smartphones and mobile devices',
      parentId: electronics.id,
      isActive: true,
      sortOrder: 1,
    },
    create: {
      name: 'Mobile Phones',
      slug: 'mobile-phones',
      description: 'Smartphones and mobile devices',
      parentId: electronics.id,
      isActive: true,
      sortOrder: 1,
    },
  });

  const androidPhones = await prisma.category.upsert({
    where: { slug: 'android-phones' },
    update: {
      name: 'Android Phones',
      description: 'Smartphones powered by Android',
      parentId: mobilePhones.id,
      isActive: true,
      sortOrder: 1,
    },
    create: {
      name: 'Android Phones',
      slug: 'android-phones',
      description: 'Smartphones powered by Android',
      parentId: mobilePhones.id,
      isActive: true,
      sortOrder: 1,
    },
  });

  const computerAccessories = await prisma.category.upsert({
    where: { slug: 'computer-accessories' },
    update: {
      name: 'Computer Accessories',
      description: 'Accessories for desktop and laptop computers',
      parentId: electronics.id,
      isActive: true,
      sortOrder: 2,
    },
    create: {
      name: 'Computer Accessories',
      slug: 'computer-accessories',
      description: 'Accessories for desktop and laptop computers',
      parentId: electronics.id,
      isActive: true,
      sortOrder: 2,
    },
  });

  const fashion = await prisma.category.upsert({
    where: { slug: 'fashion' },
    update: {
      name: 'Fashion',
      description: 'Clothing and fashion products',
      parentId: null,
      isActive: true,
      sortOrder: 2,
    },
    create: {
      name: 'Fashion',
      slug: 'fashion',
      description: 'Clothing and fashion products',
      isActive: true,
      sortOrder: 2,
    },
  });

  const clothing = await prisma.category.upsert({
    where: { slug: 'clothing' },
    update: {
      name: 'Clothing',
      description: 'Everyday clothing and apparel',
      parentId: fashion.id,
      isActive: true,
      sortOrder: 1,
    },
    create: {
      name: 'Clothing',
      slug: 'clothing',
      description: 'Everyday clothing and apparel',
      parentId: fashion.id,
      isActive: true,
      sortOrder: 1,
    },
  });

  const tShirts = await prisma.category.upsert({
    where: { slug: 't-shirts' },
    update: {
      name: 'T-Shirts',
      description: 'Casual and premium T-shirts',
      parentId: clothing.id,
      isActive: true,
      sortOrder: 1,
    },
    create: {
      name: 'T-Shirts',
      slug: 't-shirts',
      description: 'Casual and premium T-shirts',
      parentId: clothing.id,
      isActive: true,
      sortOrder: 1,
    },
  });

  return {
    electronics,
    mobilePhones,
    androidPhones,
    computerAccessories,
    fashion,
    clothing,
    tShirts,
  };
}

async function seedBrands() {
  const novaTech = await prisma.brand.upsert({
    where: { slug: 'novatech' },
    update: {
      name: 'NovaTech',
      description: 'Consumer electronics and smart devices',
      status: BrandStatus.ACTIVE,
    },
    create: {
      name: 'NovaTech',
      slug: 'novatech',
      description: 'Consumer electronics and smart devices',
      status: BrandStatus.ACTIVE,
    },
  });

  const urbanNest = await prisma.brand.upsert({
    where: { slug: 'urbannest' },
    update: {
      name: 'UrbanNest',
      description: 'Modern clothing and lifestyle products',
      status: BrandStatus.ACTIVE,
    },
    create: {
      name: 'UrbanNest',
      slug: 'urbannest',
      description: 'Modern clothing and lifestyle products',
      status: BrandStatus.ACTIVE,
    },
  });

  return { novaTech, urbanNest };
}

async function seedAttribute(definition: {
  name: string;
  slug: string;
  type: AttributeType;
  values: Array<{
    value: string;
    slug: string;
    referenceValue?: string;
    sortOrder: number;
  }>;
}) {
  const attribute = await prisma.attribute.upsert({
    where: { slug: definition.slug },
    update: {
      name: definition.name,
      type: definition.type,
    },
    create: {
      name: definition.name,
      slug: definition.slug,
      type: definition.type,
    },
  });

  const values = new Map<string, string>();

  for (const item of definition.values) {
    const value = await prisma.attributeValue.upsert({
      where: {
        attributeId_slug: {
          attributeId: attribute.id,
          slug: item.slug,
        },
      },
      update: {
        value: item.value,
        referenceValue: item.referenceValue ?? null,
        sortOrder: item.sortOrder,
      },
      create: {
        attributeId: attribute.id,
        value: item.value,
        slug: item.slug,
        referenceValue: item.referenceValue ?? null,
        sortOrder: item.sortOrder,
      },
    });

    values.set(item.slug, value.id);
  }

  return { attribute, values };
}

async function seedAttributes() {
  const colour = await seedAttribute({
    name: 'Colour',
    slug: 'colour',
    type: AttributeType.COLOR_SWATCH,
    values: [
      {
        value: 'Midnight Black',
        slug: 'midnight-black',
        referenceValue: '#111827',
        sortOrder: 1,
      },
      {
        value: 'Ocean Blue',
        slug: 'ocean-blue',
        referenceValue: '#2563EB',
        sortOrder: 2,
      },
      {
        value: 'Crimson Red',
        slug: 'crimson-red',
        referenceValue: '#DC2626',
        sortOrder: 3,
      },
    ],
  });

  const storage = await seedAttribute({
    name: 'Storage',
    slug: 'storage',
    type: AttributeType.DROPDOWN,
    values: [
      { value: '128 GB', slug: '128-gb', sortOrder: 1 },
      { value: '256 GB', slug: '256-gb', sortOrder: 2 },
    ],
  });

  const size = await seedAttribute({
    name: 'Size',
    slug: 'size',
    type: AttributeType.RADIO,
    values: [
      { value: 'Small', slug: 'small', sortOrder: 1 },
      { value: 'Medium', slug: 'medium', sortOrder: 2 },
      { value: 'Large', slug: 'large', sortOrder: 3 },
      { value: 'Extra Large', slug: 'extra-large', sortOrder: 4 },
    ],
  });

  return { colour, storage, size };
}

async function replaceProductCategories(
  productId: string,
  categoryIds: string[],
): Promise<void> {
  await prisma.$transaction(async (transaction) => {
    await transaction.productCategory.deleteMany({ where: { productId } });

    await transaction.productCategory.createMany({
      data: categoryIds.map((categoryId) => ({ productId, categoryId })),
      skipDuplicates: true,
    });
  });
}

async function seedSimpleProduct(
  brandId: string,
  categoryId: string,
): Promise<void> {
  const price = 29.99;
  const salePrice = 24.99;
  const stock = 50;
  const lowStockThreshold = 5;

  const product = await prisma.product.upsert({
    where: { slug: 'nova-wireless-mouse' },
    update: {
      name: 'Nova Wireless Mouse',
      sku: 'NT-MOUSE-001',
      type: ProductType.SIMPLE,
      status: ProductStatus.PUBLISHED,
      shortDescription: 'Comfortable wireless mouse for office and home use.',
      longDescription:
        'The Nova Wireless Mouse provides reliable wireless connectivity, quiet buttons and an ergonomic design suitable for daily work.',
      price,
      salePrice,
      stock,
      minPrice: salePrice,
      maxPrice: salePrice,
      totalStock: stock,
      stockStatus: deriveStockStatus(stock, lowStockThreshold),
      lowStockThreshold,
      weight: 0.18,
      brandId,
      isActive: true,
      isFeatured: true,
      sortOrder: 1,
    },
    create: {
      name: 'Nova Wireless Mouse',
      slug: 'nova-wireless-mouse',
      sku: 'NT-MOUSE-001',
      type: ProductType.SIMPLE,
      status: ProductStatus.PUBLISHED,
      shortDescription: 'Comfortable wireless mouse for office and home use.',
      longDescription:
        'The Nova Wireless Mouse provides reliable wireless connectivity, quiet buttons and an ergonomic design suitable for daily work.',
      price,
      salePrice,
      stock,
      minPrice: salePrice,
      maxPrice: salePrice,
      totalStock: stock,
      stockStatus: deriveStockStatus(stock, lowStockThreshold),
      lowStockThreshold,
      weight: 0.18,
      brandId,
      isActive: true,
      isFeatured: true,
      sortOrder: 1,
    },
  });

  await prisma.productVariant.deleteMany({ where: { productId: product.id } });
  await replaceProductCategories(product.id, [categoryId]);
}

type VariantSeed = {
  sku: string;
  price: number;
  salePrice: number | null;
  stock: number;
  lowStockThreshold: number;
  weight: number;
  attributeValueIds: string[];
};

async function seedVariableProduct(input: {
  slug: string;
  name: string;
  shortDescription: string;
  longDescription: string;
  brandId: string;
  categoryIds: string[];
  weight: number;
  isFeatured: boolean;
  sortOrder: number;
  variants: VariantSeed[];
}): Promise<void> {
  const activePrices = input.variants.map(
    (variant) => variant.salePrice ?? variant.price,
  );
  const totalStock = input.variants.reduce(
    (sum, variant) => sum + variant.stock,
    0,
  );

  await prisma.$transaction(async (transaction) => {
    const product = await transaction.product.upsert({
      where: { slug: input.slug },
      update: {
        name: input.name,
        sku: null,
        type: ProductType.VARIABLE,
        status: ProductStatus.PUBLISHED,
        shortDescription: input.shortDescription,
        longDescription: input.longDescription,
        price: null,
        salePrice: null,
        stock: null,
        minPrice: Math.min(...activePrices),
        maxPrice: Math.max(...activePrices),
        totalStock,
        stockStatus: null,
        lowStockThreshold: 5,
        weight: input.weight,
        brandId: input.brandId,
        isActive: true,
        isFeatured: input.isFeatured,
        sortOrder: input.sortOrder,
      },
      create: {
        name: input.name,
        slug: input.slug,
        sku: null,
        type: ProductType.VARIABLE,
        status: ProductStatus.PUBLISHED,
        shortDescription: input.shortDescription,
        longDescription: input.longDescription,
        price: null,
        salePrice: null,
        stock: null,
        minPrice: Math.min(...activePrices),
        maxPrice: Math.max(...activePrices),
        totalStock,
        stockStatus: null,
        lowStockThreshold: 5,
        weight: input.weight,
        brandId: input.brandId,
        isActive: true,
        isFeatured: input.isFeatured,
        sortOrder: input.sortOrder,
      },
    });

    await transaction.productCategory.deleteMany({
      where: { productId: product.id },
    });

    await transaction.productCategory.createMany({
      data: input.categoryIds.map((categoryId) => ({
        productId: product.id,
        categoryId,
      })),
      skipDuplicates: true,
    });

    await transaction.productVariant.deleteMany({
      where: { productId: product.id },
    });

    for (const variant of input.variants) {
      await transaction.productVariant.create({
        data: {
          productId: product.id,
          sku: variant.sku,
          combinationKey: combinationKey(variant.attributeValueIds),
          price: variant.price,
          salePrice: variant.salePrice,
          stock: variant.stock,
          stockStatus: deriveStockStatus(
            variant.stock,
            variant.lowStockThreshold,
          ),
          lowStockThreshold: variant.lowStockThreshold,
          weight: variant.weight,
          isActive: true,
          attributeValues: {
            create: variant.attributeValueIds.map((attributeValueId) => ({
              attributeValueId,
            })),
          },
        },
      });
    }
  });
}

function requireValue(values: Map<string, string>, slug: string): string {
  const value = values.get(slug);

  if (!value) {
    throw new Error(`Missing seeded attribute value: ${slug}`);
  }

  return value;
}

async function seedProducts(
  categories: Awaited<ReturnType<typeof seedCategories>>,
  brands: Awaited<ReturnType<typeof seedBrands>>,
  attributes: Awaited<ReturnType<typeof seedAttributes>>,
): Promise<void> {
  await seedSimpleProduct(
    brands.novaTech.id,
    categories.computerAccessories.id,
  );

  const black = requireValue(attributes.colour.values, 'midnight-black');
  const blue = requireValue(attributes.colour.values, 'ocean-blue');
  const red = requireValue(attributes.colour.values, 'crimson-red');
  const storage128 = requireValue(attributes.storage.values, '128-gb');
  const storage256 = requireValue(attributes.storage.values, '256-gb');
  const small = requireValue(attributes.size.values, 'small');
  const medium = requireValue(attributes.size.values, 'medium');
  const large = requireValue(attributes.size.values, 'large');

  await seedVariableProduct({
    slug: 'nova-x1-smartphone',
    name: 'Nova X1 Smartphone',
    shortDescription:
      'A modern Android smartphone with fast performance and excellent battery life.',
    longDescription:
      'The Nova X1 combines a high-resolution display, dependable battery life and generous storage in a lightweight Android smartphone.',
    brandId: brands.novaTech.id,
    categoryIds: [categories.mobilePhones.id, categories.androidPhones.id],
    weight: 0.19,
    isFeatured: true,
    sortOrder: 2,
    variants: [
      {
        sku: 'NX1-BLK-128',
        price: 599.99,
        salePrice: 549.99,
        stock: 20,
        lowStockThreshold: 5,
        weight: 0.19,
        attributeValueIds: [black, storage128],
      },
      {
        sku: 'NX1-BLK-256',
        price: 699.99,
        salePrice: 649.99,
        stock: 12,
        lowStockThreshold: 4,
        weight: 0.19,
        attributeValueIds: [black, storage256],
      },
      {
        sku: 'NX1-BLU-128',
        price: 599.99,
        salePrice: 559.99,
        stock: 18,
        lowStockThreshold: 5,
        weight: 0.19,
        attributeValueIds: [blue, storage128],
      },
      {
        sku: 'NX1-BLU-256',
        price: 699.99,
        salePrice: 659.99,
        stock: 8,
        lowStockThreshold: 3,
        weight: 0.19,
        attributeValueIds: [blue, storage256],
      },
    ],
  });

  await seedVariableProduct({
    slug: 'urban-classic-cotton-t-shirt',
    name: 'Urban Classic Cotton T-Shirt',
    shortDescription: 'Soft everyday cotton T-shirt with a relaxed fit.',
    longDescription:
      'A breathable cotton T-shirt designed for everyday comfort, available in multiple colours and sizes.',
    brandId: brands.urbanNest.id,
    categoryIds: [categories.tShirts.id],
    weight: 0.22,
    isFeatured: false,
    sortOrder: 3,
    variants: [
      {
        sku: 'UCT-BLK-S',
        price: 19.99,
        salePrice: 16.99,
        stock: 15,
        lowStockThreshold: 5,
        weight: 0.22,
        attributeValueIds: [black, small],
      },
      {
        sku: 'UCT-BLK-M',
        price: 19.99,
        salePrice: 16.99,
        stock: 20,
        lowStockThreshold: 5,
        weight: 0.22,
        attributeValueIds: [black, medium],
      },
      {
        sku: 'UCT-BLK-L',
        price: 19.99,
        salePrice: 16.99,
        stock: 10,
        lowStockThreshold: 5,
        weight: 0.22,
        attributeValueIds: [black, large],
      },
      {
        sku: 'UCT-RED-S',
        price: 21.99,
        salePrice: 18.99,
        stock: 12,
        lowStockThreshold: 5,
        weight: 0.22,
        attributeValueIds: [red, small],
      },
      {
        sku: 'UCT-RED-M',
        price: 21.99,
        salePrice: 18.99,
        stock: 16,
        lowStockThreshold: 5,
        weight: 0.22,
        attributeValueIds: [red, medium],
      },
      {
        sku: 'UCT-RED-L',
        price: 21.99,
        salePrice: 18.99,
        stock: 9,
        lowStockThreshold: 5,
        weight: 0.22,
        attributeValueIds: [red, large],
      },
    ],
  });
}

async function main(): Promise<void> {
  const categories = await seedCategories();
  const brands = await seedBrands();
  const attributes = await seedAttributes();

  await seedProducts(categories, brands, attributes);

  console.log('Catalog sample data seeded successfully.');
  console.log('Created or updated:');
  console.log('- 7 categories');
  console.log('- 2 brands');
  console.log('- 3 attributes and 9 values');
  console.log('- 1 simple product');
  console.log('- 2 variable products and 10 variants');
  console.log('No media, users, roles, or permissions were created.');
}

main()
  .catch((error: unknown) => {
    console.error('Catalog seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
