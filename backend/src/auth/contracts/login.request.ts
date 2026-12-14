import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';
import { MaxUtf8Bytes } from '../../shared/validation/max-utf8-bytes.validator.js';
import { PASSWORD_MAX_BYTES } from '../../users/domain/password-policy.js';

export class LoginRequest {
  @ApiProperty({
    description: 'Username',
    example: 'alice',
    maxLength: 50,
  })
  @IsString()
  @Length(1, 50)
  username!: string;

  @ApiProperty({
    description: 'Password',
    format: 'password',
    writeOnly: true,
    maxLength: PASSWORD_MAX_BYTES,
  })
  @IsString()
  @Length(1, PASSWORD_MAX_BYTES)
  @MaxUtf8Bytes(PASSWORD_MAX_BYTES)
  password!: string;
}
