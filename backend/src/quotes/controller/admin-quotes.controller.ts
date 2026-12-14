import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { RoutingURL } from '../../shared/routing-url.js';
import { Role } from '../../users/domain/role.js';
import { AdminQuoteListQuery } from '../contracts/admin-quote-list.query.js';
import { AdminQuoteListResponse } from '../contracts/admin-quote.response.js';
import { QUOTE_LIST_LIMIT } from '../domain/quote.js';
import { QuotesService } from '../service/quotes.service.js';

@ApiTags('admin')
@ApiBearerAuth()
@Roles(Role.Admin)
@Controller({
  path: RoutingURL.quotes.v1.adminRoot,
  version: RoutingURL.V1,
})
export class AdminQuotesController {
  constructor(private readonly quotes: QuotesService) {}

  @Get()
  @ApiOperation({
    summary: `List the latest ${QUOTE_LIST_LIMIT} quotes across all users, optionally filtered by owner name or email`,
  })
  @ApiOkResponse({ type: AdminQuoteListResponse })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  async list(
    @Query() query: AdminQuoteListQuery,
  ): Promise<AdminQuoteListResponse> {
    const quotes = await this.quotes.listAll(query.search);
    return AdminQuoteListResponse.from(quotes);
  }
}
