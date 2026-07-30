import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import { AuthService } from './auth.service';
import { AuthenticatedOnly } from './decorators/authenticated-only.decorator';
import { CsrfProtected } from './decorators/csrf-protected.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';

type SessionUser = Awaited<ReturnType<AuthService['getSession']>>;

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(loginDto);

    this.setRefreshTokenCookie(
      response,
      result.refreshToken,
      result.refreshTokenExpiresAt,
    );
    const csrfToken = this.setCsrfCookie(
      response,
      result.refreshTokenExpiresAt,
    );

    return {
      user: result.user,
      accessToken: result.accessToken,
      csrfToken,
    };
  }

  @Public()
  @CsrfProtected()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = this.getRefreshTokenFromCookie(request);

    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    const result = await this.authService.refresh(refreshToken);

    this.setRefreshTokenCookie(
      response,
      result.refreshToken,
      result.refreshTokenExpiresAt,
    );
    const csrfToken = this.setCsrfCookie(
      response,
      result.refreshTokenExpiresAt,
    );

    return {
      user: result.user,
      accessToken: result.accessToken,
      csrfToken,
    };
  }

  @Public()
  @CsrfProtected()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = this.getRefreshTokenFromCookie(request);

    if (refreshToken) {
      await this.authService.logout(refreshToken);
    }

    response.clearCookie(
      this.getRefreshCookieName(),
      this.getRefreshCookieOptions(),
    );
    response.clearCookie(this.getCsrfCookieName(), this.getCsrfCookieOptions());

    return {
      message: 'Logged out successfully',
    };
  }

  @AuthenticatedOnly()
  @Get('session')
  getSession(@CurrentUser() user: SessionUser) {
    return {
      user,
    };
  }

  private setRefreshTokenCookie(
    response: Response,
    refreshToken: string,
    expiresAt: Date,
  ): void {
    response.cookie(this.getRefreshCookieName(), refreshToken, {
      ...this.getRefreshCookieOptions(),
      expires: expiresAt,
    });
  }

  private setCsrfCookie(response: Response, expiresAt: Date): string {
    const csrfToken = randomBytes(32).toString('base64url');

    response.cookie(this.getCsrfCookieName(), csrfToken, {
      ...this.getCsrfCookieOptions(),
      expires: expiresAt,
    });

    return csrfToken;
  }

  private getRefreshTokenFromCookie(request: Request): string | undefined {
    const cookies = request.cookies as
      | Record<string, string | undefined>
      | undefined;

    return cookies?.[this.getRefreshCookieName()];
  }

  private getRefreshCookieName(): string {
    return (
      this.configService.get<string>('REFRESH_COOKIE_NAME') ?? 'refresh_token'
    );
  }

  private getCsrfCookieName(): string {
    return this.configService.get<string>('CSRF_COOKIE_NAME') ?? 'csrf_token';
  }

  private getBaseCookieOptions(): CookieOptions {
    const isProduction =
      this.configService.get<string>('NODE_ENV') === 'production';

    return {
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      path: '/api/auth',
    };
  }

  private getRefreshCookieOptions(): CookieOptions {
    return {
      ...this.getBaseCookieOptions(),
      httpOnly: true,
    };
  }

  private getCsrfCookieOptions(): CookieOptions {
    return {
      ...this.getBaseCookieOptions(),
      httpOnly: false,
      path: '/',
    };
  }
}
