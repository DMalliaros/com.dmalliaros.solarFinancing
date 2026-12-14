import { Body, Controller, Get, Module, Post } from '@nestjs/common';
import { IsString, Length } from 'class-validator';

class TestEchoRequest {
  @IsString()
  @Length(1, 500)
  text!: string;
}

/**
 * Test-only routes that exercise the production auth guards without depending
 * on a real domain module. Mounted only by createTestApp, never by AppModule.
 */
@Controller({
  path: 'test-support',
  version: '1',
})
export class TestSupportController {
  @Get()
  check(): { ok: true } {
    return { ok: true };
  }

  @Post()
  echo(@Body() request: TestEchoRequest): { text: string } {
    return { text: request.text };
  }
}

@Module({
  controllers: [TestSupportController],
})
export class TestSupportModule {}
