import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { RoleQueryDto } from './dto/role-query.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

const roleDetailsInclude = {
  rolePermissions: {
    include: {
      permission: {
        include: {
          group: true,
        },
      },
    },
  },
  _count: {
    select: {
      users: true,
    },
  },
} satisfies Prisma.RoleInclude;

type RoleDetails = Prisma.RoleGetPayload<{
  include: typeof roleDetailsInclude;
}>;

@Injectable()
export class RoleService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createDto: CreateRoleDto) {
    const name = this.normalizeName(createDto.name);

    await this.ensureNameIsAvailable(name);

    const permissionIds = await this.resolvePermissionIds(
      createDto.permissionIds,
      createDto.grantAll,
    );

    try {
      const role = await this.prisma.$transaction(async (transaction) => {
        const createdRole = await transaction.role.create({
          data: {
            name,
            description: this.normalizeDescription(createDto.description),
            status: createDto.status ?? 'ACTIVE',
          },
        });

        if (permissionIds.length > 0) {
          await transaction.rolePermission.createMany({
            data: permissionIds.map((permissionId) => ({
              roleId: createdRole.id,
              permissionId,
            })),
          });
        }

        return transaction.role.findUniqueOrThrow({
          where: {
            id: createdRole.id,
          },
          include: roleDetailsInclude,
        });
      });

      return this.toRoleResponse(role);
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  async findAll(query: RoleQueryDto) {
    const { page, limit, status } = query;
    const search = query.search?.trim();
    const skip = (page - 1) * limit;

    const where: Prisma.RoleWhereInput = {
      ...(status ? { status } : {}),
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
                description: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
    };

    const [roles, total] = await this.prisma.$transaction([
      this.prisma.role.findMany({
        where,
        include: roleDetailsInclude,
        orderBy: {
          name: 'asc',
        },
        skip,
        take: limit,
      }),
      this.prisma.role.count({
        where,
      }),
    ]);

    return {
      data: roles.map((role) => this.toRoleResponse(role)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const role = await this.prisma.role.findUnique({
      where: {
        id,
      },
      include: roleDetailsInclude,
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    return this.toRoleResponse(role);
  }

  async update(
    id: string,
    updateDto: UpdateRoleDto,
    currentUserRoleId: string,
  ) {
    this.ensureNotManagingOwnRole(id, currentUserRoleId);
    const existingRole = await this.prisma.role.findUnique({
      where: {
        id,
      },
      include: {
        rolePermissions: true,
      },
    });

    if (!existingRole) {
      throw new NotFoundException('Role not found');
    }

    const name =
      updateDto.name === undefined
        ? existingRole.name
        : this.normalizeName(updateDto.name);

    await this.ensureNameIsAvailable(name, id);

    const shouldReplacePermissions =
      updateDto.permissionIds !== undefined || updateDto.grantAll === true;

    const permissionIds = shouldReplacePermissions
      ? await this.resolvePermissionIds(
          updateDto.permissionIds,
          updateDto.grantAll,
        )
      : existingRole.rolePermissions.map(({ permissionId }) => permissionId);

    try {
      const role = await this.prisma.$transaction(async (transaction) => {
        await transaction.role.update({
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
            ...(updateDto.status !== undefined
              ? {
                  status: updateDto.status,
                }
              : {}),
          },
        });

        if (shouldReplacePermissions) {
          await transaction.rolePermission.deleteMany({
            where: {
              roleId: id,
            },
          });

          if (permissionIds.length > 0) {
            await transaction.rolePermission.createMany({
              data: permissionIds.map((permissionId) => ({
                roleId: id,
                permissionId,
              })),
            });
          }
        }

        await this.ensureRoleManagementContinuity(transaction);

        return transaction.role.findUniqueOrThrow({
          where: {
            id,
          },
          include: roleDetailsInclude,
        });
      });

      return this.toRoleResponse(role);
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  async addPermission(
    roleId: string,
    permissionId: string,
    currentUserRoleId: string,
  ) {
    this.ensureNotManagingOwnRole(roleId, currentUserRoleId);
    await this.ensureRoleExists(roleId);
    await this.ensurePermissionExists(permissionId);

    try {
      await this.prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId,
            permissionId,
          },
        },
        update: {},
        create: {
          roleId,
          permissionId,
        },
      });

      return this.findOne(roleId);
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  async removePermission(
    roleId: string,
    permissionId: string,
    currentUserRoleId: string,
  ) {
    this.ensureNotManagingOwnRole(roleId, currentUserRoleId);
    await this.ensureRoleExists(roleId);

    const rolePermission = await this.prisma.rolePermission.findUnique({
      where: {
        roleId_permissionId: {
          roleId,
          permissionId,
        },
      },
    });

    if (!rolePermission) {
      throw new NotFoundException('Permission is not assigned to this role');
    }

    try {
      const role = await this.prisma.$transaction(async (transaction) => {
        await transaction.rolePermission.delete({
          where: {
            roleId_permissionId: {
              roleId,
              permissionId,
            },
          },
        });

        await this.ensureRoleManagementContinuity(transaction);

        return transaction.role.findUniqueOrThrow({
          where: {
            id: roleId,
          },
          include: roleDetailsInclude,
        });
      });

      return this.toRoleResponse(role);
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  async grantAllPermissions(roleId: string, currentUserRoleId: string) {
    this.ensureNotManagingOwnRole(roleId, currentUserRoleId);
    await this.ensureRoleExists(roleId);

    const permissions = await this.prisma.permission.findMany({
      select: {
        id: true,
      },
    });

    try {
      const role = await this.prisma.$transaction(async (transaction) => {
        await transaction.rolePermission.deleteMany({
          where: {
            roleId,
          },
        });

        if (permissions.length > 0) {
          await transaction.rolePermission.createMany({
            data: permissions.map(({ id: permissionId }) => ({
              roleId,
              permissionId,
            })),
          });
        }

        return transaction.role.findUniqueOrThrow({
          where: {
            id: roleId,
          },
          include: roleDetailsInclude,
        });
      });

      return this.toRoleResponse(role);
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  async remove(id: string, currentUserRoleId: string) {
    this.ensureNotManagingOwnRole(id, currentUserRoleId);
    const role = await this.prisma.role.findUnique({
      where: {
        id,
      },
      include: {
        _count: {
          select: {
            users: true,
          },
        },
      },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    if (role._count.users > 0) {
      throw new ConflictException(
        'Role cannot be deleted while users are assigned to it',
      );
    }

    try {
      await this.prisma.$transaction(async (transaction) => {
        await transaction.role.delete({
          where: {
            id,
          },
        });

        await this.ensureRoleManagementContinuity(transaction);
      });

      return {
        message: 'Role deleted successfully',
      };
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  private ensureNotManagingOwnRole(
    targetRoleId: string,
    currentUserRoleId: string,
  ): void {
    if (targetRoleId === currentUserRoleId) {
      throw new ForbiddenException(
        'You cannot change or delete the role currently assigned to your account',
      );
    }
  }

  private async resolvePermissionIds(
    permissionIds: string[] | undefined,
    grantAll: boolean | undefined,
  ): Promise<string[]> {
    if (grantAll === true) {
      const permissions = await this.prisma.permission.findMany({
        select: {
          id: true,
        },
      });

      return permissions.map(({ id }) => id);
    }

    const uniquePermissionIds = [...new Set(permissionIds ?? [])];

    if (uniquePermissionIds.length === 0) {
      return [];
    }

    const permissions = await this.prisma.permission.findMany({
      where: {
        id: {
          in: uniquePermissionIds,
        },
      },
      select: {
        id: true,
      },
    });

    if (permissions.length !== uniquePermissionIds.length) {
      throw new BadRequestException('One or more permission IDs do not exist');
    }

    return uniquePermissionIds;
  }

  private async ensureRoleExists(roleId: string): Promise<void> {
    const role = await this.prisma.role.findUnique({
      where: {
        id: roleId,
      },
      select: {
        id: true,
      },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }
  }

  private async ensurePermissionExists(permissionId: string): Promise<void> {
    const permission = await this.prisma.permission.findUnique({
      where: {
        id: permissionId,
      },
      select: {
        id: true,
      },
    });

    if (!permission) {
      throw new NotFoundException('Permission not found');
    }
  }

  private async ensureNameIsAvailable(
    name: string,
    excludedRoleId?: string,
  ): Promise<void> {
    const existingRole = await this.prisma.role.findFirst({
      where: {
        name: {
          equals: name,
          mode: 'insensitive',
        },
        ...(excludedRoleId
          ? {
              id: {
                not: excludedRoleId,
              },
            }
          : {}),
      },
      select: {
        id: true,
      },
    });

    if (existingRole) {
      throw new ConflictException('A role with the same name already exists');
    }
  }

  private async ensureRoleManagementContinuity(
    transaction: Prisma.TransactionClient,
  ): Promise<void> {
    await transaction.$executeRawUnsafe(
      "SELECT pg_advisory_xact_lock(hashtext('role-management-continuity'))",
    );

    const activeRoleManager = await transaction.role.findFirst({
      where: {
        status: 'ACTIVE',
        users: {
          some: {
            isActive: true,
          },
        },
        rolePermissions: {
          some: {
            permission: {
              name: 'role:update',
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

  private normalizeName(name: string): string {
    return name.trim().replace(/\s+/g, ' ');
  }

  private normalizeDescription(description: string | undefined): string | null {
    const normalizedDescription = description?.trim();

    return normalizedDescription || null;
  }

  private toRoleResponse(role: RoleDetails) {
    return {
      id: role.id,
      name: role.name,
      description: role.description,
      status: role.status,
      userCount: role._count.users,
      permissions: role.rolePermissions
        .map(({ permission }) => ({
          id: permission.id,
          name: permission.name,
          description: permission.description,
          group: {
            id: permission.group.id,
            name: permission.group.name,
          },
        }))
        .sort((first, second) => first.name.localeCompare(second.name)),
      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
    };
  }

  private handlePrismaError(error: unknown): never {
    const errorCode = this.getPrismaErrorCode(error);

    if (errorCode === 'P2002') {
      throw new ConflictException('A role with the same name already exists');
    }

    if (errorCode === 'P2003') {
      throw new ConflictException(
        'Role cannot be changed because it is still referenced',
      );
    }

    if (errorCode === 'P2025') {
      throw new NotFoundException('Role not found');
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
