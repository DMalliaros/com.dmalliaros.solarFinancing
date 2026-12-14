import { ApiProperty } from '@nestjs/swagger';
import { UserResponse } from '../../users/contracts/user.response.js';
import type { AuthenticatedUser } from '../domain/authenticated-user.js';

export interface LoginResultLike {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthenticatedUser;
}

export class LoginResponse {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken!: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType!: 'Bearer';

  @ApiProperty({
    example: 900,
    description: 'Access token lifetime in seconds',
  })
  expiresIn!: number;

  @ApiProperty({ type: UserResponse })
  user!: UserResponse;

  static from(result: LoginResultLike): LoginResponse {
    const response = new LoginResponse();
    response.accessToken = result.accessToken;
    response.tokenType = result.tokenType;
    response.expiresIn = result.expiresIn;
    response.user = UserResponse.from(result.user);
    return response;
  }
}
