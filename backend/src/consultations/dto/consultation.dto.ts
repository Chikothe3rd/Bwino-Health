import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class SaveNotesDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(10_000)
  content: string;
}

export class ReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @IsOptional() @IsString() @MaxLength(1000)
  comment?: string;
}
