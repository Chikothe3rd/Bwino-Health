import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Forms send every field, with '' for the ones that don't apply. */
const BlankToUndefined = () =>
  Transform(({ value }: { value: unknown }) =>
    value === '' ? undefined : value,
  );

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password: string;
}

export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters long.' })
  @MaxLength(128)
  password: string;

  // ADMIN is left out on purpose: admins are created by other admins.
  @IsOptional()
  @IsIn(['PATIENT', 'DOCTOR', 'PHARMACY'])
  role?: 'PATIENT' | 'DOCTOR' | 'PHARMACY';

  @BlankToUndefined() @IsOptional() @IsString() @MaxLength(80)
  firstName?: string;

  @BlankToUndefined() @IsOptional() @IsString() @MaxLength(80)
  lastName?: string;

  @BlankToUndefined() @IsOptional() @IsString() @MaxLength(30)
  phoneNumber?: string;

  @BlankToUndefined() @IsOptional() @IsIn(['MALE', 'FEMALE', 'OTHER'])
  gender?: 'MALE' | 'FEMALE' | 'OTHER';

  @BlankToUndefined() @IsOptional() @IsIn(['BABY', 'ADULT'])
  ageGroup?: 'BABY' | 'ADULT';

  @BlankToUndefined()
  @IsOptional()
  @Matches(/^\d{1,3}$/, { message: 'Age must be a number.' })
  age?: string;

  @BlankToUndefined() @IsOptional() @IsString() @MaxLength(120)
  specialization?: string;

  @BlankToUndefined() @IsOptional() @IsString() @MaxLength(200)
  credentials?: string;

  @BlankToUndefined() @IsOptional() @IsString() @MaxLength(200)
  university?: string;

  @BlankToUndefined() @IsOptional() @IsString() @MaxLength(80)
  experience?: string;

  @BlankToUndefined() @IsOptional() @IsString() @MaxLength(160)
  businessName?: string;

  @BlankToUndefined() @IsOptional() @IsString() @MaxLength(200)
  address?: string;

  @BlankToUndefined() @IsOptional() @IsString() @MaxLength(160)
  location?: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  email: string;
}

export class VerifyPinDto {
  @IsEmail()
  email: string;

  @Matches(/^\d{6}$/, { message: 'Enter the 6-digit code from the email.' })
  pin: string;
}

export class ResetPasswordDto extends VerifyPinDto {
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters long.' })
  @MaxLength(128)
  newPassword: string;
}
