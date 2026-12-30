import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CreateHealthRecordDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  category: string;

  @IsString()
  @IsOptional()
  content?: string;
}
