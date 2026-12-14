import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { CONFIGURATION, type Configuration } from '../config/configuration.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './controller/auth.controller.js';
import { RegisterController } from './controller/register.controller.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { MustChangePasswordGuard } from './guards/must-change-password.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { AuthProvider } from './provider/auth-provider.js';
import { LocalAuthProvider } from './provider/local-auth.provider.js';
import { AuthService } from './service/auth.service.js';
import { AuthServiceImpl } from './service/auth.service.impl.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';

@Module({
  imports: [
    PassportModule,
    UsersModule,
    JwtModule.registerAsync({
      global: true,
      inject: [CONFIGURATION],
      useFactory: (config: Configuration) => ({
        secret: config.auth.jwt.secret,
        signOptions: {
          algorithm: 'HS256',
          expiresIn: config.auth.jwt.accessTtlSeconds,
          issuer: config.auth.jwt.issuer,
          audience: config.auth.jwt.audience,
        },
      }),
    }),
  ],
  controllers: [AuthController, RegisterController],
  providers: [
    JwtStrategy,
    LocalAuthProvider,
    {
      provide: AuthProvider,
      inject: [CONFIGURATION, LocalAuthProvider],
      useFactory: (config: Configuration, local: LocalAuthProvider) => {
        const provider: string = config.auth.provider;
        if (provider === 'local') {
          return local;
        }
        throw new Error(
          `Unsupported auth provider "${provider}". Only "local" is implemented.`,
        );
      },
    },
    AuthServiceImpl,
    { provide: AuthService, useExisting: AuthServiceImpl },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: MustChangePasswordGuard },
  ],
})
export class AuthModule {}
