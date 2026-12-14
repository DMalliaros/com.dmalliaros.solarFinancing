export type ProfileName = 'production' | 'staging';

export type AuthProviderName = 'local';

export interface AppConfiguration {
  profile: ProfileName;
  nodeEnv: string;
  port: number;
  corsOrigins: string[];
  swaggerEnabled: boolean;
  logLevel: string;
}

export interface JwtConfiguration {
  secret: string;
  issuer: string;
  audience: string;
  accessTtlSeconds: number;
}

export interface AuthConfiguration {
  provider: AuthProviderName;
  bcryptRounds: number;
  jwt: JwtConfiguration;
}

export interface DatabaseConfiguration {
  url: string;
}

export interface Configuration {
  app: AppConfiguration;
  auth: AuthConfiguration;
  database: DatabaseConfiguration;
}
