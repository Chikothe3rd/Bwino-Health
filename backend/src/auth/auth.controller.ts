import {
  Body,
  Controller,
  Get,
  Post,
  Request,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyPinDto,
} from './dto/auth.dto';
import { JwtAuthGuard } from './jwt-auth.guard';

const perMinute = (limit: number) =>
  Throttle({ default: { limit, ttl: 60_000 } });

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @perMinute(10)
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @perMinute(10)
  @Post('login')
  async login(@Body() dto: LoginDto) {
    const user = await this.authService.validateUser(dto.email, dto.password);
    if (!user) throw new UnauthorizedException('Incorrect email or password.');
    return this.authService.login(user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  getProfile(@Request() req) {
    return req.user;
  }

  @perMinute(5)
  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @perMinute(5)
  @Post('verify-pin')
  verifyPin(@Body() dto: VerifyPinDto) {
    return this.authService.verifyResetPin(dto.email, dto.pin);
  }

  @perMinute(5)
  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPasswordWithPin(
      dto.email,
      dto.pin,
      dto.newPassword,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('delete-account')
  deleteAccount(@Request() req) {
    return this.authService.deleteAccount(req.user.id);
  }
}
