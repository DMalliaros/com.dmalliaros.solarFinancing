import type { User } from '../domain/user.js';

export abstract class UserRepository {
  abstract findActiveById(id: string): Promise<User | null>;

  abstract findActiveByUsername(username: string): Promise<User | null>;

  abstract findActiveByEmail(email: string): Promise<User | null>;

  abstract countActiveAdmins(): Promise<number>;

  abstract save(user: User): Promise<void>;
}
