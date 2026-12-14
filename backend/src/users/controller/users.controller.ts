import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AllowWhenPasswordChangeRequired } from '../../auth/decorators/allow-password-change-required.decorator.js';
import { CurrentUser } from '../../auth/decorators/current-user.decorator.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import type { AuthPrincipal } from '../../auth/domain/authenticated-user.js';
import { RoutingURL } from '../../shared/routing-url.js';
import { ChangePasswordRequest } from '../contracts/change-password.request.js';
import { CreateUserRequest } from '../contracts/create-user.request.js';
import { ResetPasswordResponse } from '../contracts/reset-password.response.js';
import { UserResponse } from '../contracts/user.response.js';
import { Role } from '../domain/role.js';
import { UsersService } from '../service/users.service.js';

@ApiTags('users')
@ApiBearerAuth()
@Controller({
  path: RoutingURL.users.v1.root,
  version: RoutingURL.V1,
})
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @AllowWhenPasswordChangeRequired()
  @ApiOperation({ summary: 'Get the current user profile' })
  @ApiOkResponse({ type: UserResponse })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async me(@CurrentUser() principal: AuthPrincipal): Promise<UserResponse> {
    const user = await this.users.getActive(principal.userId);
    return UserResponse.from(user);
  }

  @Put('me/password')
  @AllowWhenPasswordChangeRequired()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Change the current user password' })
  @ApiNoContentResponse({ description: 'Password changed' })
  @ApiBadRequestResponse({
    description: 'Invalid current password or new password policy violation',
  })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async changePassword(
    @CurrentUser() principal: AuthPrincipal,
    @Body() request: ChangePasswordRequest,
  ): Promise<void> {
    await this.users.changePassword(
      principal.userId,
      request.currentPassword,
      request.newPassword,
    );
  }

  @Post()
  @Roles(Role.Admin)
  @ApiOperation({ summary: 'Create a user' })
  @ApiCreatedResponse({ type: UserResponse })
  @ApiBadRequestResponse({ description: 'Invalid request body' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  @ApiConflictResponse({ description: 'Username or email already exists' })
  async create(@Body() request: CreateUserRequest): Promise<UserResponse> {
    const user = await this.users.create({
      username: request.username,
      email: request.email,
      password: request.password,
      role: request.role,
    });
    return UserResponse.from(user);
  }

  @Delete(':id')
  @Roles(Role.Admin)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a user (soft delete)' })
  @ApiNoContentResponse({ description: 'User removed' })
  @ApiBadRequestResponse({ description: 'Invalid user id' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @ApiConflictResponse({
    description: 'Cannot remove your own account or the last active admin',
  })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() principal: AuthPrincipal,
  ): Promise<void> {
    await this.users.remove(id, principal.userId);
  }

  @Post(':id/password-reset')
  @Roles(Role.Admin)
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Reset a user password and return a temporary password once',
  })
  @ApiOkResponse({ type: ResetPasswordResponse })
  @ApiBadRequestResponse({ description: 'Invalid user id' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  @ApiNotFoundResponse({ description: 'User not found' })
  async resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ResetPasswordResponse> {
    const result = await this.users.resetPassword(id);
    return ResetPasswordResponse.from(result.user, result.temporaryPassword);
  }
}
