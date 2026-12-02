import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { SYSTEM_USER_ID, StorageService } from '../storage/storage.service';
import type { UserEntity } from '../storage/storage.types';

/**
 * Connexion facultative : ne bloque jamais la requête.
 * - JWT valide (cookie ou Bearer) : request.user est l'utilisateur connecté ;
 * - pas de token, ou token invalide/expiré : request.user est l'utilisateur Système (id 1).
 */
@Injectable()
export class BudgetAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly storage: StorageService) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      await super.canActivate(context);
    } catch {
      // pas connecté : on continue en tant qu'utilisateur Système
    }
    return true;
  }

  handleRequest<TUser = UserEntity>(_err: unknown, user: TUser | false): TUser {
    if (user) return user;
    // getDb() crée l'utilisateur Système s'il manque
    const db = this.storage.getDb();
    return this.storage.getUserById(db, SYSTEM_USER_ID) as TUser;
  }
}
