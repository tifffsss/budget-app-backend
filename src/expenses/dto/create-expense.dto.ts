import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateExpenseDto {
  @ApiProperty({ maxLength: 200, example: 'Courses Carrefour' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  label: string;

  @ApiProperty({ example: 42.5 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount: number;

  @ApiProperty({ example: 1, description: 'Id d’une catégorie existante' })
  @IsInt()
  @IsPositive()
  categoryId: number;

  @ApiProperty({ example: '2026-11-26' })
  @IsDateString()
  date: string;
}
