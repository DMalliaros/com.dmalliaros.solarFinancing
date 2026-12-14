import type { Note } from '../domain/note.js';

export abstract class NoteRepository {
  abstract findAllByOwner(ownerId: string): Promise<Note[]>;

  abstract save(note: Note): Promise<void>;
}
