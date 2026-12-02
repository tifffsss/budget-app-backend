import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { StorageService } from '../storage/storage.service';
import type { UserEntity } from '../storage/storage.types';
import { AUTH_COOKIE, JWT_SECRET } from './auth.constants';

export interface JwtPayload {
  sub: number;
  username: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly storage: StorageService) {
    super({
      // Le token est lu dans le cookie, ou à défaut dans l'en-tête Authorization: Bearer
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request) =>
          (req?.cookies as Record<string, string> | undefined)?.[AUTH_COOKIE] ??
          null,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: JWT_SECRET,
    });
  }

  validate(payload: JwtPayload): UserEntity {
    const db = this.storage.getDb();
    const user = this.storage.getUserById(db, payload.sub);
    if (!user) throw new UnauthorizedException();
    return user;
  }
}
