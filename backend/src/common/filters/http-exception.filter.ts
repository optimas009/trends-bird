import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Prisma } from '../../generated/prisma/client';

interface ErrorBody {
  statusCode?: number;
  message?: string | string[];
  error?: string;
  code?: string;
  fields?: Record<string, string[]>;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    const normalized = this.normalizeException(exception);

    if (normalized.status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.url}: ${this.describeException(exception)}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(normalized.status).json({
      success: false,
      error: {
        code: normalized.code,
        message: normalized.message,
        ...(normalized.fields ? { fields: normalized.fields } : {}),
      },
    });
  }

  private normalizeException(exception: unknown): {
    status: number;
    code: string;
    message: string;
    fields?: Record<string, string[]>;
  } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();
      const body: ErrorBody =
        typeof response === 'string'
          ? { message: response }
          : (response as ErrorBody);
      const hasValidationMessages = Array.isArray(body.message);
      const messages = Array.isArray(body.message)
        ? body.message
        : body.message
          ? [body.message]
          : [exception.message];

      const inferredFields =
        body.fields ??
        (hasValidationMessages
          ? this.validationFields(messages)
          : this.inferFieldsFromMessage(status, messages[0]));

      return {
        status,
        code: body.code ?? this.codeFromStatus(status),
        message:
          messages.length === 1 ? messages[0] : 'Request validation failed',
        ...(inferredFields ? { fields: inferredFields } : {}),
      };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        return {
          status: HttpStatus.CONFLICT,
          code: 'CONFLICT',
          message: 'A record with the same unique value already exists',
        };
      }

      if (exception.code === 'P2003' || exception.code === 'P2014') {
        return {
          status: HttpStatus.CONFLICT,
          code: 'RELATION_CONFLICT',
          message: 'The operation conflicts with a related record',
        };
      }

      if (exception.code === 'P2025') {
        return {
          status: HttpStatus.NOT_FOUND,
          code: 'NOT_FOUND',
          message: 'The requested record was not found',
        };
      }
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected server error occurred',
    };
  }

  private inferFieldsFromMessage(
    status: number,
    message: string,
  ): Record<string, string[]> | undefined {
    if (
      status !== HttpStatus.BAD_REQUEST &&
      status !== HttpStatus.CONFLICT &&
      status !== HttpStatus.UNPROCESSABLE_ENTITY
    ) {
      return undefined;
    }

    const normalized = message.toLowerCase();
    const mappings: Array<[RegExp, string]> = [
      [/refresh token|csrf/, 'session'],
      [/email/, 'email'],
      [/password/, 'password'],
      [/sale price/, 'salePrice'],
      [/low.stock threshold|threshold/, 'lowStockThreshold'],
      [/stock/, 'stock'],
      [/variant sku|variant skus/, 'variants'],
      [/sku/, 'sku'],
      [/thumbnail|product media|variant media|media attachment/, 'media'],
      [/attribute value|attribute combination|participating attributes|variant/, 'variants'],
      [/categor/, 'categoryIds'],
      [/brand/, 'brandId'],
      [/role/, 'roleId'],
      [/permission/, 'permissionIds'],
      [/slug/, 'slug'],
      [/price/, 'price'],
      [/name/, 'name'],
    ];

    const match = mappings.find(([pattern]) => pattern.test(normalized));
    return match ? { [match[1]]: [message] } : { request: [message] };
  }

  private validationFields(messages: string[]): Record<string, string[]> {
    const fields: Record<string, string[]> = {};

    for (const message of messages) {
      const firstWord = message.split(/\s+/)[0]?.replace(/[^a-zA-Z0-9_]/g, '');
      const field = firstWord ? firstWord.charAt(0).toLowerCase() + firstWord.slice(1) : 'request';
      fields[field] = [...(fields[field] ?? []), message];
    }

    return fields;
  }

  private codeFromStatus(status: number): string {
    const codes: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      422: 'UNPROCESSABLE_ENTITY',
      429: 'TOO_MANY_REQUESTS',
    };

    return codes[status] ?? 'HTTP_ERROR';
  }

  private describeException(exception: unknown): string {
    if (exception instanceof Error) {
      return exception.message;
    }

    return String(exception);
  }
}
