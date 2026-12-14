import type {
  AuthenticatedUser,
  Credentials,
} from '../domain/authenticated-user.js';

export interface LoginResult {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthenticatedUser;
}

export abstract class AuthService {
  abstract login(credentials: Credentials): Promise<LoginResult>;
}
