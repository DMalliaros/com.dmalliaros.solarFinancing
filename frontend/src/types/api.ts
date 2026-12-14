// Copied from the backend:
// - src/notes/domain/note.ts
// - src/notes/contracts/create-note.request.ts
// - src/auth/contracts/login.request.ts
// - src/auth/contracts/login.response.ts
// - src/users/contracts/user.response.ts
// - src/users/contracts/change-password.request.ts
// Keep these definitions in sync manually.

export type Role = 'admin' | 'user';

export interface User {
  id: string;
  username: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LoginInput {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: User;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface Note {
  id: string;
  text: string;
  createdAt: string;
}

export interface CreateNoteInput {
  text: string;
}
