import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { SYSTEM_USER_ID, StorageService } from '../storage/storage.service';
import type { UserEntity } from '../storage/storage.types';
import type { JwtPayload } from './jwt.strategy';

export interface PublicUser {
  id: number;
  username: string;
}

export interface AuthResult {
  access_token: string;
  user: PublicUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly storage: StorageService,
    private readonly jwtService: JwtService,
  ) {}

  async register(username: string, password: string): Promise<AuthResult> {
    const db = this.storage.getDb();
    if (this.storage.getUserByUsername(db, username)) {
      throw new ConflictException('Username already taken');
    }
    const user: UserEntity = {
      id: this.storage.getNextUserId(db),
      username,
      passwordHash: await bcrypt.hash(password, 10),
    };
    db.users.push(user);
    this.storage.saveDb(db);
    return this.login(user);
  }

  async loginWithCredentials(
    username: string,
    password: string,
  ): Promise<AuthResult> {
    const db = this.storage.getDb();
    const user = this.storage.getUserByUsername(db, username);
    if (
      !user ||
      user.id === SYSTEM_USER_ID ||
      !(await bcrypt.compare(password, user.passwordHash))
    ) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.login(user);
  }

  private login(user: UserEntity): AuthResult {
    const payload: JwtPayload = { sub: user.id, username: user.username };
    return {
      access_token: this.jwtService.sign(payload),
      user: { id: user.id, username: user.username },
    };
  }
}
