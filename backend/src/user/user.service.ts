import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserQueryDto } from './dto/user-query.dto';

const userDetailsInclude = {
  role: {
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
    },
  },
} satisfies Prisma.UserInclude;

type UserDetails = Prisma.UserGetPayload<{
  include: typeof userDetailsInclude;
}>;

@Injectable()
export class UserService {
  private readonly bcryptRounds: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.bcryptRounds = this.resolveBcryptRounds();
  }

  async create(createDto: CreateUserDto) {
    const name = this.normalizeName(createDto.name);
    const email = this.normalizeEmail(createDto.email);

    await this.ensureEmailIsAvailable(email);
    await this.ensureRoleCanBeAssigned(createDto.roleId);

    const passwordHash = await bcrypt.hash(
      createDto.password,
      this.bcryptRounds,
    );

    try {
      const user = await this.prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          phone: createDto.phone,
          gender: createDto.gender,
          avatarUrl: createDto.avatarUrl,
          roleId: createDto.roleId,
          isActive: createDto.isActive ?? true,
        },
        include: userDetailsInclude,
      });

      return this.toUserResponse(user);
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  async findAll(query: UserQueryDto) {
    const { page, limit, roleId, isActive } = query;
    const search = query.search?.trim();
    const skip = (page - 1) * limit;

    const where: Prisma.UserWhereInput = {
      ...(roleId ? { roleId } : {}),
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
                email: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
    };

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        include: userDetailsInclude,
        orderBy: {
          createdAt: 'desc',
        },
        skip,
        take: limit,
      }),
      this.prisma.user.count({
        where,
      }),
    ]);

    return {
      data: users.map((user) => this.toUserResponse(user)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: {
        id,
      },
      include: userDetailsInclude,
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.toUserResponse(user);
  }

  async update(id: string, updateDto: UpdateUserDto, currentUserId: string) {
    const existingUser = await this.prisma.user.findUnique({
      where: {
        id,
      },
    });

    if (!existingUser) {
      throw new NotFoundException('User not found');
    }

    if (
      id === currentUserId &&
      updateDto.roleId !== undefined &&
      updateDto.roleId !== existingUser.roleId
    ) {
      throw new ForbiddenException('You cannot change your own role');
    }

    const email =
      updateDto.email === undefined
        ? existingUser.email
        : this.normalizeEmail(updateDto.email);

    await this.ensureEmailIsAvailable(email, id);

    if (
      updateDto.roleId !== undefined &&
      updateDto.roleId !== existingUser.roleId
    ) {
      await this.ensureRoleCanBeAssigned(updateDto.roleId);
    }

    const passwordHash =
      updateDto.password === undefined
        ? undefined
        : await bcrypt.hash(updateDto.password, this.bcryptRounds);

    try {
      const user = await this.prisma.$transaction(async (transaction) => {
        await transaction.user.update({
          where: {
            id,
          },
          data: {
            ...(updateDto.name !== undefined
              ? {
                  name: this.normalizeName(updateDto.name),
                }
              : {}),
            ...(updateDto.email !== undefined
              ? {
                  email,
                }
              : {}),
            ...(passwordHash !== undefined
              ? {
                  passwordHash,
                }
              : {}),
            ...(updateDto.phone !== undefined
              ? {
                  phone: updateDto.phone,
                }
              : {}),
            ...(updateDto.gender !== undefined
              ? {
                  gender: updateDto.gender,
                }
              : {}),
            ...(updateDto.avatarUrl !== undefined
              ? {
                  avatarUrl: updateDto.avatarUrl,
                }
              : {}),
            ...(updateDto.roleId !== undefined
              ? {
                  roleId: updateDto.roleId,
                }
              : {}),
            ...(updateDto.isActive !== undefined
              ? {
                  isActive: updateDto.isActive,
                }
              : {}),
          },
        });

        await this.ensureRoleManagementContinuity(transaction);

        return transaction.user.findUniqueOrThrow({
          where: {
            id,
          },
          include: userDetailsInclude,
        });
      });

      return this.toUserResponse(user);
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  async remove(id: string, currentUserId: string) {
    if (id === currentUserId) {
      throw new ForbiddenException('You cannot delete your own account');
    }

    const user = await this.prisma.user.findUnique({
      where: {
        id,
      },
      select: {
        id: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    try {
      await this.prisma.$transaction(async (transaction) => {
        await transaction.user.delete({
          where: {
            id,
          },
        });

        await this.ensureRoleManagementContinuity(transaction);
      });

      return {
        message: 'User deleted successfully',
      };
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  private async ensureEmailIsAvailable(
    email: string,
    excludedUserId?: string,
  ): Promise<void> {
    const existingUser = await this.prisma.user.findFirst({
      where: {
        email: {
          equals: email,
          mode: 'insensitive',
        },
        ...(excludedUserId
          ? {
              id: {
                not: excludedUserId,
              },
            }
          : {}),
      },
      select: {
        id: true,
      },
    });

    if (existingUser) {
      throw new ConflictException('A user with the same email already exists');
    }
  }

  private async ensureRoleCanBeAssigned(roleId: string): Promise<void> {
    const role = await this.prisma.role.findUnique({
      where: {
        id: roleId,
      },
      select: {
        status: true,
      },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    if (role.status !== 'ACTIVE') {
      throw new BadRequestException(
        'An inactive role cannot be assigned to a user',
      );
    }
  }

  private async ensureRoleManagementContinuity(
    transaction: Prisma.TransactionClient,
  ): Promise<void> {
    await transaction.$executeRawUnsafe(
      "SELECT pg_advisory_xact_lock(hashtext('role-management-continuity'))",
    );

    const activeRoleManager = await transaction.user.findFirst({
      where: {
        isActive: true,
        role: {
          status: 'ACTIVE',
          rolePermissions: {
            some: {
              permission: {
                name: 'role:update',
              },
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

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private resolveBcryptRounds(): number {
    const configuredRounds =
      this.configService.get<string | number>('BCRYPT_SALT_ROUNDS') ?? 12;

    const rounds = Number(configuredRounds);

    if (!Number.isInteger(rounds) || rounds < 4 || rounds > 15) {
      throw new Error(
        'BCRYPT_SALT_ROUNDS must be an integer between 4 and 15',
      );
    }

    return rounds;
  }

  private toUserResponse(user: UserDetails) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      gender: user.gender,
      avatarUrl: user.avatarUrl,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private handlePrismaError(error: unknown): never {
    const errorCode = this.getPrismaErrorCode(error);

    if (errorCode === 'P2002') {
      throw new ConflictException('A user with the same email already exists');
    }

    if (errorCode === 'P2003') {
      throw new ConflictException(
        'The user operation conflicts with a related record',
      );
    }

    if (errorCode === 'P2025') {
      throw new NotFoundException('User not found');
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
