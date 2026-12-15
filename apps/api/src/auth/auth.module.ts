import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuditModule } from '../audit/audit.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { RefreshCookieService } from './refresh-cookie.service';
import { TokenService } from './token.service';

@Module({
  // Secret'lar TokenService içinde, her imzalama/doğrulamada açıkça verilir.
  imports: [JwtModule.register({}), AuditModule],
  controllers: [AuthController],
  providers: [AuthService, PasswordService, TokenService, RefreshCookieService],
  exports: [TokenService, PasswordService],
})
export class AuthModule {}
