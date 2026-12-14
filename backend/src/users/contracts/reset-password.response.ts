import { ApiProperty } from '@nestjs/swagger';
import type { User } from '../domain/user.js';

export class ResetPasswordResponse {
  @ApiProperty({ example: '3f0f4c2a-7b1d-4f3e-9a8b-1c2d3e4f5a6b' })
  userId!: string;

  @ApiProperty({ example: 'Alice Smith' })
  fullName!: string;

  @ApiProperty({ example: 'alice@example.com' })
  email!: string;

  @ApiProperty({
    description:
      'One-time temporary password. Returned once and never retrievable again.',
    example: 'vT2n8KpQ3xLrA1sB7cYdEwFz',
  })
  temporaryPassword!: string;

  @ApiProperty({ example: true })
  mustChangePassword!: true;

  static from(user: User, temporaryPassword: string): ResetPasswordResponse {
    const response = new ResetPasswordResponse();
    response.userId = user.id;
    response.fullName = user.fullName;
    response.email = user.email;
    response.temporaryPassword = temporaryPassword;
    response.mustChangePassword = true;
    return response;
  }
}
