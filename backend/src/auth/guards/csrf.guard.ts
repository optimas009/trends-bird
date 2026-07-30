import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { CSRF_PROTECTED_KEY } from '../decorators/csrf-protected.decorator';

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly configService: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isProtected = this.reflector.getAllAndOverride<boolean>(
      CSRF_PROTECTED_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!isProtected) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    this.validateOrigin(request);

    const cookieName =
      this.configService.get<string>('CSRF_COOKIE_NAME') ?? 'csrf_token';
    const headerName =
      this.configService.get<string>('CSRF_HEADER_NAME') ?? 'x-csrf-token';

    const cookies = request.cookies as
      | Record<string, string | undefined>
      | undefined;
    const cookieToken = cookies?.[cookieName];
    const headerValue = request.headers[headerName.toLowerCase()];
    const headerToken = Array.isArray(headerValue) ? headerValue[0] : headerValue;

    if (
      !cookieToken ||
      typeof headerToken !== 'string' ||
      !this.safeEqual(cookieToken, headerToken)
    ) {
      throw new ForbiddenException('Invalid or missing CSRF token');
    }

    return true;
  }

  private validateOrigin(request: Request): void {
    const origin = request.headers.origin;

    // Non-browser clients may omit Origin. They still must provide the
    // double-submit CSRF cookie and header.
    if (!origin) {
      return;
    }

    const allowedOrigins = (
      this.configService.get<string>('FRONTEND_URL') ??
      'http://localhost:5173'
    )
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);

    if (!allowedOrigins.includes(origin)) {
      throw new ForbiddenException('Request origin is not allowed');
    }
  }

  private safeEqual(first: string, second: string): boolean {
    const firstBuffer = Buffer.from(first);
    const secondBuffer = Buffer.from(second);

    return (
      firstBuffer.length === secondBuffer.length &&
      timingSafeEqual(firstBuffer, secondBuffer)
    );
  }
}
