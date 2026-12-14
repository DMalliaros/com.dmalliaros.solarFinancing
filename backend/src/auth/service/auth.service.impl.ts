import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  CONFIGURATION,
  type Configuration,
} from '../../config/configuration.js';
import type { Credentials } from '../domain/authenticated-user.js';
import { AuthProvider } from '../provider/auth-provider.js';
import type { AuthService, LoginResult } from './auth.service.js';

@Injectable()
export class AuthServiceImpl implements AuthService {
  constructor(
    private readonly authProvider: AuthProvider,
    private readonly jwt: JwtService,
    @Inject(CONFIGURATION) private readonly config: Configuration,
  ) {}

  async login(credentials: Credentials): Promise<LoginResult> {
    const user = await this.authProvider.authenticate(credentials);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      pwdChangeRequired: user.mustChangePassword,
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.config.auth.jwt.accessTtlSeconds,
      user,
    };
  }
}
