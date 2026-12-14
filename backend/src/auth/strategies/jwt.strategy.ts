import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import {
  CONFIGURATION,
  type Configuration,
} from '../../config/configuration.js';
import { Role } from '../../users/domain/role.js';
import type { AuthPrincipal } from '../domain/authenticated-user.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(@Inject(CONFIGURATION) config: Configuration) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.auth.jwt.secret,
      algorithms: ['HS256'],
      issuer: config.auth.jwt.issuer,
      audience: config.auth.jwt.audience,
    });
  }

  validate(payload: unknown): AuthPrincipal {
    const principal = toAuthPrincipal(payload);
    if (!principal) {
      throw new UnauthorizedException('Invalid or missing access token');
    }
    return principal;
  }
}

export function toAuthPrincipal(payload: unknown): AuthPrincipal | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }

  const claims = payload as Record<string, unknown>;
  if (typeof claims.sub !== 'string' || !UUID_PATTERN.test(claims.sub)) {
    return null;
  }
  if (typeof claims.email !== 'string' || claims.email.length === 0) {
    return null;
  }
  if (typeof claims.fullName !== 'string' || claims.fullName.length === 0) {
    return null;
  }
  if (claims.role !== Role.Admin && claims.role !== Role.User) {
    return null;
  }
  if (typeof claims.pwdChangeRequired !== 'boolean') {
    return null;
  }

  return {
    userId: claims.sub,
    email: claims.email,
    fullName: claims.fullName,
    role: claims.role,
    mustChangePassword: claims.pwdChangeRequired,
  };
}
