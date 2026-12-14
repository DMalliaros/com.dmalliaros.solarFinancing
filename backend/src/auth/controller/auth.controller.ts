import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { RoutingURL } from '../../shared/routing-url.js';
import { LoginRequest } from '../contracts/login.request.js';
import { LoginResponse } from '../contracts/login.response.js';
import { Public } from '../decorators/public.decorator.js';
import { AuthService } from '../service/auth.service.js';

@ApiTags('auth')
@Controller({
  path: RoutingURL.auth.v1.root,
  version: RoutingURL.V1,
})
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Log in with username and password' })
  @ApiOkResponse({ type: LoginResponse })
  @ApiBadRequestResponse({ description: 'Invalid request body' })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  async login(@Body() request: LoginRequest): Promise<LoginResponse> {
    const result = await this.auth.login({
      username: request.username,
      password: request.password,
    });
    return LoginResponse.from(result);
  }
}
