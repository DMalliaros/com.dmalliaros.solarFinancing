import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator.js';
import type { AuthPrincipal } from '../../auth/domain/authenticated-user.js';
import { RoutingURL } from '../../shared/routing-url.js';
import { CreateNoteRequest } from '../contracts/create-note.request.js';
import { NoteResponse } from '../contracts/note.response.js';
import { NotesService } from '../service/notes.service.js';

@ApiTags('notes')
@ApiBearerAuth()
@Controller({
  path: RoutingURL.notes.v1.root,
  version: RoutingURL.V1,
})
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Get()
  @ApiOperation({ summary: 'List the current user notes' })
  @ApiOkResponse({ type: NoteResponse, isArray: true })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async list(@CurrentUser() principal: AuthPrincipal): Promise<NoteResponse[]> {
    const notes = await this.notes.list(principal.userId);
    return notes.map((note) => NoteResponse.from(note));
  }

  @Post()
  @ApiOperation({ summary: 'Create a note for the current user' })
  @ApiCreatedResponse({ type: NoteResponse })
  @ApiBadRequestResponse({ description: 'Invalid request body' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async create(
    @CurrentUser() principal: AuthPrincipal,
    @Body() request: CreateNoteRequest,
  ): Promise<NoteResponse> {
    const note = await this.notes.create(principal.userId, request.text);
    return NoteResponse.from(note);
  }
}
