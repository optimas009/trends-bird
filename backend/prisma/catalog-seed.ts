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

type EntityId = { id: string };
type EntityMap = Record<string, EntityId>;

type SeededAttribute = {
  attribute: EntityId;
  values: Map<string, string>;
};

type SeededAttributes = {
  colour: SeededAttribute;
  storage: SeededAttribute;
  size: SeededAttribute;
  memory: SeededAttribute;
  shoeSize: SeededAttribute;
  capacity: SeededAttribute;
};

type SimpleProductSeed = {
  slug: string;
  name: string;
  sku: string;
  shortDescription: string;
  longDescription: string;
  price: number;
  salePrice: number | null;
  stock: number;
  lowStockThreshold: number;
  weight: number;
  brandId: string;
  categoryIds: string[];
  isActive?: boolean;
  isFeatured?: boolean;
  sortOrder: number;
};

type VariantSeed = {
  sku: string;
  price: number;
  salePrice: number | null;
  stock: number;
  lowStockThreshold: number;
  weight: number;
  attributeValueIds: string[];
  isActive?: boolean;
};

type VariableProductSeed = {
  slug: string;
  name: string;
  shortDescription: string;
  longDescription: string;
  brandId: string;
  categoryIds: string[];
  weight: number;
  isActive?: boolean;
  isFeatured?: boolean;
  sortOrder: number;
  variants: VariantSeed[];
};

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

function requireEntity(map: EntityMap, key: string): EntityId {
  const entity = map[key];

  if (!entity) {
    throw new Error(`Missing seeded entity: ${key}`);
  }

  return entity;
}

function requireValue(values: Map<string, string>, slug: string): string {
  const value = values.get(slug);

  if (!value) {
    throw new Error(`Missing seeded attribute value: ${slug}`);
  }

  return value;
}

async function seedCategories(): Promise<EntityMap> {
  const categories: EntityMap = {};

  const definitions: Array<{
    key: string;
    name: string;
    slug: string;
    description: string;
    parentKey?: string;
    sortOrder: number;
    isActive?: boolean;
  }> = [
    {
      key: 'electronics',
      name: 'Electronics',
      slug: 'electronics',
      description: 'Electronic devices, computers and smart accessories',
      sortOrder: 1,
    },
    {
      key: 'mobilePhones',
      name: 'Mobile Phones',
      slug: 'mobile-phones',
      description: 'Smartphones and mobile communication devices',
      parentKey: 'electronics',
      sortOrder: 1,
    },
    {
      key: 'androidPhones',
      name: 'Android Phones',
      slug: 'android-phones',
      description: 'Smartphones powered by Android',
      parentKey: 'mobilePhones',
      sortOrder: 1,
    },
    {
      key: 'laptops',
      name: 'Laptops',
      slug: 'laptops',
      description: 'Portable computers for work, study and entertainment',
      parentKey: 'electronics',
      sortOrder: 2,
    },
    {
      key: 'computerAccessories',
      name: 'Computer Accessories',
      slug: 'computer-accessories',
      description: 'Accessories for desktop and laptop computers',
      parentKey: 'electronics',
      sortOrder: 3,
    },
    {
      key: 'keyboards',
      name: 'Keyboards',
      slug: 'keyboards',
      description: 'Mechanical, wireless and office keyboards',
      parentKey: 'computerAccessories',
      sortOrder: 1,
    },
    {
      key: 'mice',
      name: 'Mice',
      slug: 'mice',
      description: 'Wireless, office and gaming mice',
      parentKey: 'computerAccessories',
      sortOrder: 2,
    },
    {
      key: 'audio',
      name: 'Audio',
      slug: 'audio',
      description: 'Personal and home audio equipment',
      parentKey: 'electronics',
      sortOrder: 4,
    },
    {
      key: 'headphones',
      name: 'Headphones',
      slug: 'headphones',
      description: 'Wireless and noise-cancelling headphones',
      parentKey: 'audio',
      sortOrder: 1,
    },
    {
      key: 'fashion',
      name: 'Fashion',
      slug: 'fashion',
      description: 'Clothing, footwear and everyday style products',
      sortOrder: 2,
    },
    {
      key: 'clothing',
      name: 'Clothing',
      slug: 'clothing',
      description: 'Everyday clothing and apparel',
      parentKey: 'fashion',
      sortOrder: 1,
    },
    {
      key: 'tShirts',
      name: 'T-Shirts',
      slug: 't-shirts',
      description: 'Casual and premium T-shirts',
      parentKey: 'clothing',
      sortOrder: 1,
    },
    {
      key: 'hoodies',
      name: 'Hoodies',
      slug: 'hoodies',
      description: 'Comfortable hoodies and sweatshirts',
      parentKey: 'clothing',
      sortOrder: 2,
    },
    {
      key: 'footwear',
      name: 'Footwear',
      slug: 'footwear',
      description: 'Casual, sports and lifestyle footwear',
      parentKey: 'fashion',
      sortOrder: 2,
    },
    {
      key: 'runningShoes',
      name: 'Running Shoes',
      slug: 'running-shoes',
      description: 'Lightweight shoes for running and training',
      parentKey: 'footwear',
      sortOrder: 1,
    },
    {
      key: 'homeLiving',
      name: 'Home & Living',
      slug: 'home-living',
      description: 'Useful products for modern homes and workspaces',
      sortOrder: 3,
    },
    {
      key: 'kitchenDining',
      name: 'Kitchen & Dining',
      slug: 'kitchen-dining',
      description: 'Kitchen, dining and drinkware essentials',
      parentKey: 'homeLiving',
      sortOrder: 1,
    },
    {
      key: 'homeOffice',
      name: 'Home Office',
      slug: 'home-office',
      description: 'Workspace lighting, organization and accessories',
      parentKey: 'homeLiving',
      sortOrder: 2,
    },
    {
      key: 'sportsOutdoors',
      name: 'Sports & Outdoors',
      slug: 'sports-outdoors',
      description: 'Fitness, training and outdoor lifestyle products',
      sortOrder: 4,
    },
    {
      key: 'fitness',
      name: 'Fitness',
      slug: 'fitness',
      description: 'Fitness, yoga and home workout products',
      parentKey: 'sportsOutdoors',
      sortOrder: 1,
    },
    {
      key: 'travel',
      name: 'Travel',
      slug: 'travel',
      description: 'Bags, bottles and practical travel accessories',
      parentKey: 'sportsOutdoors',
      sortOrder: 2,
    },
  ];

  for (const definition of definitions) {
    const parentId = definition.parentKey
      ? requireEntity(categories, definition.parentKey).id
      : null;

    const category = await prisma.category.upsert({
      where: { slug: definition.slug },
      update: {
        name: definition.name,
        description: definition.description,
        parentId,
        isActive: definition.isActive ?? true,
        sortOrder: definition.sortOrder,
      },
      create: {
        name: definition.name,
        slug: definition.slug,
        description: definition.description,
        parentId,
        isActive: definition.isActive ?? true,
        sortOrder: definition.sortOrder,
      },
    });

    categories[definition.key] = category;
  }

  return categories;
}

async function seedBrands(): Promise<EntityMap> {
  const brands: EntityMap = {};

  const definitions = [
    {
      key: 'novaTech',
      name: 'NovaTech',
      slug: 'novatech',
      description: 'Consumer electronics, computers and smart devices',
    },
    {
      key: 'apexGear',
      name: 'ApexGear',
      slug: 'apexgear',
      description: 'Performance computer accessories and gaming equipment',
    },
    {
      key: 'urbanNest',
      name: 'UrbanNest',
      slug: 'urbannest',
      description: 'Modern clothing, bags and lifestyle products',
    },
    {
      key: 'homeHarbor',
      name: 'HomeHarbor',
      slug: 'homeharbor',
      description: 'Practical home, kitchen and workspace essentials',
    },
    {
      key: 'trailForge',
      name: 'TrailForge',
      slug: 'trailforge',
      description: 'Fitness, running and outdoor lifestyle products',
    },
    {
      key: 'pureGlow',
      name: 'PureGlow',
      slug: 'pureglow',
      description: 'Minimal lighting and wellness-focused home products',
    },
  ];

  for (const definition of definitions) {
    const brand = await prisma.brand.upsert({
      where: { slug: definition.slug },
      update: {
        name: definition.name,
        description: definition.description,
        status: BrandStatus.ACTIVE,
      },
      create: {
        name: definition.name,
        slug: definition.slug,
        description: definition.description,
        status: BrandStatus.ACTIVE,
      },
    });

    brands[definition.key] = brand;
  }

  return brands;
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
}): Promise<SeededAttribute> {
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

async function seedAttributes(): Promise<SeededAttributes> {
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
      {
        value: 'Cloud White',
        slug: 'cloud-white',
        referenceValue: '#F8FAFC',
        sortOrder: 4,
      },
      {
        value: 'Forest Green',
        slug: 'forest-green',
        referenceValue: '#15803D',
        sortOrder: 5,
      },
      {
        value: 'Stone Grey',
        slug: 'stone-grey',
        referenceValue: '#64748B',
        sortOrder: 6,
      },
      {
        value: 'Warm Sand',
        slug: 'warm-sand',
        referenceValue: '#D6B98C',
        sortOrder: 7,
      },
    ],
  });

  const storage = await seedAttribute({
    name: 'Storage',
    slug: 'storage',
    type: AttributeType.DROPDOWN,
    values: [
      { value: '64 GB', slug: '64-gb', sortOrder: 1 },
      { value: '128 GB', slug: '128-gb', sortOrder: 2 },
      { value: '256 GB', slug: '256-gb', sortOrder: 3 },
      { value: '512 GB', slug: '512-gb', sortOrder: 4 },
    ],
  });

  const size = await seedAttribute({
    name: 'Size',
    slug: 'size',
    type: AttributeType.RADIO,
    values: [
      { value: 'Extra Small', slug: 'extra-small', sortOrder: 1 },
      { value: 'Small', slug: 'small', sortOrder: 2 },
      { value: 'Medium', slug: 'medium', sortOrder: 3 },
      { value: 'Large', slug: 'large', sortOrder: 4 },
      { value: 'Extra Large', slug: 'extra-large', sortOrder: 5 },
      { value: 'Double Extra Large', slug: 'double-extra-large', sortOrder: 6 },
    ],
  });

  const memory = await seedAttribute({
    name: 'Memory',
    slug: 'memory',
    type: AttributeType.DROPDOWN,
    values: [
      { value: '8 GB RAM', slug: '8-gb-ram', sortOrder: 1 },
      { value: '16 GB RAM', slug: '16-gb-ram', sortOrder: 2 },
      { value: '32 GB RAM', slug: '32-gb-ram', sortOrder: 3 },
    ],
  });

  const shoeSize = await seedAttribute({
    name: 'Shoe Size',
    slug: 'shoe-size',
    type: AttributeType.RADIO,
    values: [
      { value: 'EU 40', slug: 'eu-40', sortOrder: 1 },
      { value: 'EU 41', slug: 'eu-41', sortOrder: 2 },
      { value: 'EU 42', slug: 'eu-42', sortOrder: 3 },
      { value: 'EU 43', slug: 'eu-43', sortOrder: 4 },
      { value: 'EU 44', slug: 'eu-44', sortOrder: 5 },
    ],
  });

  const capacity = await seedAttribute({
    name: 'Capacity',
    slug: 'capacity',
    type: AttributeType.DROPDOWN,
    values: [
      { value: '500 ml', slug: '500-ml', sortOrder: 1 },
      { value: '750 ml', slug: '750-ml', sortOrder: 2 },
      { value: '1 litre', slug: '1-litre', sortOrder: 3 },
    ],
  });

  return { colour, storage, size, memory, shoeSize, capacity };
}

async function seedSimpleProduct(input: SimpleProductSeed): Promise<void> {
  const effectivePrice = input.salePrice ?? input.price;
  const stockStatus = deriveStockStatus(
    input.stock,
    input.lowStockThreshold,
  );

  await prisma.$transaction(async (transaction) => {
    const productData = {
      name: input.name,
      sku: input.sku,
      type: ProductType.SIMPLE,
      status: ProductStatus.PUBLISHED,
      shortDescription: input.shortDescription,
      longDescription: input.longDescription,
      price: input.price,
      salePrice: input.salePrice,
      stock: input.stock,
      minPrice: effectivePrice,
      maxPrice: effectivePrice,
      totalStock: input.stock,
      stockStatus,
      lowStockThreshold: input.lowStockThreshold,
      weight: input.weight,
      brandId: input.brandId,
      isActive: input.isActive ?? true,
      isFeatured: input.isFeatured ?? false,
      sortOrder: input.sortOrder,
    };

    const product = await transaction.product.upsert({
      where: { slug: input.slug },
      update: productData,
      create: {
        slug: input.slug,
        ...productData,
      },
    });

    await transaction.productVariant.deleteMany({
      where: { productId: product.id },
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
  });
}

async function seedVariableProduct(input: VariableProductSeed): Promise<void> {
  if (input.variants.length === 0) {
    throw new Error(`Variable product ${input.slug} requires variants`);
  }

  const activePrices = input.variants.map(
    (variant) => variant.salePrice ?? variant.price,
  );
  const totalStock = input.variants.reduce(
    (sum, variant) => sum + variant.stock,
    0,
  );

  await prisma.$transaction(async (transaction) => {
    const productData = {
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
      isActive: input.isActive ?? true,
      isFeatured: input.isFeatured ?? false,
      sortOrder: input.sortOrder,
    };

    const product = await transaction.product.upsert({
      where: { slug: input.slug },
      update: productData,
      create: {
        slug: input.slug,
        ...productData,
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
          isActive: variant.isActive ?? true,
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

async function seedProducts(
  categories: EntityMap,
  brands: EntityMap,
  attributes: SeededAttributes,
): Promise<void> {
  const category = (key: string) => requireEntity(categories, key).id;
  const brand = (key: string) => requireEntity(brands, key).id;

  const black = requireValue(attributes.colour.values, 'midnight-black');
  const blue = requireValue(attributes.colour.values, 'ocean-blue');
  const red = requireValue(attributes.colour.values, 'crimson-red');
  const white = requireValue(attributes.colour.values, 'cloud-white');
  const green = requireValue(attributes.colour.values, 'forest-green');
  const grey = requireValue(attributes.colour.values, 'stone-grey');
  const sand = requireValue(attributes.colour.values, 'warm-sand');

  const storage128 = requireValue(attributes.storage.values, '128-gb');
  const storage256 = requireValue(attributes.storage.values, '256-gb');
  const storage512 = requireValue(attributes.storage.values, '512-gb');

  const small = requireValue(attributes.size.values, 'small');
  const medium = requireValue(attributes.size.values, 'medium');
  const large = requireValue(attributes.size.values, 'large');
  const extraLarge = requireValue(attributes.size.values, 'extra-large');

  const memory8 = requireValue(attributes.memory.values, '8-gb-ram');
  const memory16 = requireValue(attributes.memory.values, '16-gb-ram');
  const memory32 = requireValue(attributes.memory.values, '32-gb-ram');

  const shoe40 = requireValue(attributes.shoeSize.values, 'eu-40');
  const shoe41 = requireValue(attributes.shoeSize.values, 'eu-41');
  const shoe42 = requireValue(attributes.shoeSize.values, 'eu-42');
  const shoe43 = requireValue(attributes.shoeSize.values, 'eu-43');
  const shoe44 = requireValue(attributes.shoeSize.values, 'eu-44');

  const capacity500 = requireValue(attributes.capacity.values, '500-ml');
  const capacity750 = requireValue(attributes.capacity.values, '750-ml');
  const capacity1000 = requireValue(attributes.capacity.values, '1-litre');

  const simpleProducts: SimpleProductSeed[] = [
    {
      slug: 'nova-wireless-mouse',
      name: 'Nova Wireless Mouse',
      sku: 'NT-MOUSE-001',
      shortDescription: 'Comfortable wireless mouse for office and home use.',
      longDescription:
        'The Nova Wireless Mouse provides reliable wireless connectivity, quiet buttons and an ergonomic design suitable for daily work.',
      price: 29.99,
      salePrice: 24.99,
      stock: 50,
      lowStockThreshold: 5,
      weight: 0.18,
      brandId: brand('novaTech'),
      categoryIds: [category('computerAccessories'), category('mice')],
      isFeatured: true,
      sortOrder: 1,
    },
    {
      slug: 'apex-mechanical-keyboard-k87',
      name: 'Apex Mechanical Keyboard K87',
      sku: 'AG-K87-001',
      shortDescription: 'Compact mechanical keyboard with tactile switches.',
      longDescription:
        'The Apex K87 combines a space-saving layout, durable keycaps and tactile switches for productive work and responsive gaming.',
      price: 89.99,
      salePrice: 79.99,
      stock: 4,
      lowStockThreshold: 5,
      weight: 0.82,
      brandId: brand('apexGear'),
      categoryIds: [category('computerAccessories'), category('keyboards')],
      isFeatured: true,
      sortOrder: 2,
    },
    {
      slug: 'nova-seven-in-one-usb-c-hub',
      name: 'Nova 7-in-1 USB-C Hub',
      sku: 'NT-HUB-007',
      shortDescription: 'Portable USB-C hub with seven useful connections.',
      longDescription:
        'Connect displays, storage devices and accessories through one compact aluminium USB-C hub designed for modern laptops.',
      price: 49.99,
      salePrice: null,
      stock: 0,
      lowStockThreshold: 5,
      weight: 0.11,
      brandId: brand('novaTech'),
      categoryIds: [category('computerAccessories')],
      isActive: false,
      sortOrder: 3,
    },
    {
      slug: 'pureglow-smart-desk-lamp',
      name: 'PureGlow Smart Desk Lamp',
      sku: 'PG-LAMP-101',
      shortDescription: 'Adjustable LED desk lamp with touch brightness control.',
      longDescription:
        'A clean, energy-efficient desk lamp with multiple colour temperatures, adjustable brightness and a flexible arm for focused work.',
      price: 39.99,
      salePrice: 34.99,
      stock: 26,
      lowStockThreshold: 6,
      weight: 1.2,
      brandId: brand('pureGlow'),
      categoryIds: [category('homeOffice')],
      isFeatured: true,
      sortOrder: 4,
    },
    {
      slug: 'homeharbor-vacuum-bottle-750',
      name: 'HomeHarbor Vacuum Bottle 750 ml',
      sku: 'HH-BTL-750',
      shortDescription: 'Insulated steel bottle for work, travel and exercise.',
      longDescription:
        'Double-wall insulation keeps drinks hot or cold for hours, while the leak-resistant lid makes the bottle easy to carry every day.',
      price: 24.99,
      salePrice: 19.99,
      stock: 45,
      lowStockThreshold: 8,
      weight: 0.34,
      brandId: brand('homeHarbor'),
      categoryIds: [category('kitchenDining'), category('travel')],
      sortOrder: 5,
    },
    {
      slug: 'trailforge-eco-yoga-mat',
      name: 'TrailForge Eco Yoga Mat',
      sku: 'TF-YOGA-006',
      shortDescription: 'Non-slip yoga mat with comfortable cushioning.',
      longDescription:
        'A lightweight exercise mat with textured grip and balanced cushioning for yoga, stretching and home fitness sessions.',
      price: 34.99,
      salePrice: null,
      stock: 3,
      lowStockThreshold: 5,
      weight: 0.95,
      brandId: brand('trailForge'),
      categoryIds: [category('fitness')],
      sortOrder: 6,
    },
    {
      slug: 'nova-quietwave-headphones',
      name: 'Nova QuietWave Headphones',
      sku: 'NT-AUD-210',
      shortDescription: 'Wireless over-ear headphones with active noise control.',
      longDescription:
        'QuietWave headphones deliver balanced sound, comfortable ear cushions and active noise control for commuting, study and work.',
      price: 129.99,
      salePrice: 109.99,
      stock: 17,
      lowStockThreshold: 5,
      weight: 0.27,
      brandId: brand('novaTech'),
      categoryIds: [category('audio'), category('headphones')],
      isFeatured: true,
      sortOrder: 7,
    },
    {
      slug: 'urban-canvas-travel-backpack',
      name: 'Urban Canvas Travel Backpack',
      sku: 'UN-BAG-220',
      shortDescription: 'Durable everyday backpack with a padded laptop sleeve.',
      longDescription:
        'A versatile canvas backpack with organized compartments, padded shoulder straps and enough space for commuting or short trips.',
      price: 44.99,
      salePrice: 39.99,
      stock: 11,
      lowStockThreshold: 4,
      weight: 0.68,
      brandId: brand('urbanNest'),
      categoryIds: [category('fashion'), category('travel')],
      sortOrder: 8,
    },
  ];

  for (const product of simpleProducts) {
    await seedSimpleProduct(product);
  }

  await seedVariableProduct({
    slug: 'nova-x1-smartphone',
    name: 'Nova X1 Smartphone',
    shortDescription:
      'A modern Android smartphone with fast performance and excellent battery life.',
    longDescription:
      'The Nova X1 combines a high-resolution display, dependable battery life and generous storage in a lightweight Android smartphone.',
    brandId: brand('novaTech'),
    categoryIds: [category('mobilePhones'), category('androidPhones')],
    weight: 0.19,
    isFeatured: true,
    sortOrder: 9,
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
      {
        sku: 'NX1-RED-128',
        price: 619.99,
        salePrice: 569.99,
        stock: 6,
        lowStockThreshold: 5,
        weight: 0.19,
        attributeValueIds: [red, storage128],
      },
      {
        sku: 'NX1-RED-256',
        price: 719.99,
        salePrice: 679.99,
        stock: 0,
        lowStockThreshold: 4,
        weight: 0.19,
        attributeValueIds: [red, storage256],
      },
    ],
  });

  await seedVariableProduct({
    slug: 'nova-book-air-14',
    name: 'NovaBook Air 14',
    shortDescription:
      'Lightweight 14-inch laptop for study, work and everyday productivity.',
    longDescription:
      'NovaBook Air 14 offers a sharp display, efficient processor, long battery life and flexible memory and storage configurations.',
    brandId: brand('novaTech'),
    categoryIds: [category('laptops'), category('electronics')],
    weight: 1.35,
    isFeatured: true,
    sortOrder: 10,
    variants: [
      {
        sku: 'NBA14-8-256',
        price: 749.99,
        salePrice: 699.99,
        stock: 14,
        lowStockThreshold: 4,
        weight: 1.35,
        attributeValueIds: [memory8, storage256],
      },
      {
        sku: 'NBA14-8-512',
        price: 829.99,
        salePrice: 779.99,
        stock: 9,
        lowStockThreshold: 4,
        weight: 1.35,
        attributeValueIds: [memory8, storage512],
      },
      {
        sku: 'NBA14-16-256',
        price: 849.99,
        salePrice: 799.99,
        stock: 11,
        lowStockThreshold: 4,
        weight: 1.35,
        attributeValueIds: [memory16, storage256],
      },
      {
        sku: 'NBA14-16-512',
        price: 949.99,
        salePrice: 899.99,
        stock: 7,
        lowStockThreshold: 3,
        weight: 1.35,
        attributeValueIds: [memory16, storage512],
      },
      {
        sku: 'NBA14-32-256',
        price: 1049.99,
        salePrice: null,
        stock: 3,
        lowStockThreshold: 3,
        weight: 1.35,
        attributeValueIds: [memory32, storage256],
      },
      {
        sku: 'NBA14-32-512',
        price: 1149.99,
        salePrice: 1099.99,
        stock: 2,
        lowStockThreshold: 3,
        weight: 1.35,
        attributeValueIds: [memory32, storage512],
      },
    ],
  });

  const shirtColours = [
    { code: 'BLK', id: black, price: 19.99, salePrice: 16.99 },
    { code: 'RED', id: red, price: 21.99, salePrice: 18.99 },
    { code: 'WHT', id: white, price: 19.99, salePrice: 17.49 },
    { code: 'GRN', id: green, price: 21.99, salePrice: 18.99 },
  ];
  const shirtSizes = [
    { code: 'S', id: small, stock: 15 },
    { code: 'M', id: medium, stock: 20 },
    { code: 'L', id: large, stock: 10 },
  ];

  await seedVariableProduct({
    slug: 'urban-classic-cotton-t-shirt',
    name: 'Urban Classic Cotton T-Shirt',
    shortDescription: 'Soft everyday cotton T-shirt with a relaxed fit.',
    longDescription:
      'A breathable cotton T-shirt designed for everyday comfort, available in multiple colours and sizes.',
    brandId: brand('urbanNest'),
    categoryIds: [category('clothing'), category('tShirts')],
    weight: 0.22,
    isFeatured: false,
    sortOrder: 11,
    variants: shirtColours.flatMap((colour, colourIndex) =>
      shirtSizes.map((size, sizeIndex) => ({
        sku: `UCT-${colour.code}-${size.code}`,
        price: colour.price,
        salePrice: colour.salePrice,
        stock: Math.max(0, size.stock - colourIndex * 2 - sizeIndex),
        lowStockThreshold: 5,
        weight: 0.22,
        attributeValueIds: [colour.id, size.id],
      })),
    ),
  });

  const hoodieColours = [
    { code: 'BLK', id: black },
    { code: 'GRY', id: grey },
    { code: 'BLU', id: blue },
  ];
  const hoodieSizes = [
    { code: 'M', id: medium, stock: 13 },
    { code: 'L', id: large, stock: 9 },
    { code: 'XL', id: extraLarge, stock: 5 },
  ];

  await seedVariableProduct({
    slug: 'urban-essential-fleece-hoodie',
    name: 'Urban Essential Fleece Hoodie',
    shortDescription: 'Warm everyday hoodie with a soft brushed interior.',
    longDescription:
      'A comfortable fleece hoodie with a relaxed cut, durable ribbed cuffs and practical front pocket for cooler days.',
    brandId: brand('urbanNest'),
    categoryIds: [category('clothing'), category('hoodies')],
    weight: 0.58,
    isFeatured: true,
    sortOrder: 12,
    variants: hoodieColours.flatMap((colour, colourIndex) =>
      hoodieSizes.map((size, sizeIndex) => ({
        sku: `UEH-${colour.code}-${size.code}`,
        price: 49.99 + colourIndex * 2,
        salePrice: 44.99 + colourIndex * 2,
        stock: Math.max(0, size.stock - colourIndex - sizeIndex),
        lowStockThreshold: 4,
        weight: 0.58,
        attributeValueIds: [colour.id, size.id],
      })),
    ),
  });

  const shoeColours = [
    { code: 'BLK', id: black },
    { code: 'BLU', id: blue },
    { code: 'RED', id: red },
  ];
  const shoeSizes = [
    { code: '40', id: shoe40, stock: 7 },
    { code: '41', id: shoe41, stock: 11 },
    { code: '42', id: shoe42, stock: 13 },
    { code: '43', id: shoe43, stock: 8 },
    { code: '44', id: shoe44, stock: 4 },
  ];

  await seedVariableProduct({
    slug: 'trailforge-flex-runner',
    name: 'TrailForge Flex Runner',
    shortDescription: 'Responsive running shoe for daily training and walking.',
    longDescription:
      'The Flex Runner combines breathable mesh, supportive cushioning and a durable outsole for comfortable daily movement.',
    brandId: brand('trailForge'),
    categoryIds: [category('footwear'), category('runningShoes')],
    weight: 0.62,
    isFeatured: true,
    sortOrder: 13,
    variants: shoeColours.flatMap((colour, colourIndex) =>
      shoeSizes.map((size, sizeIndex) => ({
        sku: `TFR-${colour.code}-${size.code}`,
        price: 84.99 + colourIndex * 5,
        salePrice: 74.99 + colourIndex * 5,
        stock: Math.max(0, size.stock - colourIndex - (sizeIndex % 2)),
        lowStockThreshold: 4,
        weight: 0.62,
        attributeValueIds: [colour.id, size.id],
      })),
    ),
  });

  const bottleColours = [
    { code: 'BLK', id: black },
    { code: 'BLU', id: blue },
    { code: 'GRN', id: green },
    { code: 'SND', id: sand },
  ];
  const bottleCapacities = [
    { code: '500', id: capacity500, price: 19.99, stock: 18 },
    { code: '750', id: capacity750, price: 24.99, stock: 14 },
    { code: '1000', id: capacity1000, price: 29.99, stock: 8 },
  ];

  await seedVariableProduct({
    slug: 'homeharbor-steel-bottle',
    name: 'HomeHarbor Steel Bottle',
    shortDescription: 'Reusable insulated bottle in multiple colours and sizes.',
    longDescription:
      'A durable stainless-steel bottle with double-wall insulation, a leak-resistant cap and several useful capacity options.',
    brandId: brand('homeHarbor'),
    categoryIds: [category('kitchenDining'), category('travel')],
    weight: 0.39,
    isFeatured: false,
    sortOrder: 14,
    variants: bottleColours.flatMap((colour, colourIndex) =>
      bottleCapacities.map((capacity, capacityIndex) => ({
        sku: `HHSB-${colour.code}-${capacity.code}`,
        price: capacity.price + colourIndex,
        salePrice:
          capacityIndex === 1 ? capacity.price - 3 + colourIndex : null,
        stock: Math.max(0, capacity.stock - colourIndex * 2),
        lowStockThreshold: 5,
        weight: 0.39 + capacityIndex * 0.08,
        attributeValueIds: [colour.id, capacity.id],
      })),
    ),
  });
}

async function main(): Promise<void> {
  const categories = await seedCategories();
  const brands = await seedBrands();
  const attributes = await seedAttributes();

  await seedProducts(categories, brands, attributes);

  console.log('Expanded catalog sample data seeded successfully.');
  console.log('Created or updated:');
  console.log('- 21 nested categories');
  console.log('- 6 active brands');
  console.log('- 6 attributes and 28 values');
  console.log('- 8 simple products');
  console.log('- 6 variable products and 60 variants');
  console.log('- Product examples include in-stock, low-stock and out-of-stock data');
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