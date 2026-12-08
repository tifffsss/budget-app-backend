import { Injectable } from '@nestjs/common';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import type {
  CategoryEntity,
  DbSchema,
  Expense,
  ExpenseEntity,
  UserEntity,
} from './storage.types';

/**
 * Utilisateur « Système » (id 1), propriétaire des dépenses quand l'auth est désactivée
 * et des dépenses créées avant l'ajout des comptes. On ne peut pas se connecter avec lui.
 */
export const SYSTEM_USER_ID = 1;

function systemUser(): UserEntity {
  return { id: SYSTEM_USER_ID, username: 'Système', passwordHash: '' };
}

/** Icône utilisée quand aucune n'est précisée (classe PrimeIcons). */
export const DEFAULT_CATEGORY_ICON = 'pi pi-tag';

/** Catégories créées automatiquement si la base n'en contient pas encore. */
const DEFAULT_CATEGORIES: Omit<CategoryEntity, 'id'>[] = [
  { name: 'Courses', icon: 'pi pi-shopping-cart' },
  { name: 'Sorties', icon: 'pi pi-ticket' },
  { name: 'Factures', icon: 'pi pi-file' },
  { name: 'Abonnements', icon: 'pi pi-sync' },
  { name: 'Loyer', icon: 'pi pi-home' },
];

function defaultCategories(): CategoryEntity[] {
  return DEFAULT_CATEGORIES.map((c, i) => ({ id: i + 1, ...c }));
}

/** Icône d'une catégorie par défaut portant ce nom, sinon l'icône générique. */
function iconForName(name: string): string {
  const normalized = name.trim().toLowerCase();
  return (
    DEFAULT_CATEGORIES.find((c) => c.name.toLowerCase() === normalized)?.icon ??
    DEFAULT_CATEGORY_ICON
  );
}

@Injectable()
export class StorageService {
  private readonly dbPath: string;

  constructor() {
    const dataDir = process.env.DATA_DIR ?? join(process.cwd(), 'data');
    this.dbPath = join(dataDir, 'db.json');
  }

  getDb(): DbSchema {
    this.ensureDataDir();
    if (!existsSync(this.dbPath)) {
      const initial: DbSchema = {
        expenses: [],
        categories: defaultCategories(),
        users: [systemUser()],
        budgets: [],
      };
      this.saveDb(initial);
      return initial;
    }
    const db = JSON.parse(readFileSync(this.dbPath, 'utf-8')) as DbSchema;
    if (this.migrateDb(db)) this.saveDb(db);
    return db;
  }

  /**
   * Met à niveau un ancien db.json :
   * - ajoute les catégories par défaut si la clé `categories` est absente ;
   * - ajoute la clé `users` si elle est absente, et l'utilisateur Système (id 1) ;
   * - ajoute la clé `budgets` si elle est absente ;
   * - attribue à l'utilisateur Système les dépenses qui n'ont pas de `userId` ;
   * - donne une icône aux catégories qui n'en ont pas ;
   * - remplace l'ancien champ texte `category` des dépenses par `categoryId`
   *   (la catégorie est créée si aucune ne porte ce nom).
   * Retourne true si la base a été modifiée.
   */
  private migrateDb(db: DbSchema): boolean {
    let dirty = false;
    if (!db.expenses) {
      db.expenses = [];
      dirty = true;
    }
    if (!db.categories) {
      db.categories = defaultCategories();
      dirty = true;
    }
    if (!db.users) {
      db.users = [];
      dirty = true;
    }
    if (!db.budgets) {
      db.budgets = [];
      dirty = true;
    }
    if (!db.users.some((u) => u.id === SYSTEM_USER_ID)) {
      db.users.unshift(systemUser());
      dirty = true;
    }
    for (const expense of db.expenses) {
      if (typeof expense.userId !== 'number') {
        expense.userId = SYSTEM_USER_ID;
        dirty = true;
      }
    }

    for (const category of db.categories) {
      if (typeof category.icon !== 'string') {
        category.icon = iconForName(category.name);
        dirty = true;
      }
    }

    for (const expense of db.expenses) {
      const legacy = expense as ExpenseEntity & { category?: string };
      if (typeof legacy.category !== 'string') continue;

      let category = this.getCategoryByName(db, legacy.category);
      if (!category) {
        category = {
          id: this.getNextCategoryId(db),
          name: legacy.category.trim(),
          icon: iconForName(legacy.category),
        };
        db.categories.push(category);
      }
      expense.categoryId = category.id;
      delete legacy.category;
      dirty = true;
    }
    return dirty;
  }

  saveDb(db: DbSchema): void {
    this.ensureDataDir();
    writeFileSync(this.dbPath, JSON.stringify(db, null, 2), 'utf-8');
  }

  private ensureDataDir(): void {
    const dir = join(this.dbPath, '..');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  }

  getNextExpenseId(db: DbSchema): number {
    if (db.expenses.length === 0) return 1;
    return Math.max(...db.expenses.map((e) => e.id)) + 1;
  }

  /** Dépense de cet utilisateur, ou undefined si elle n'existe pas ou appartient à un autre. */
  getUserExpenseById(
    db: DbSchema,
    id: number,
    userId: number,
  ): ExpenseEntity | undefined {
    return db.expenses.find((e) => e.id === id && e.userId === userId);
  }

  getNextCategoryId(db: DbSchema): number {
    if (db.categories.length === 0) return 1;
    return Math.max(...db.categories.map((c) => c.id)) + 1;
  }

  getCategoryById(db: DbSchema, id: number): CategoryEntity | undefined {
    return db.categories.find((c) => c.id === id);
  }

  getCategoryByName(db: DbSchema, name: string): CategoryEntity | undefined {
    const normalized = name.trim().toLowerCase();
    return db.categories.find((c) => c.name.toLowerCase() === normalized);
  }

  getNextUserId(db: DbSchema): number {
    if (db.users.length === 0) return 1;
    return Math.max(...db.users.map((u) => u.id)) + 1;
  }

  getUserById(db: DbSchema, id: number): UserEntity | undefined {
    return db.users.find((u) => u.id === id);
  }

  /** Recherche insensible à la casse : "Alice" et "alice" sont le même compte. */
  getUserByUsername(db: DbSchema, username: string): UserEntity | undefined {
    const normalized = username.trim().toLowerCase();
    return db.users.find((u) => u.username.toLowerCase() === normalized);
  }

  /** Transforme une dépense stockée en dépense API, avec sa catégorie complète. */
  toExpense(db: DbSchema, entity: ExpenseEntity): Expense {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { categoryId, userId, ...rest } = entity;
    return {
      ...rest,
      category: this.getCategoryById(db, categoryId) ?? null,
    };
  }
}
