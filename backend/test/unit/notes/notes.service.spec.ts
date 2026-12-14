import { describe, expect, it } from 'vitest';
import type { Note } from '../../../src/notes/domain/note.js';
import { NoteRepository } from '../../../src/notes/repository/note.repository.js';
import { NotesServiceImpl } from '../../../src/notes/service/notes.service.impl.js';

const OWNER_ID = 'owner-1';
const OTHER_OWNER_ID = 'owner-2';

class InMemoryNoteRepository extends NoteRepository {
  private readonly notes: Note[] = [];

  async findAllByOwner(ownerId: string): Promise<Note[]> {
    return this.notes.filter((note) => note.ownerId === ownerId);
  }

  async save(note: Note): Promise<void> {
    this.notes.push(note);
  }
}

describe('NotesServiceImpl', () => {
  it('returns an empty list when the owner has no notes', async () => {
    const service = new NotesServiceImpl(new InMemoryNoteRepository());

    await expect(service.list(OWNER_ID)).resolves.toEqual([]);
  });

  it('creates a note owned by the given user and stores it', async () => {
    const service = new NotesServiceImpl(new InMemoryNoteRepository());

    const note = await service.create(OWNER_ID, 'Buy milk');

    expect(note.ownerId).toBe(OWNER_ID);
    expect(note.text).toBe('Buy milk');
    expect(note.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(Number.isNaN(Date.parse(note.createdAt))).toBe(false);
    await expect(service.list(OWNER_ID)).resolves.toEqual([note]);
  });

  it('lists only the requesting owner notes', async () => {
    const repository = new InMemoryNoteRepository();
    const own: Note = {
      id: '1',
      ownerId: OWNER_ID,
      text: 'mine',
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    const other: Note = {
      id: '2',
      ownerId: OTHER_OWNER_ID,
      text: 'theirs',
      createdAt: '2026-01-02T00:00:00.000Z',
    };
    await repository.save(own);
    await repository.save(other);

    const service = new NotesServiceImpl(repository);

    await expect(service.list(OWNER_ID)).resolves.toEqual([own]);
    await expect(service.list(OTHER_OWNER_ID)).resolves.toEqual([other]);
  });

  it('lists the owner notes newest first', async () => {
    const repository = new InMemoryNoteRepository();
    const older: Note = {
      id: '1',
      ownerId: OWNER_ID,
      text: 'older',
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    const newer: Note = {
      id: '2',
      ownerId: OWNER_ID,
      text: 'newer',
      createdAt: '2026-01-02T00:00:00.000Z',
    };
    const other: Note = {
      id: '3',
      ownerId: OTHER_OWNER_ID,
      text: 'other',
      createdAt: '2026-01-03T00:00:00.000Z',
    };
    await repository.save(older);
    await repository.save(newer);
    await repository.save(other);

    const service = new NotesServiceImpl(repository);

    await expect(service.list(OWNER_ID)).resolves.toEqual([newer, older]);
  });
});
