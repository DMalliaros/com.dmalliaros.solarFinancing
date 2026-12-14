import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator.js';
import type { AuthPrincipal } from '../../auth/domain/authenticated-user.js';
import { RoutingURL } from '../../shared/routing-url.js';
import { CreateQuoteRequest } from '../contracts/create-quote.request.js';
import { QuoteListResponse } from '../contracts/quote-list.response.js';
import { QuoteResponse } from '../contracts/quote.response.js';
import { QUOTE_LIST_LIMIT } from '../domain/quote.js';
import { QuotesService } from '../service/quotes.service.js';

@ApiTags('quotes')
@ApiBearerAuth()
@Controller({
  path: RoutingURL.quotes.v1.root,
  version: RoutingURL.V1,
})
export class QuotesController {
  constructor(private readonly quotes: QuotesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a quote for the current user' })
  @ApiCreatedResponse({ type: QuoteResponse })
  @ApiBadRequestResponse({ description: 'Invalid request body' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async create(
    @CurrentUser() principal: AuthPrincipal,
    @Body() request: CreateQuoteRequest,
  ): Promise<QuoteResponse> {
    const quote = await this.quotes.create(principal.userId, {
      address: request.address,
      monthlyConsumptionKwh: request.monthlyConsumptionKwh,
      systemSizeKw: request.systemSizeKw,
      downPayment: request.downPayment,
    });
    return QuoteResponse.from(quote);
  }

  @Get()
  @ApiOperation({
    summary: `List the latest ${QUOTE_LIST_LIMIT} current user quotes`,
  })
  @ApiOkResponse({ type: QuoteListResponse })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async list(
    @CurrentUser() principal: AuthPrincipal,
  ): Promise<QuoteListResponse> {
    const quotes = await this.quotes.list(principal.userId);
    return QuoteListResponse.from(quotes);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one of the current user quotes' })
  @ApiOkResponse({ type: QuoteResponse })
  @ApiBadRequestResponse({ description: 'Invalid quote id' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiNotFoundResponse({ description: 'Quote not found' })
  async get(
    @CurrentUser() principal: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<QuoteResponse> {
    const quote = await this.quotes.getForOwner(principal.userId, id);
    return QuoteResponse.from(quote);
  }
}
