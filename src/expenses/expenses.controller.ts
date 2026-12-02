import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AUTH_COOKIE } from '../auth/auth.constants';
import { BudgetAuthGuard } from '../auth/budget-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { StorageService } from '../storage/storage.service';
import type {
  DbSchema,
  Expense,
  ExpenseEntity,
  UserEntity,
} from '../storage/storage.types';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';

@ApiTags('Expenses')
@UseGuards(BudgetAuthGuard)
@ApiCookieAuth(AUTH_COOKIE)
@ApiBearerAuth()
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly storage: StorageService) {}

  @Get()
  @ApiOperation({
    summary: 'Lister mes dépenses (plus récentes en premier)',
  })
  @ApiResponse({ status: 200, description: 'Liste des dépenses' })
  findAll(@CurrentUser() user: UserEntity): Expense[] {
    const db = this.storage.getDb();
    return db.expenses
      .filter((e) => e.userId === user.id)
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((e) => this.storage.toExpense(db, e));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Récupérer une dépense' })
  @ApiResponse({ status: 200, description: 'Dépense' })
  @ApiResponse({
    status: 404,
    description: 'Dépense introuvable (ou appartenant à un autre utilisateur)',
  })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: UserEntity,
  ): Expense {
    const db = this.storage.getDb();
    const expense = this.storage.getUserExpenseById(db, id, user.id);
    if (!expense) throw new NotFoundException('Expense not found');
    return this.storage.toExpense(db, expense);
  }

  @Post()
  @ApiOperation({ summary: 'Créer une dépense' })
  @ApiResponse({ status: 201, description: 'Dépense créée' })
  @ApiResponse({
    status: 400,
    description: 'Données invalides ou catégorie inconnue',
  })
  create(
    @Body() dto: CreateExpenseDto,
    @CurrentUser() user: UserEntity,
  ): Expense {
    const db = this.storage.getDb();
    this.assertCategoryExists(db, dto.categoryId);
    const expense: ExpenseEntity = {
      id: this.storage.getNextExpenseId(db),
      label: dto.label,
      amount: dto.amount,
      categoryId: dto.categoryId,
      userId: user.id,
      date: dto.date,
      createdAt: new Date().toISOString(),
    };
    db.expenses.push(expense);
    this.storage.saveDb(db);
    return this.storage.toExpense(db, expense);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Modifier une dépense' })
  @ApiResponse({ status: 200, description: 'Dépense modifiée' })
  @ApiResponse({
    status: 400,
    description: 'Données invalides ou catégorie inconnue',
  })
  @ApiResponse({
    status: 404,
    description: 'Dépense introuvable (ou appartenant à un autre utilisateur)',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateExpenseDto,
    @CurrentUser() user: UserEntity,
  ): Expense {
    const db = this.storage.getDb();
    const expense = this.storage.getUserExpenseById(db, id, user.id);
    if (!expense) throw new NotFoundException('Expense not found');
    this.assertCategoryExists(db, dto.categoryId);
    expense.label = dto.label;
    expense.amount = dto.amount;
    expense.categoryId = dto.categoryId;
    expense.date = dto.date;
    this.storage.saveDb(db);
    return this.storage.toExpense(db, expense);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Supprimer une dépense' })
  @ApiResponse({ status: 204, description: 'Dépense supprimée' })
  @ApiResponse({
    status: 404,
    description: 'Dépense introuvable (ou appartenant à un autre utilisateur)',
  })
  delete(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: UserEntity,
  ): void {
    const db = this.storage.getDb();
    const expense = this.storage.getUserExpenseById(db, id, user.id);
    if (!expense) throw new NotFoundException('Expense not found');
    db.expenses = db.expenses.filter((e) => e.id !== id);
    this.storage.saveDb(db);
  }

  private assertCategoryExists(db: DbSchema, categoryId: number): void {
    if (!this.storage.getCategoryById(db, categoryId)) {
      throw new BadRequestException('Category not found');
    }
  }
}
