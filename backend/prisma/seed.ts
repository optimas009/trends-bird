import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import { PrismaClient } from '../src/generated/prisma/client';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required to run the seed script');
}

const adapter = new PrismaPg({
  connectionString: databaseUrl,
});

const prisma = new PrismaClient({
  adapter,
});

const permissionGroups = [
  {
    name: 'Dashboard',
    description: 'Access to the administration dashboard',
    actions: ['watch'],
  },
  {
    name: 'Permission',
    description: 'Manage permission groups and actions',
    actions: ['watch', 'create', 'read', 'update', 'delete'],
  },
  {
    name: 'Role',
    description: 'Manage roles and their assigned permissions',
    actions: ['watch', 'create', 'read', 'update', 'delete'],
  },
  {
    name: 'User',
    description: 'Manage dashboard user accounts',
    actions: ['watch', 'create', 'read', 'update', 'delete'],
  },
  {
    name: 'Media',
    description: 'Manage shared media assets',
    actions: ['watch', 'read', 'upload', 'write', 'delete'],
  },
  {
    name: 'Category',
    description: 'Manage the product category tree',
    actions: ['watch', 'create', 'read', 'update', 'delete'],
  },
  {
    name: 'Brand',
    description: 'Manage product brands',
    actions: ['watch', 'create', 'read', 'update', 'delete'],
  },
  {
    name: 'Attribute',
    description: 'Manage product attributes and values',
    actions: ['watch', 'create', 'read', 'update', 'delete'],
  },
  {
    name: 'Product',
    description: 'Manage products and variants',
    actions: ['watch', 'create', 'read', 'update', 'delete'],
  },
] as const;

async function seedPermissions(): Promise<Map<string, string>> {
  const permissionIds = new Map<string, string>();

  for (const groupDefinition of permissionGroups) {
    const group = await prisma.permissionGroup.upsert({
      where: {
        name: groupDefinition.name,
      },
      update: {
        description: groupDefinition.description,
      },
      create: {
        name: groupDefinition.name,
        description: groupDefinition.description,
      },
    });

    const permissionPrefix = groupDefinition.name.toLowerCase();

    for (const action of groupDefinition.actions) {
      const permissionName = `${permissionPrefix}:${action}`;

      const permission = await prisma.permission.upsert({
        where: {
          name: permissionName,
        },
        update: {
          description: `${groupDefinition.name} ${action} access`,
          groupId: group.id,
        },
        create: {
          name: permissionName,
          description: `${groupDefinition.name} ${action} access`,
          groupId: group.id,
        },
      });

      permissionIds.set(permissionName, permission.id);
    }
  }

  return permissionIds;
}

async function replaceRolePermissions(
  roleId: string,
  permissionIds: string[],
): Promise<void> {
  await prisma.$transaction(async (transaction) => {
    await transaction.rolePermission.deleteMany({
      where: {
        roleId,
      },
    });

    await transaction.rolePermission.createMany({
      data: permissionIds.map((permissionId) => ({
        roleId,
        permissionId,
      })),
      skipDuplicates: true,
    });
  });
}

async function main(): Promise<void> {
  const permissionIdsByName = await seedPermissions();

  const superAdministratorRole = await prisma.role.upsert({
    where: {
      name: 'Super Administrator',
    },
    update: {
      description: 'Full access to every administration capability',
      status: 'ACTIVE',
    },
    create: {
      name: 'Super Administrator',
      description: 'Full access to every administration capability',
      status: 'ACTIVE',
    },
  });

  const catalogManagerRole = await prisma.role.upsert({
    where: {
      name: 'Catalog Manager',
    },
    update: {
      description:
        'Catalog access without permission, role, or user management',
      status: 'ACTIVE',
    },
    create: {
      name: 'Catalog Manager',
      description:
        'Catalog access without permission, role, or user management',
      status: 'ACTIVE',
    },
  });

  const allPermissionIds = [...permissionIdsByName.values()];

  const catalogModules = new Set([
    'media',
    'category',
    'brand',
    'attribute',
    'product',
  ]);

  const catalogPermissionIds = [...permissionIdsByName.entries()]
    .filter(([permissionName]) => {
      if (permissionName === 'dashboard:watch') {
        return true;
      }

      const [moduleName] = permissionName.split(':');

      return catalogModules.has(moduleName);
    })
    .map(([, permissionId]) => permissionId);

  await replaceRolePermissions(superAdministratorRole.id, allPermissionIds);

  await replaceRolePermissions(catalogManagerRole.id, catalogPermissionIds);

  const saltRoundsValue = process.env.BCRYPT_SALT_ROUNDS ?? '12';

  const saltRounds = Number.parseInt(saltRoundsValue, 10);

  if (!Number.isInteger(saltRounds) || saltRounds < 4 || saltRounds > 15) {
    throw new Error('BCRYPT_SALT_ROUNDS must be an integer between 4 and 15');
  }

  const administratorEmail = (
    process.env.SEED_ADMIN_EMAIL ?? 'admin@trendsbird.local'
  )
    .trim()
    .toLowerCase();

  const administratorPassword =
    process.env.SEED_ADMIN_PASSWORD ?? 'Admin@12345';

  const catalogUserEmail = (
    process.env.SEED_CATALOG_EMAIL ?? 'catalog@trendsbird.local'
  )
    .trim()
    .toLowerCase();

  const catalogUserPassword =
    process.env.SEED_CATALOG_PASSWORD ?? 'Catalog@12345';

  const [administratorPasswordHash, catalogPasswordHash] = await Promise.all([
    bcrypt.hash(administratorPassword, saltRounds),
    bcrypt.hash(catalogUserPassword, saltRounds),
  ]);

  const administrator = await prisma.user.upsert({
    where: {
      email: administratorEmail,
    },
    update: {
      name: 'Super Administrator',
      passwordHash: administratorPasswordHash,
      roleId: superAdministratorRole.id,
      isActive: true,
    },
    create: {
      name: 'Super Administrator',
      email: administratorEmail,
      passwordHash: administratorPasswordHash,
      roleId: superAdministratorRole.id,
      isActive: true,
    },
  });

  const catalogUser = await prisma.user.upsert({
    where: {
      email: catalogUserEmail,
    },
    update: {
      name: 'Catalog Manager',
      passwordHash: catalogPasswordHash,
      roleId: catalogManagerRole.id,
      isActive: true,
    },
    create: {
      name: 'Catalog Manager',
      email: catalogUserEmail,
      passwordHash: catalogPasswordHash,
      roleId: catalogManagerRole.id,
      isActive: true,
    },
  });

  await prisma.refreshToken.deleteMany({
    where: {
      userId: {
        in: [administrator.id, catalogUser.id],
      },
    },
  });

  console.log('Database seeding completed successfully.');
  console.log(`Super administrator: ${administrator.email}`);
  console.log(`Limited catalog user: ${catalogUser.email}`);
}

main()
  .catch((error: unknown) => {
    console.error('Database seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
