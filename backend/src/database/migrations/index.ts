import type { MigrationInterface } from 'typeorm';
import { AddUsers1797244201560 } from './1797244201560-AddUsers.js';
import { CreateQuotes1797266452386 } from './1797266452386-CreateQuotes.js';
import { ReplaceUsernameWithFullName1797273598308 } from './1797273598308-ReplaceUsernameWithFullName.js';

// Add every new migration class here so the runtime DataSource and the CLI see
// the same ordered history.
export const migrations: Array<new () => MigrationInterface> = [
  AddUsers1797244201560,
  CreateQuotes1797266452386,
  ReplaceUsernameWithFullName1797273598308,
];
