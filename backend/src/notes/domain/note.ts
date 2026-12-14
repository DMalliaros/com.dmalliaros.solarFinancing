import { randomUUID } from 'node:crypto';

export interface Note {
  id: string;
  ownerId: string;
  text: string;
  createdAt: string;
}

export function createNote(ownerId: string, text: string): Note {
  return {
    id: randomUUID(),
    ownerId,
    text,
    createdAt: new Date().toISOString(),
  };
}
