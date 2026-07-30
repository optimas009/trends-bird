import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePermissionGroupDto } from './dto/create-permission-group.dto';
import { PermissionGroupQueryDto } from './dto/permission-group-query.dto';
import { UpdatePermissionGroupDto } from './dto/update-permission-group.dto';

const permissionGroupInclude = {
  permissions: {
    orderBy: {
      name: 'asc',
    },
    include: {
      _count: {
        select: {
          rolePermissions: true,
        },
      },
    },
  },
} satisfies Prisma.PermissionGroupInclude;

@Injectable()
export class PermissionService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createDto: CreatePermissionGroupDto) {
    const name = this.normalizeGroupName(createDto.name);
    const prefix = this.createPermissionPrefix(name);
    const actions = this.normalizeActions(createDto.actions);

    await this.ensurePrefixIsAvailable(prefix);

    try {
      return await this.prisma.permissionGroup.create({
        data: {
          name,
          description: this.normalizeDescription(createDto.description),
          permissions: {
            create: actions.map((action) => ({
              name: `${prefix}:${action}`,
              description: this.createPermissionDescription(name, action),
            })),
          },
        },
        include: permissionGroupInclude,
      });
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  async findAll(query: PermissionGroupQueryDto) {
    const { page, limit } = query;
    const search = query.search?.trim();
    const skip = (page - 1) * limit;

    const where: Prisma.PermissionGroupWhereInput = search
      ? {
          OR: [
            {
              name: {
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
            {
              permissions: {
                some: {
                  name: {
                    contains: search,
                    mode: 'insensitive',
                  },
                },
              },
            },
          ],
        }
      : {};

    const [groups, total] = await this.prisma.$transaction([
      this.prisma.permissionGroup.findMany({
        where,
        include: permissionGroupInclude,
        orderBy: {
          name: 'asc',
        },
        skip,
        take: limit,
      }),
      this.prisma.permissionGroup.count({
        where,
      }),
    ]);

    return {
      data: groups,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const group = await this.prisma.permissionGroup.findUnique({
      where: {
        id,
      },
      include: permissionGroupInclude,
    });

    if (!group) {
      throw new NotFoundException('Permission group not found');
    }

    return group;
  }

  async update(id: string, updateDto: UpdatePermissionGroupDto) {
    const existingGroup = await this.prisma.permissionGroup.findUnique({
      where: {
        id,
      },
      include: {
        permissions: true,
      },
    });

    if (!existingGroup) {
      throw new NotFoundException('Permission group not found');
    }

    const name =
      updateDto.name === undefined
        ? existingGroup.name
        : this.normalizeGroupName(updateDto.name);

    const prefix = this.createPermissionPrefix(name);

    await this.ensurePrefixIsAvailable(prefix, id);

    const existingPermissionsByAction = new Map(
      existingGroup.permissions.map((permission) => [
        this.extractAction(permission.name),
        permission,
      ]),
    );

    const actions =
      updateDto.actions === undefined
        ? [...existingPermissionsByAction.keys()]
        : this.normalizeActions(updateDto.actions);

    const desiredActions = new Set(actions);

    try {
      return await this.prisma.$transaction(async (transaction) => {
        await transaction.permissionGroup.update({
          where: {
            id,
          },
          data: {
            name,
            ...(updateDto.description !== undefined
              ? {
                  description: this.normalizeDescription(updateDto.description),
                }
              : {}),
          },
        });

        for (const [
          action,
          permission,
        ] of existingPermissionsByAction.entries()) {
          if (!desiredActions.has(action)) {
            await transaction.permission.delete({
              where: {
                id: permission.id,
              },
            });

            continue;
          }

          await transaction.permission.update({
            where: {
              id: permission.id,
            },
            data: {
              name: `${prefix}:${action}`,
              description: this.createPermissionDescription(name, action),
              groupId: id,
            },
          });
        }

        const newActions = actions.filter(
          (action) => !existingPermissionsByAction.has(action),
        );

        if (newActions.length > 0) {
          await transaction.permission.createMany({
            data: newActions.map((action) => ({
              name: `${prefix}:${action}`,
              description: this.createPermissionDescription(name, action),
              groupId: id,
            })),
          });
        }

        await this.ensureRoleManagementContinuity(transaction);

        return transaction.permissionGroup.findUniqueOrThrow({
          where: {
            id,
          },
          include: permissionGroupInclude,
        });
      });
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  async remove(id: string) {
    const existingGroup = await this.prisma.permissionGroup.findUnique({
      where: {
        id,
      },
      select: {
        id: true,
      },
    });

    if (!existingGroup) {
      throw new NotFoundException('Permission group not found');
    }

    try {
      await this.prisma.$transaction(async (transaction) => {
        await transaction.permissionGroup.delete({
          where: {
            id,
          },
        });

        await this.ensureRoleManagementContinuity(transaction);
      });

      return {
        message: 'Permission group deleted successfully',
      };
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  private async ensureRoleManagementContinuity(
    transaction: Prisma.TransactionClient,
  ): Promise<void> {
    await transaction.$executeRawUnsafe(
      "SELECT pg_advisory_xact_lock(hashtext('role-management-continuity'))",
    );

    const roleUpdatePermission = await transaction.permission.findUnique({
      where: {
        name: 'role:update',
      },
      select: {
        id: true,
      },
    });

    if (!roleUpdatePermission) {
      throw new ConflictException(
        'The role:update permission cannot be removed or renamed',
      );
    }

    const activeRoleManager = await transaction.user.findFirst({
      where: {
        isActive: true,
        role: {
          status: 'ACTIVE',
          rolePermissions: {
            some: {
              permissionId: roleUpdatePermission.id,
            },
          },
        },
      },
      select: {
        id: true,
      },
    });

    if (!activeRoleManager) {
      throw new ConflictException(
        'At least one active user must retain role:update permission',
      );
    }
  }

  private normalizeGroupName(name: string): string {
    return name.trim().replace(/\s+/g, ' ');
  }

  private normalizeDescription(description: string | undefined): string | null {
    const normalizedDescription = description?.trim();

    return normalizedDescription || null;
  }

  private normalizeActions(actions: string[]): string[] {
    const normalizedActions = [
      ...new Set(actions.map((action) => action.trim().toLowerCase())),
    ];

    if (normalizedActions.length === 0) {
      throw new BadRequestException(
        'At least one permission action is required',
      );
    }

    return normalizedActions;
  }

  private createPermissionPrefix(groupName: string): string {
    const prefix = groupName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!prefix) {
      throw new BadRequestException('Name must contain letters or numbers');
    }

    return prefix;
  }

  private createPermissionDescription(
    groupName: string,
    action: string,
  ): string {
    return `${groupName} ${action} access`;
  }

  private extractAction(permissionName: string): string {
    const separatorIndex = permissionName.indexOf(':');

    return separatorIndex === -1
      ? permissionName
      : permissionName.slice(separatorIndex + 1);
  }

  private async ensurePrefixIsAvailable(
    prefix: string,
    excludedGroupId?: string,
  ): Promise<void> {
    const groups = await this.prisma.permissionGroup.findMany({
      where: excludedGroupId
        ? {
            id: {
              not: excludedGroupId,
            },
          }
        : undefined,
      select: {
        name: true,
      },
    });

    const prefixAlreadyExists = groups.some(
      (group) => this.createPermissionPrefix(group.name) === prefix,
    );

    if (prefixAlreadyExists) {
      throw new ConflictException(
        'A permission group with the same normalized name already exists',
      );
    }
  }

  private handlePrismaError(error: unknown): never {
    const errorCode = this.getPrismaErrorCode(error);

    if (errorCode === 'P2002') {
      throw new ConflictException(
        'A permission group or permission with the same name already exists',
      );
    }

    if (errorCode === 'P2003') {
      throw new ConflictException(
        'This permission group is still referenced by another record',
      );
    }

    if (errorCode === 'P2025') {
      throw new NotFoundException('Permission group not found');
    }

    throw error;
  }

  private getPrismaErrorCode(error: unknown): string | undefined {
    if (typeof error !== 'object' || error === null || !('code' in error)) {
      return undefined;
    }

    const code = (error as { code?: unknown }).code;

    return typeof code === 'string' ? code : undefined;
  }
}
