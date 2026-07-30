import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthService } from '../auth.service';

type SessionUser = Awaited<ReturnType<AuthService['getSession']>>;

interface RequestWithUser {
  user: SessionUser;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): SessionUser => {
    const request = context.switchToHttp().getRequest<RequestWithUser>();

    return request.user;
  },
);
