import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';
import {
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN_LENGTH,
} from '../domain/password-policy.js';
import { MaxUtf8Bytes } from '../../shared/validation/max-utf8-bytes.validator.js';
import { IsPassword } from './is-password.validator.js';

export class ChangePasswordRequest {
  @ApiProperty({
    description: 'Current password',
    format: 'password',
    writeOnly: true,
    maxLength: PASSWORD_MAX_BYTES,
  })
  @IsString()
  @Length(1, PASSWORD_MAX_BYTES)
  @MaxUtf8Bytes(PASSWORD_MAX_BYTES)
  currentPassword!: string;

  @ApiProperty({
    description: `New password, ${PASSWORD_MIN_LENGTH}+ characters and at most ${PASSWORD_MAX_BYTES} UTF-8 bytes`,
    format: 'password',
    writeOnly: true,
    minLength: PASSWORD_MIN_LENGTH,
  })
  @IsPassword()
  newPassword!: string;
}
