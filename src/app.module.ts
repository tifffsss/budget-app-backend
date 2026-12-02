import { Module } from '@nestjs/common';
import { StorageModule } from './storage/storage.module';
import { ExpensesModule } from './expenses/expenses.module';
import { CategoriesModule } from './categories/categories.module';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [StorageModule, AuthModule, ExpensesModule, CategoriesModule],
})
export class AppModule {}
