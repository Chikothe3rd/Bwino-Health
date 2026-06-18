import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class AddMetricDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  patientId?: string;

  @IsString()
  type: string;

  @IsString()
  @MaxLength(32)
  value: string;
}

