import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminQuotesController } from './controller/admin-quotes.controller.js';
import { QuotesController } from './controller/quotes.controller.js';
import { QuoteEntity } from './repository/quote.entity.js';
import { QuoteRepository } from './repository/quote.repository.js';
import { TypeOrmQuoteRepository } from './repository/typeorm-quote.repository.js';
import { QuotesService } from './service/quotes.service.js';
import { QuotesServiceImpl } from './service/quotes.service.impl.js';

@Module({
  imports: [TypeOrmModule.forFeature([QuoteEntity])],
  controllers: [AdminQuotesController, QuotesController],
  providers: [
    TypeOrmQuoteRepository,
    { provide: QuoteRepository, useExisting: TypeOrmQuoteRepository },
    QuotesServiceImpl,
    { provide: QuotesService, useExisting: QuotesServiceImpl },
  ],
  exports: [QuotesService],
})
export class QuotesModule {}
