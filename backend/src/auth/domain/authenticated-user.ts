import type { Role } from '../../users/domain/role.js';

export interface Credentials {
  username: string;
  password: string;
}

export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthPrincipal {
  userId: string;
  username: string;
  role: Role;
  mustChangePassword: boolean;
}
