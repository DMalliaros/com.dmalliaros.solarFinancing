import type { Role } from '../../users/domain/role.js';

export interface Credentials {
  email: string;
  password: string;
}

export interface AuthenticatedUser {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthPrincipal {
  userId: string;
  email: string;
  fullName: string;
  role: Role;
  mustChangePassword: boolean;
}
