import { ApiProperty } from '@nestjs/swagger';
import type { Note } from '../domain/note.js';

export class NoteResponse {
  @ApiProperty({ description: 'The unique identifier of the note', example: '3fa85f64-5717-4562-b3fc-2c963f66afa6' })
  id!: string;

  @ApiProperty({ description: 'The text of the note', example: 'Buy milk' })
  text!: string;

  @ApiProperty({
    description: 'The date and time when the note was created',
    example: '2026-01-01T00:00:00.000Z',
    format: 'date-time',
  })
  createdAt!: string;

  static from(note: Note): NoteResponse {
    const response = new NoteResponse();
    response.id = note.id;
    response.text = note.text;
    response.createdAt = note.createdAt;
    return response;
  }
}
