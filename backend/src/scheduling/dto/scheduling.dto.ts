import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateSlotDto {
  @IsDateString()
  startTime: string;

  @IsDateString()
  endTime: string;
}

export class BookSlotDto {
  @IsOptional() @IsString()
  doctorId?: string;

  @IsOptional() @IsString() @MaxLength(2000)
  patientNotes?: string;
}

export class ScheduleCallDto {
  @IsString()
  @IsNotEmpty()
  doctorId: string;

  @IsDateString()
  scheduledFor: string;

  @IsOptional() @IsString() @MaxLength(2000)
  patientNotes?: string;
}

export class CancelDto {
  @IsOptional() @IsString() @MaxLength(500)
  reason?: string;
}

export class RescheduleDto {
  @IsDateString()
  scheduledFor: string;

  @IsOptional() @IsString()
  slotId?: string;
}
