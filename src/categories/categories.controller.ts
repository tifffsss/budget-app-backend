import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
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
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  DEFAULT_CATEGORY_ICON,
  StorageService,
} from '../storage/storage.service';
import type { CategoryEntity } from '../storage/storage.types';
import { CreateCategoryDto } from './dto/create-category.dto';

@ApiTags('Categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly storage: StorageService) {}

  @Get()
  @ApiOperation({ summary: 'Lister les catégories (sans connexion)' })
  @ApiResponse({ status: 200, description: 'Liste des catégories' })
  findAll(): CategoryEntity[] {
    return this.storage.getDb().categories;
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth(AUTH_COOKIE)
  @ApiBearerAuth()
  @ApiResponse({ status: 401, description: 'Non connecté' })
  @ApiOperation({ summary: 'Créer une catégorie' })
  @ApiResponse({ status: 201, description: 'Catégorie créée' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  @ApiResponse({ status: 409, description: 'Une catégorie porte déjà ce nom' })
  create(@Body() dto: CreateCategoryDto): CategoryEntity {
    const db = this.storage.getDb();
    if (this.storage.getCategoryByName(db, dto.name)) {
      throw new ConflictException('Category already exists');
    }
    const category: CategoryEntity = {
      id: this.storage.getNextCategoryId(db),
      name: dto.name,
      icon: dto.icon ?? DEFAULT_CATEGORY_ICON,
    };
    db.categories.push(category);
    this.storage.saveDb(db);
    return category;
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth(AUTH_COOKIE)
  @ApiBearerAuth()
  @ApiResponse({ status: 401, description: 'Non connecté' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Supprimer une catégorie' })
  @ApiResponse({ status: 204, description: 'Catégorie supprimée' })
  @ApiResponse({ status: 404, description: 'Catégorie introuvable' })
  @ApiResponse({
    status: 409,
    description: 'Catégorie utilisée par au moins une dépense',
  })
  delete(@Param('id', ParseIntPipe) id: number): void {
    const db = this.storage.getDb();
    const category = this.storage.getCategoryById(db, id);
    if (!category) throw new NotFoundException('Category not found');

    if (db.expenses.some((e) => e.categoryId === id)) {
      throw new ConflictException('Category is used by expenses');
    }

    db.categories = db.categories.filter((c) => c.id !== id);
    this.storage.saveDb(db);
  }
}
