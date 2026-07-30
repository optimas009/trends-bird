import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';

interface PaginatedResponse {
  data: unknown;
  meta?: unknown;
  pagination?: unknown;
}

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    return next.handle().pipe(map((value: unknown) => this.wrap(value)));
  }

  private wrap(value: unknown): unknown {
    if (this.isAlreadyWrapped(value)) {
      return value;
    }

    if (this.isPaginatedResponse(value)) {
      return {
        success: true,
        data: value.data,
        meta: value.meta ?? value.pagination,
      };
    }

    return {
      success: true,
      data: value ?? null,
    };
  }

  private isAlreadyWrapped(value: unknown): boolean {
    return (
      typeof value === 'object' &&
      value !== null &&
      'success' in value &&
      typeof (value as { success?: unknown }).success === 'boolean'
    );
  }

  private isPaginatedResponse(value: unknown): value is PaginatedResponse {
    return (
      typeof value === 'object' &&
      value !== null &&
      'data' in value &&
      ('meta' in value || 'pagination' in value)
    );
  }
}
