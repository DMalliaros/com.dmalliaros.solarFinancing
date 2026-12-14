import { ApiProperty } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class AdminQuoteListQuery {
  @ApiProperty({
    description:
      "Required case-insensitive search matched against the quote owner's full name or email",
    example: 'alice',
    maxLength: 254,
  })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'search must not be empty' })
  @MaxLength(254)
  search!: string;
}
