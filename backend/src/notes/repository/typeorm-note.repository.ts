import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Note } from '../domain/note.js';
import { NoteEntity } from './note.entity.js';
import type { NoteRepository } from './note.repository.js';

@Injectable()
export class TypeOrmNoteRepository implements NoteRepository {
  constructor(
    @InjectRepository(NoteEntity)
    private readonly notes: Repository<NoteEntity>,
  ) {}

  async findAllByOwner(ownerId: string): Promise<Note[]> {
    const rows = await this.notes.find({
      where: { ownerId },
      order: { createdAt: 'DESC' },
    });

    return rows.map((row) => {
      if (row.ownerId === null) {
        throw new Error('Ownerless note returned by an owner-scoped query');
      }
      return {
        id: row.id,
        ownerId: row.ownerId,
        text: row.text,
        createdAt: row.createdAt.toISOString(),
      };
    });
  }

  async save(note: Note): Promise<void> {
    await this.notes.insert({
      id: note.id,
      ownerId: note.ownerId,
      text: note.text,
      createdAt: new Date(note.createdAt),
    });
  }
}
