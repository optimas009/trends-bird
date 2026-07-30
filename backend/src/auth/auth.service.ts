import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash, randomUUID } from 'node:crypto';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';

const userAccessInclude = {
  role: {
    include: {
      rolePermissions: {
        include: {
          permission: true,
        },
      },
    },
  },
} as const;

type UserWithAccess = Prisma.UserGetPayload<{
  include: typeof userAccessInclude;
}>;

interface AccessTokenPayload {
  sub: string;
  type: 'access';
}

interface RefreshTokenPayload {
  sub: string;
  jti: string;
  type: 'refresh';
}

interface RefreshTokenRecord {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
}

interface GeneratedTokenPair {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
  refreshTokenRecord: RefreshTokenRecord;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login(loginDto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: {
        email: loginDto.email,
      },
      include: userAccessInclude,
    });

    if (!user || !user.isActive || user.role.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(
      loginDto.password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.generateTokenPair(user.id);

    await this.prisma.$transaction([
      this.prisma.refreshToken.create({
        data: tokens.refreshTokenRecord,
      }),
      this.prisma.user.update({
        where: {
          id: user.id,
        },
        data: {
          lastLoginAt: new Date(),
        },
      }),
    ]);

    return {
      user: this.toSessionUser(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      refreshTokenExpiresAt: tokens.refreshTokenExpiresAt,
    };
  }

  async refresh(refreshToken: string) {
    const payload = await this.verifyRefreshToken(refreshToken);
    const tokenHash = this.hashToken(refreshToken);

    const storedToken = await this.prisma.refreshToken.findUnique({
      where: {
        tokenHash,
      },
      include: {
        user: {
          include: userAccessInclude,
        },
      },
    });

    const now = new Date();

    if (
      !storedToken ||
      storedToken.id !== payload.jti ||
      storedToken.userId !== payload.sub ||
      storedToken.revokedAt !== null ||
      storedToken.expiresAt <= now ||
      !storedToken.user.isActive ||
      storedToken.user.role.status !== 'ACTIVE'
    ) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const newTokens = await this.generateTokenPair(storedToken.userId);

    await this.prisma.$transaction(async (transaction) => {
      const revokeResult = await transaction.refreshToken.updateMany({
        where: {
          id: storedToken.id,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });

      if (revokeResult.count !== 1) {
        throw new UnauthorizedException(
          'Refresh token has already been used or revoked',
        );
      }

      await transaction.refreshToken.create({
        data: newTokens.refreshTokenRecord,
      });
    });

    return {
      user: this.toSessionUser(storedToken.user),
      accessToken: newTokens.accessToken,
      refreshToken: newTokens.refreshToken,
      refreshTokenExpiresAt: newTokens.refreshTokenExpiresAt,
    };
  }

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = this.hashToken(refreshToken);

    await this.prisma.refreshToken.updateMany({
      where: {
        tokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }

  async getSession(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      include: userAccessInclude,
    });

    if (!user || !user.isActive || user.role.status !== 'ACTIVE') {
      throw new UnauthorizedException('Session is no longer valid');
    }

    return this.toSessionUser(user);
  }

  private async generateTokenPair(userId: string): Promise<GeneratedTokenPair> {
    const accessSecret =
      this.configService.getOrThrow<string>('JWT_ACCESS_SECRET');

    const refreshSecret =
      this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');

    const accessExpiresIn = this.getDurationInSeconds(
      'JWT_ACCESS_EXPIRES_IN',
      '15m',
      10 * 60,
      15 * 60,
    );

    const refreshExpiresIn = this.getDurationInSeconds(
      'JWT_REFRESH_EXPIRES_IN',
      '7d',
      7 * 24 * 60 * 60,
      30 * 24 * 60 * 60,
    );

    const refreshTokenId = randomUUID();

    const accessPayload: AccessTokenPayload = {
      sub: userId,
      type: 'access',
    };

    const refreshPayload: RefreshTokenPayload = {
      sub: userId,
      jti: refreshTokenId,
      type: 'refresh',
    };

    const accessToken = await this.jwtService.signAsync(accessPayload, {
      secret: accessSecret,
      expiresIn: accessExpiresIn,
    });

    const refreshToken = await this.jwtService.signAsync(refreshPayload, {
      secret: refreshSecret,
      expiresIn: refreshExpiresIn,
    });

    const refreshTokenExpiresAt = new Date(
      Date.now() + refreshExpiresIn * 1000,
    );

    return {
      accessToken,
      refreshToken,
      refreshTokenExpiresAt,
      refreshTokenRecord: {
        id: refreshTokenId,
        tokenHash: this.hashToken(refreshToken),
        userId,
        expiresAt: refreshTokenExpiresAt,
      },
    };
  }

  private async verifyRefreshToken(
    refreshToken: string,
  ): Promise<RefreshTokenPayload> {
    try {
      const refreshSecret =
        this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');

      const payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(
        refreshToken,
        {
          secret: refreshSecret,
        },
      );

      if (
        payload.type !== 'refresh' ||
        typeof payload.sub !== 'string' ||
        typeof payload.jti !== 'string'
      ) {
        throw new Error('Invalid refresh-token payload');
      }

      return payload;
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  private toSessionUser(user: UserWithAccess) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      gender: user.gender,
      avatarUrl: user.avatarUrl,
      isActive: user.isActive,
      role: {
        id: user.role.id,
        name: user.role.name,
        description: user.role.description,
        status: user.role.status,
      },
      permissions: user.role.rolePermissions
        .map(({ permission }) => permission.name)
        .sort(),
    };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private getDurationInSeconds(
    environmentVariable: string,
    defaultValue: string,
    minimumSeconds: number,
    maximumSeconds: number,
  ): number {
    const value =
      this.configService.get<string>(environmentVariable) ?? defaultValue;

    let durationSeconds: number;

    if (/^\d+$/.test(value)) {
      durationSeconds = Number.parseInt(value, 10);
    } else {
      const match = /^(\d+)(s|m|h|d)$/.exec(value);

      if (!match) {
        throw new Error(
          `${environmentVariable} must use a format such as 30s, 15m, 12h, or 7d`,
        );
      }

      const amount = Number.parseInt(match[1], 10);
      const unit = match[2];

      const multipliers: Record<string, number> = {
        s: 1,
        m: 60,
        h: 60 * 60,
        d: 24 * 60 * 60,
      };

      durationSeconds = amount * multipliers[unit];
    }

    if (
      !Number.isSafeInteger(durationSeconds) ||
      durationSeconds < minimumSeconds ||
      durationSeconds > maximumSeconds
    ) {
      throw new Error(
        `${environmentVariable} must be between ${minimumSeconds} and ${maximumSeconds} seconds`,
      );
    }

    return durationSeconds;
  }
}
