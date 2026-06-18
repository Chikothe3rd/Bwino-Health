import { IsArray, ValidateNested, IsString, IsNotEmpty } from 'class-validator';
import { Type } from 'class-transformer';

class SettingPair {
  @IsString()
  @IsNotEmpty()
  key: string;

  @IsString()
  @IsNotEmpty()
  value: string;
}

export class UpdateSystemSettingsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SettingPair)
  settings: SettingPair[];
}
