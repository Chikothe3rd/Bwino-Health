import { IsEnum, IsNotEmpty } from 'class-validator';

export class UpdateUserStatusDto {
  @IsNotEmpty()
  @IsEnum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED'])
  status: string;
}
