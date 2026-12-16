import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { AUTH_THROTTLE, REFRESH_COOKIE_NAME } from './auth.constants';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { AuthSessionResponseDto, AuthUserResponseDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import type { AuthenticatedUser, AuthSessionResult } from './interfaces/auth.interfaces';
import { RefreshCookieService } from './refresh-cookie.service';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly refreshCookie: RefreshCookieService,
  ) {}

  @Public()
  @Throttle({ default: AUTH_THROTTLE.login })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Personel girişi',
    description:
      'E-posta ve parola doğrulanır. Access token yanıt gövdesinde döner; refresh token ' +
      `HttpOnly + SameSite=Strict "${REFRESH_COOKIE_NAME}" cookie'si olarak set edilir. ` +
      'IP başına dakikada en fazla 5 deneme.',
  })
  @ApiOkResponse({ type: AuthSessionResponseDto })
  @ApiBadRequestResponse({ description: 'Geçersiz veya eksik alan (doğrulama hatası).' })
  @ApiUnauthorizedResponse({ description: 'E-posta veya parola hatalı / hesap pasif.' })
  @ApiTooManyRequestsResponse({ description: 'Çok fazla deneme; bir süre sonra tekrar deneyin.' })
  async login(
    @Body() dto: LoginDto,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<AuthSessionResponseDto> {
    const session = await this.authService.login(dto, request.ip);
    return this.respondWithSession(reply, session);
  }

  @Public()
  @Throttle({ default: AUTH_THROTTLE.refresh })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiCookieAuth()
  @ApiOperation({
    summary: 'Access token yenileme',
    description:
      'Refresh cookie ile yeni access token alınır. Refresh token her kullanımda döndürülür (rotasyon); ' +
      'eski token tekrar kullanılırsa oturum iptal edilir.',
  })
  @ApiOkResponse({ type: AuthSessionResponseDto })
  @ApiUnauthorizedResponse({ description: 'Refresh token yok, geçersiz veya süresi dolmuş.' })
  @ApiTooManyRequestsResponse({ description: 'Çok fazla istek.' })
  async refresh(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<AuthSessionResponseDto> {
    const session = await this.authService.refresh(this.refreshCookie.read(request), request.ip);
    return this.respondWithSession(reply, session);
  }

  @Public()
  @Throttle({ default: AUTH_THROTTLE.refresh })
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiOperation({
    summary: 'Oturumu kapatma',
    description:
      'Refresh token geçersiz kılınır ve cookie temizlenir. İşlem idempotenttir; ' +
      'access token süresi dolmuş olsa da çıkış yapılabilsin diye cookie tabanlıdır.',
  })
  @ApiNoContentResponse({ description: 'Oturum kapatıldı.' })
  @ApiTooManyRequestsResponse({ description: 'Çok fazla istek.' })
  async logout(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    await this.authService.logout(this.refreshCookie.read(request), request.ip);
    this.refreshCookie.clear(reply);
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Giriş yapmış personelin profili' })
  @ApiOkResponse({ type: AuthUserResponseDto })
  @ApiUnauthorizedResponse({ description: 'Access token yok, geçersiz veya süresi dolmuş.' })
  me(@CurrentUser() user: AuthenticatedUser): AuthUserResponseDto {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      lastLoginAt: user.lastLoginAt,
    };
  }

  private respondWithSession(
    reply: FastifyReply,
    session: AuthSessionResult,
  ): AuthSessionResponseDto {
    this.refreshCookie.set(reply, session.refreshToken);
    return {
      accessToken: session.accessToken,
      tokenType: 'Bearer',
      expiresIn: session.expiresIn,
      user: session.user,
    };
  }
}
