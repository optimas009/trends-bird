import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { CSRF_PROTECTED_KEY } from '../decorators/csrf-protected.decorator';
import { CsrfGuard } from './csrf.guard';

interface RequestInput {
  origin?: string;
  cookieToken?: string;
  headerToken?: string;
}

function createContext(input: RequestInput = {}): ExecutionContext {
  return {
    getHandler: () => function handler() {},
    getClass: () => class TestController {},
    switchToHttp: () => ({
      getRequest: () => ({
        cookies: input.cookieToken
          ? { csrf_token: input.cookieToken }
          : {},
        headers: {
          ...(input.origin ? { origin: input.origin } : {}),
          ...(input.headerToken
            ? { 'x-csrf-token': input.headerToken }
            : {}),
        },
      }),
      getResponse: () => ({}),
      getNext: () => undefined,
    }),
  } as unknown as ExecutionContext;
}

describe('CsrfGuard', () => {
  function createGuard(protectedRoute = true): CsrfGuard {
    const reflector = {
      getAllAndOverride: jest.fn((key: string) =>
        key === CSRF_PROTECTED_KEY ? protectedRoute : undefined,
      ),
    } as unknown as Reflector;

    const configService = {
      get: jest.fn((key: string) => {
        const values: Record<string, string> = {
          FRONTEND_URL: 'http://localhost:5173',
          CSRF_COOKIE_NAME: 'csrf_token',
          CSRF_HEADER_NAME: 'x-csrf-token',
        };

        return values[key];
      }),
    } as unknown as ConfigService;

    return new CsrfGuard(reflector, configService);
  }

  it('does not apply to routes without CSRF metadata', () => {
    expect(createGuard(false).canActivate(createContext())).toBe(true);
  });

  it('accepts matching cookie and header tokens from an allowed origin', () => {
    expect(
      createGuard().canActivate(
        createContext({
          origin: 'http://localhost:5173',
          cookieToken: 'same-token',
          headerToken: 'same-token',
        }),
      ),
    ).toBe(true);
  });

  it('rejects a missing or mismatched CSRF token', () => {
    expect(() =>
      createGuard().canActivate(
        createContext({
          cookieToken: 'cookie-token',
          headerToken: 'different-token',
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects a browser request from an untrusted origin', () => {
    expect(() =>
      createGuard().canActivate(
        createContext({
          origin: 'https://untrusted.example',
          cookieToken: 'same-token',
          headerToken: 'same-token',
        }),
      ),
    ).toThrow(ForbiddenException);
  });
});
