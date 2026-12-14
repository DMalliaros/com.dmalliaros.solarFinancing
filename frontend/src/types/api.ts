// Copied from the backend:
// - src/auth/contracts/login.request.ts
// - src/auth/contracts/login.response.ts
// - src/users/contracts/create-user.request.ts
// - src/users/contracts/user.response.ts
// - src/users/contracts/change-password.request.ts
// - src/quotes/contracts/create-quote.request.ts
// - src/quotes/contracts/quote.response.ts
// - src/quotes/contracts/quote-list.response.ts
// - src/quotes/contracts/admin-quote.response.ts
// - src/quotes/contracts/admin-quote-list.response.ts
// Keep these definitions in sync manually.

export type Role = 'admin' | 'user';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  role: Role;
  user: User;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export type RiskBand = 'A' | 'B' | 'C';

export interface CreateQuoteInput {
  address: string;
  monthlyConsumptionKwh: number;
  systemSizeKw: number;
  downPayment?: number;
}

export interface QuoteOffer {
  termYears: number;
  apr: number;
  principalUsed: number;
  monthlyPayment: number;
}

export interface Quote {
  id: string;
  currency: string;
  address: string;
  monthlyConsumptionKwh: number;
  systemSizeKw: number;
  downPayment: number;
  systemPrice: number;
  principal: number;
  riskBand: RiskBand;
  apr: number;
  offers: QuoteOffer[];
  createdAt: string;
  expiresAt: string;
}

export interface QuoteListResponse {
  results: Quote[];
}

export interface QuoteOwner {
  id: string;
  fullName: string;
  email: string;
}

export interface AdminQuote extends Quote {
  owner: QuoteOwner;
}

export interface AdminQuoteListResponse {
  results: AdminQuote[];
}
