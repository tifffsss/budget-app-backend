import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { UserEntity } from '../storage/storage.types';

/** Utilisateur placé dans la requête par JwtStrategy (routes protégées par un garde JWT). */
export const CurrentUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): UserEntity => {
    const request = ctx
      .switchToHttp()
      .getRequest<Request & { user: UserEntity }>();
    return request.user;
  },
);
