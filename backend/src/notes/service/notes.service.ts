import type { Note } from '../domain/note.js';

export abstract class NotesService {
  abstract list(ownerId: string): Promise<Note[]>;

  abstract create(ownerId: string, text: string): Promise<Note>;
}
