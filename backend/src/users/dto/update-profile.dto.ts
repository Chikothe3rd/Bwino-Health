import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class UpdatePatientProfileDto {
  @IsOptional() @IsString() @MaxLength(80)
  firstName?: string;

  @IsOptional() @IsString() @MaxLength(80)
  lastName?: string;

  @IsOptional() @IsString() @MaxLength(30)
  phoneNumber?: string;

  @IsOptional() @IsString() @MaxLength(160)
  location?: string;

  @IsOptional()
  @IsString()
  @Matches(/^(|https:\/\/\S+|data:image\/(png|jpeg|webp|gif);base64,[\w+/=]+)$/, {
    message: 'Please choose a PNG, JPG, WEBP or GIF picture.',
  })
  profilePicture?: string;
}

export class UpdateDoctorProfileDto extends UpdatePatientProfileDto {
  @IsOptional() @IsString() @MaxLength(120)
  specialization?: string;

  @IsOptional() @IsString() @MaxLength(200)
  credentials?: string;

  @IsOptional() @IsString() @MaxLength(200)
  university?: string;

  @IsOptional() @IsString() @MaxLength(80)
  experience?: string;

  @IsOptional() @IsString() @MaxLength(30)
  whatsappNumber?: string;

  @IsOptional() @IsString() @MaxLength(200)
  consultationHours?: string;
}
