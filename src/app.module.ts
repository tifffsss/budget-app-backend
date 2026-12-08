import { Module } from '@nestjs/common';
import { StorageModule } from './storage/storage.module';
import { ExpensesModule } from './expenses/expenses.module';
import { CategoriesModule } from './categories/categories.module';
import { AuthModule } from './auth/auth.module';
import { BudgetsModule } from './budgets/budgets.module';

@Module({
  imports: [
    StorageModule,
    AuthModule,
    ExpensesModule,
    CategoriesModule,
    BudgetsModule,
  ],
})
export class AppModule {}
