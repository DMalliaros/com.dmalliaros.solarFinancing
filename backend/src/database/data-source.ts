import 'reflect-metadata';
import type { DataSourceOptions } from 'typeorm';
import { NoteEntity } from '../notes/repository/note.entity.js';
import { UserEntity } from '../users/repository/user.entity.js';
import { migrations } from './migrations/index.js';

export function createDataSourceOptions(
  connectionString: string,
): DataSourceOptions {
  return {
    type: 'postgres',
    url: connectionString,
    entities: [NoteEntity, UserEntity],
    migrations,
    synchronize: false,
    logging: false,
  };
}
