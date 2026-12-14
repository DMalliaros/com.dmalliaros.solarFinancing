import type {
  AuthenticatedUser,
  Credentials,
} from '../domain/authenticated-user.js';

export abstract class AuthProvider {
  abstract authenticate(
    credentials: Credentials,
  ): Promise<AuthenticatedUser | null>;
}
