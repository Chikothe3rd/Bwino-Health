import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class MedicationDto {
  @IsString() @IsNotEmpty() @MaxLength(160)
  name: string;

  @IsOptional() @IsString() @MaxLength(160)
  dosage?: string;

  @IsOptional() @IsString() @MaxLength(160)
  frequency?: string;

  @IsOptional() @IsString() @MaxLength(160)
  duration?: string;
}

export class CreatePrescriptionDto {
  @IsOptional() @IsString()
  consultationId?: string;

  @IsOptional() @IsString()
  patientUserId?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => MedicationDto)
  medications: MedicationDto[];

  @IsOptional() @IsString() @MaxLength(5000)
  instructions?: string;

  @IsOptional() @IsString()
  pharmacyId?: string;
}
