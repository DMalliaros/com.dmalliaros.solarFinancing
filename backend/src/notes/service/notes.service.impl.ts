import { Injectable } from '@nestjs/common';
import { createNote, type Note } from '../domain/note.js';
import { NoteRepository } from '../repository/note.repository.js';
import type { NotesService } from './notes.service.js';

@Injectable()
export class NotesServiceImpl implements NotesService {
  constructor(private readonly notes: NoteRepository) {}

  async list(ownerId: string): Promise<Note[]> {
    const notes = await this.notes.findAllByOwner(ownerId);
    return [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async create(ownerId: string, text: string): Promise<Note> {
    const note = createNote(ownerId, text);
    await this.notes.save(note);
    return note;
  }
}
