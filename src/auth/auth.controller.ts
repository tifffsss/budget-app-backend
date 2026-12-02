import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { CookieOptions, Response } from 'express';
import type { UserEntity } from '../storage/storage.types';
import { AUTH_COOKIE } from './auth.constants';
import { AuthService } from './auth.service';
import type { PublicUser } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from './jwt-auth.guard';

const COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
};

const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 jours, comme le JWT

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({
    summary: 'Créer un compte (connecte aussitôt l’utilisateur)',
  })
  @ApiResponse({ status: 201, description: 'Compte créé, cookie posé' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  @ApiResponse({ status: 409, description: 'Nom d’utilisateur déjà pris' })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PublicUser> {
    const { access_token, user } = await this.authService.register(
      dto.username,
      dto.password,
    );
    res.cookie(AUTH_COOKIE, access_token, {
      ...COOKIE_OPTIONS,
      maxAge: COOKIE_MAX_AGE,
    });
    return user;
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Se connecter' })
  @ApiResponse({
    status: 200,
    description: 'Cookie posé, renvoie l’utilisateur',
  })
  @ApiResponse({ status: 401, description: 'Identifiants invalides' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PublicUser> {
    const { access_token, user } = await this.authService.loginWithCredentials(
      dto.username,
      dto.password,
    );
    res.cookie(AUTH_COOKIE, access_token, {
      ...COOKIE_OPTIONS,
      maxAge: COOKIE_MAX_AGE,
    });
    return user;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Se déconnecter (supprime le cookie)' })
  @ApiResponse({ status: 200, description: 'Cookie supprimé' })
  logout(@Res({ passthrough: true }) res: Response): { ok: true } {
    res.clearCookie(AUTH_COOKIE, COOKIE_OPTIONS);
    return { ok: true };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @ApiCookieAuth(AUTH_COOKIE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Utilisateur connecté' })
  @ApiResponse({ status: 200, description: 'Utilisateur connecté' })
  @ApiResponse({ status: 401, description: 'Non connecté' })
  me(@CurrentUser() user: UserEntity): PublicUser {
    return { id: user.id, username: user.username };
  }
}
