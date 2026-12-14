import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator.js';
import { RoutingURL } from '../shared/routing-url.js';
import { HealthResponse } from './contracts/health.response.js';

@ApiTags('health')
@Public()
@Controller({
  path: RoutingURL.health.v1.root,
  version: RoutingURL.V1,
})
export class HealthController {
  @Get()
  @ApiOkResponse({ type: HealthResponse })
  check(): HealthResponse {
    return new HealthResponse();
  }
}
