import { Inject, Injectable } from '@nestjs/common';
import bcrypt from 'bcrypt';
import {
  CONFIGURATION,
  type Configuration,
} from '../../config/configuration.js';
import { PasswordHasher } from './password-hasher.js';

@Injectable()
export class BcryptPasswordHasher implements PasswordHasher {
  private readonly rounds: number;

  constructor(
    @Inject(CONFIGURATION)
    config: Configuration,
  ) {
    this.rounds = config.auth.bcryptRounds;
  }

  hash(plaintext: string): Promise<string> {
    return bcrypt.hash(plaintext, this.rounds);
  }

  verify(plaintext: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plaintext, hash);
  }
}
