import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class AdminQuoteListQuery {
  @ApiPropertyOptional({
    description:
      "Case-insensitive search matched against the quote owner's full name or email",
    example: 'alice',
    maxLength: 254,
  })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(254)
  search?: string;
}
