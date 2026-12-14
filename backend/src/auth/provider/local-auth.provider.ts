import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '../../shared/password/password-hasher.js';
import { normalizeEmail } from '../../users/domain/user.js';
import { UserRepository } from '../../users/repository/user.repository.js';
import type {
  AuthenticatedUser,
  Credentials,
} from '../domain/authenticated-user.js';
import { AuthProvider } from './auth-provider.js';

const DUMMY_PASSWORD = 'local-auth-dummy-password';

@Injectable()
export class LocalAuthProvider implements AuthProvider {
  private dummyHashPromise: Promise<string> | null = null;

  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async authenticate(
    credentials: Credentials,
  ): Promise<AuthenticatedUser | null> {
    const user = await this.users.findActiveByEmail(
      normalizeEmail(credentials.email),
    );

    if (!user) {
      await this.hasher.verify(credentials.password, await this.getDummyHash());
      return null;
    }

    const matches = await this.hasher.verify(
      credentials.password,
      user.passwordHash,
    );
    if (!matches) {
      return null;
    }

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private getDummyHash(): Promise<string> {
    if (this.dummyHashPromise === null) {
      this.dummyHashPromise = this.hasher
        .hash(DUMMY_PASSWORD)
        .catch((error) => {
          this.dummyHashPromise = null;
          throw error;
        });
    }
    return this.dummyHashPromise;
  }
}
