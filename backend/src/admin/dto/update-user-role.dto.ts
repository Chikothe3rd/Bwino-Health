import { IsEnum, IsNotEmpty } from 'class-validator';

export class UpdateUserRoleDto {
  @IsNotEmpty()
  @IsEnum(['PATIENT', 'DOCTOR', 'ADMIN', 'PHARMACY'])
  role: string;
}
