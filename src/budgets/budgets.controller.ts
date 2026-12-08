import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AUTH_COOKIE } from '../auth/auth.constants';
import { BudgetAuthGuard } from '../auth/budget-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { StorageService } from '../storage/storage.service';
import type { Budget, UserEntity } from '../storage/storage.types';
import { UpdateBudgetDto } from './dto/update-budget.dto';

/** Budget renvoyé quand l'utilisateur n'en a encore défini aucun. */
export const DEFAULT_BUDGET = 1000;

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

@ApiTags('Budgets')
@UseGuards(BudgetAuthGuard)
@ApiCookieAuth(AUTH_COOKIE)
@ApiBearerAuth()
@Controller('budgets')
export class BudgetsController {
  constructor(private readonly storage: StorageService) {}

  @Get(':month')
  @ApiOperation({
    summary: 'Récupérer mon budget d’un mois',
    description:
      'Si aucun budget n’est défini pour ce mois, renvoie celui du mois précédent le plus proche, ' +
      `sinon ${DEFAULT_BUDGET} (isSet vaut alors false).`,
  })
  @ApiParam({
    name: 'month',
    example: '2026-12',
    description: 'Mois au format YYYY-MM',
  })
  @ApiResponse({ status: 200, description: 'Budget du mois' })
  @ApiResponse({ status: 400, description: 'Mois invalide' })
  findOne(
    @Param('month') month: string,
    @CurrentUser() user: UserEntity,
  ): Budget {
    this.assertValidMonth(month);
    const db = this.storage.getDb();
    const budgets = db.budgets.filter((b) => b.userId === user.id);

    const exact = budgets.find((b) => b.month === month);
    if (exact) return { month, amount: exact.amount, isSet: true };

    // Mois précédent le plus proche (les chaînes YYYY-MM se comparent dans l'ordre chronologique).
    const previous = budgets
      .filter((b) => b.month < month)
      .sort((a, b) => b.month.localeCompare(a.month))[0];
    return { month, amount: previous?.amount ?? DEFAULT_BUDGET, isSet: false };
  }

  @Put(':month')
  @ApiOperation({ summary: 'Définir mon budget d’un mois' })
  @ApiParam({
    name: 'month',
    example: '2026-12',
    description: 'Mois au format YYYY-MM',
  })
  @ApiResponse({ status: 200, description: 'Budget enregistré' })
  @ApiResponse({ status: 400, description: 'Mois ou montant invalide' })
  update(
    @Param('month') month: string,
    @Body() dto: UpdateBudgetDto,
    @CurrentUser() user: UserEntity,
  ): Budget {
    this.assertValidMonth(month);
    const db = this.storage.getDb();
    const existing = db.budgets.find(
      (b) => b.userId === user.id && b.month === month,
    );
    if (existing) {
      existing.amount = dto.amount;
    } else {
      db.budgets.push({ userId: user.id, month, amount: dto.amount });
    }
    this.storage.saveDb(db);
    return { month, amount: dto.amount, isSet: true };
  }

  private assertValidMonth(month: string): void {
    if (!MONTH_PATTERN.test(month)) {
      throw new BadRequestException('Month must be in YYYY-MM format');
    }
  }
}
