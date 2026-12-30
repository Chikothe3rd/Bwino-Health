import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class AssignPatientDto {
  /** The patient's user id. */
  @IsString()
  @IsNotEmpty()
  patientId: string;

  /** Still sent by the dashboard; the signed-in doctor is always used. */
  @IsOptional()
  @IsString()
  doctorId?: string;
}

export class AssignmentDto {
  @IsString()
  @IsNotEmpty()
  assignmentId: string;
}

export class MonitoringNoteDto extends AssignmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(10_000)
  content: string;
}
