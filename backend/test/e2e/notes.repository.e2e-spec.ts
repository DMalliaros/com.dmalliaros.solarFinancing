import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDataSourceOptions } from '../../src/database/data-source.js';
import type { Note } from '../../src/notes/domain/note.js';
import { NoteEntity } from '../../src/notes/repository/note.entity.js';
import { TypeOrmNoteRepository } from '../../src/notes/repository/typeorm-note.repository.js';
import { startTestDatabase } from './support/test-database.js';

describe('TypeOrmNoteRepository', () => {
  let container: StartedPostgreSqlContainer;
  let dataSource: DataSource;
  let repository: TypeOrmNoteRepository;

  beforeAll(async () => {
    container = await startTestDatabase();
    dataSource = new DataSource(
      createDataSourceOptions(container.getConnectionUri()),
    );
    await dataSource.initialize();
    await dataSource.runMigrations();
    repository = new TypeOrmNoteRepository(
      dataSource.getRepository(NoteEntity),
    );
  });

  afterAll(async () => {
    await dataSource.destroy();
    await container.stop();
  });

  beforeEach(async () => {
    await dataSource.query('TRUNCATE notes, users');
  });

  async function seedOwner(username: string, email: string): Promise<string> {
    const id = randomUUID();
    await dataSource.query(
      `INSERT INTO users ("id", "username", "email", "password_hash") VALUES ($1, $2, $3, 'hash')`,
      [id, username, email],
    );
    return id;
  }

  it('persists and reads notes scoped to their owner', async () => {
    const ownerId = await seedOwner('alice', 'alice@example.com');
    const otherOwnerId = await seedOwner('bob', 'bob@example.com');

    const note: Note = {
      id: randomUUID(),
      ownerId,
      text: 'Buy milk',
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    const otherNote: Note = {
      id: randomUUID(),
      ownerId: otherOwnerId,
      text: 'Other note',
      createdAt: '2026-01-02T00:00:00.000Z',
    };

    await repository.save(note);
    await repository.save(otherNote);

    await expect(repository.findAllByOwner(ownerId)).resolves.toEqual([note]);
    await expect(repository.findAllByOwner(otherOwnerId)).resolves.toEqual([
      otherNote,
    ]);
    await expect(repository.findAllByOwner(randomUUID())).resolves.toEqual([]);
  });

  it('does not return ownerless legacy notes', async () => {
    const ownerId = await seedOwner('alice', 'alice@example.com');

    await dataSource.query(
      `INSERT INTO notes ("id", "text", "created_at", "owner_id") VALUES ($1, 'orphan', now(), NULL)`,
      [randomUUID()],
    );

    await expect(repository.findAllByOwner(ownerId)).resolves.toEqual([]);
  });
});
