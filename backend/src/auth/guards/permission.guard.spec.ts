import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AUTHENTICATED_ONLY_KEY } from '../decorators/authenticated-only.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { PermissionGuard } from './permission.guard';

function createContext(user?: { permissions: string[] }): ExecutionContext {
  return {
    getHandler: () => function handler() {},
    getClass: () => class TestController {},
    switchToHttp: () => ({
      getRequest: () => ({ user }),
      getResponse: () => ({}),
      getNext: () => undefined,
    }),
  } as unknown as ExecutionContext;
}

describe('PermissionGuard', () => {
  function createGuard(metadata: Record<string, unknown>): PermissionGuard {
    const reflector = {
      getAllAndOverride: jest.fn((key: string) => metadata[key]),
    } as unknown as Reflector;

    return new PermissionGuard(reflector);
  }

  it('allows an explicitly public route', () => {
    const guard = createGuard({ [IS_PUBLIC_KEY]: true });

    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('allows an explicitly authenticated-only route', () => {
    const guard = createGuard({ [AUTHENTICATED_ONLY_KEY]: true });

    expect(
      guard.canActivate(createContext({ permissions: [] })),
    ).toBe(true);
  });

  it('fails closed when a protected route has no permission declaration', () => {
    const guard = createGuard({});

    expect(() =>
      guard.canActivate(createContext({ permissions: [] })),
    ).toThrow(ForbiddenException);
  });

  it('allows a user holding every declared permission', () => {
    const guard = createGuard({
      [PERMISSIONS_KEY]: ['product:read', 'media:read'],
    });

    expect(
      guard.canActivate(
        createContext({ permissions: ['media:read', 'product:read'] }),
      ),
    ).toBe(true);
  });

  it('returns forbidden when any declared permission is missing', () => {
    const guard = createGuard({
      [PERMISSIONS_KEY]: ['product:update'],
    });

    expect(() =>
      guard.canActivate(createContext({ permissions: ['product:read'] })),
    ).toThrow(ForbiddenException);
  });
});
