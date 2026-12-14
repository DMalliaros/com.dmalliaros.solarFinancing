import { ApiProperty } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';
import { MaxUtf8Bytes } from '../../shared/validation/max-utf8-bytes.validator.js';
import { PASSWORD_MAX_BYTES } from '../../users/domain/password-policy.js';

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class LoginRequest {
  @ApiProperty({
    description: 'Email address',
    example: 'alice@example.com',
    maxLength: 254,
  })
  @Transform(trimString)
  @IsEmail()
  @MaxLength(254)
  email!: string;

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
