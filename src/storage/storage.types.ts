export interface CategoryEntity {
  id: number;
  name: string;
  /** Classe(s) CSS de l'icône, ex. "pi pi-home" (PrimeIcons). */
  icon: string;
}

/** Dépense telle qu'elle est stockée dans db.json (référence la catégorie par son id). */
export interface ExpenseEntity {
  id: number;
  label: string;
  amount: number;
  categoryId: number;
  /** Propriétaire de la dépense. */
  userId: number;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

/** Dépense telle qu'elle est renvoyée par l'API (catégorie complète). */
export interface Expense extends Omit<ExpenseEntity, 'categoryId' | 'userId'> {
  category: CategoryEntity | null;
}

/** Utilisateur stocké dans db.json (le mot de passe n'est jamais stocké en clair). */
export interface UserEntity {
  id: number;
  username: string;
  passwordHash: string;
}

/** Budget mensuel d'un utilisateur, stocké dans db.json. */
export interface BudgetEntity {
  userId: number;
  month: string; // YYYY-MM
  amount: number;
}

/** Budget tel qu'il est renvoyé par l'API. */
export interface Budget {
  month: string; // YYYY-MM
  amount: number;
  /** false si aucun budget n'a été défini pour ce mois (valeur reprise d'un mois précédent ou par défaut). */
  isSet: boolean;
}

export interface DbSchema {
  expenses: ExpenseEntity[];
  categories: CategoryEntity[];
  users: UserEntity[];
  budgets: BudgetEntity[];
}
