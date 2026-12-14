import { ApiProperty } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { Role } from '../domain/role.js';
import {
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN_LENGTH,
} from '../domain/password-policy.js';
import { IsPassword } from './is-password.validator.js';

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateUserRequest {
  @ApiProperty({
    description: 'Unique active username (case-insensitive)',
    example: 'alice',
    minLength: 3,
    maxLength: 50,
  })
  @Transform(trimString)
  @IsString()
  @Length(3, 50)
  @Matches(/^[a-zA-Z0-9._-]+$/, {
    message:
      'username must contain only letters, numbers, dots, underscores, or hyphens',
  })
  username!: string;

  @ApiProperty({
    description: 'Unique active email address (case-insensitive)',
    example: 'alice@example.com',
    maxLength: 254,
  })
  @Transform(trimString)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({
    description: `Password, ${PASSWORD_MIN_LENGTH}+ characters and at most ${PASSWORD_MAX_BYTES} UTF-8 bytes`,
    format: 'password',
    writeOnly: true,
    minLength: PASSWORD_MIN_LENGTH,
  })
  @IsPassword()
  password!: string;

  @ApiProperty({
    description: 'Role assigned to the user',
    enum: Role,
    example: Role.User,
  })
  @IsEnum(Role)
  role!: Role;
}
