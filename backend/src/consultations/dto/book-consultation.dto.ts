import { IsString, IsNotEmpty, IsDateString } from 'class-validator';

export class BookConsultationDto {
  @IsString()
  @IsNotEmpty()
  doctorId: string;

  @IsDateString()
  @IsNotEmpty()
  scheduledFor: string;
}
