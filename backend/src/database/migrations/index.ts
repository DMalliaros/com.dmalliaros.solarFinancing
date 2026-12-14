import type { MigrationInterface } from 'typeorm';
import { Init1797094231654 } from './1797094231654-Init.js';
import { AddUsersAndNoteOwners1797244201560 } from './1797244201560-AddUsersAndNoteOwners.js';
import { DropNotes1797266452385 } from './1797266452385-DropNotes.js';
import { CreateQuotes1797266452386 } from './1797266452386-CreateQuotes.js';

// Add every new migration class here so the runtime DataSource and the CLI see
// the same ordered history.
export const migrations: Array<new () => MigrationInterface> = [
  Init1797094231654,
  AddUsersAndNoteOwners1797244201560,
  DropNotes1797266452385,
  CreateQuotes1797266452386,
];
