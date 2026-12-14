import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotesController } from './controller/notes.controller.js';
import { NoteEntity } from './repository/note.entity.js';
import { NoteRepository } from './repository/note.repository.js';
import { TypeOrmNoteRepository } from './repository/typeorm-note.repository.js';
import { NotesService } from './service/notes.service.js';
import { NotesServiceImpl } from './service/notes.service.impl.js';

@Module({
  imports: [TypeOrmModule.forFeature([NoteEntity])],
  controllers: [NotesController],
  providers: [
    TypeOrmNoteRepository,
    { provide: NoteRepository, useExisting: TypeOrmNoteRepository },
    NotesServiceImpl,
    { provide: NotesService, useExisting: NotesServiceImpl },
  ],
  exports: [NotesService],
})
export class NotesModule {}
