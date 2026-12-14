import { Body, Controller, Header, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RoutingURL } from '../../shared/routing-url.js';
import { CreateUserRequest } from '../../users/contracts/create-user.request.js';
import { Role } from '../../users/domain/role.js';
import { UsersService } from '../../users/service/users.service.js';
import { LoginResponse } from '../contracts/login.response.js';
import { Public } from '../decorators/public.decorator.js';
import { AuthService } from '../service/auth.service.js';

@ApiTags('users')
@Controller({
  path: RoutingURL.users.v1.root,
  version: RoutingURL.V1,
})
export class RegisterController {
  constructor(
    private readonly users: UsersService,
    private readonly auth: AuthService,
  ) {}

  @Post()
  @Public()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Register a new user account' })
  @ApiCreatedResponse({ type: LoginResponse })
  @ApiBadRequestResponse({ description: 'Invalid request body' })
  @ApiConflictResponse({ description: 'Email already exists' })
  async register(@Body() request: CreateUserRequest): Promise<LoginResponse> {
    await this.users.create({
      fullName: request.fullName,
      email: request.email,
      password: request.password,
      role: Role.User,
    });
    const result = await this.auth.login({
      email: request.email,
      password: request.password,
    });
    return LoginResponse.from(result);
  }
}
