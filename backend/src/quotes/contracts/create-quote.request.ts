import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Length,
  Min,
} from 'class-validator';

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateQuoteRequest {
  @ApiProperty({
    description: 'Installation address for the quote',
    example: '12 Solar Street, Athens',
    minLength: 1,
    maxLength: 500,
  })
  @Transform(trimString)
  @IsString()
  @Length(1, 500)
  address!: string;

  @ApiProperty({
    description: 'Average monthly electricity consumption in kWh',
    example: 500,
    minimum: 0,
  })
  @IsNumber({
    allowNaN: false,
    allowInfinity: false,
    maxDecimalPlaces: 3,
  })
  @Min(0)
  monthlyConsumptionKwh!: number;

  @ApiProperty({
    description: 'Solar system size in kW',
    example: 5,
    exclusiveMinimum: true,
    minimum: 0,
  })
  @IsNumber({
    allowNaN: false,
    allowInfinity: false,
    maxDecimalPlaces: 3,
  })
  @IsPositive()
  systemSizeKw!: number;

  @ApiPropertyOptional({
    description: 'Optional upfront down payment in EUR (defaults to 0)',
    example: 1000,
    minimum: 0,
  })
  @IsOptional()
  @IsNumber({
    allowNaN: false,
    allowInfinity: false,
    maxDecimalPlaces: 2,
  })
  @Min(0)
  downPayment?: number;
}
