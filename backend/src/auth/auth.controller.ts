import { Controller, Post, Body, UseGuards, Get, Request } from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard'; // I need to create this

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  async register(@Body() registerDto: any) {
    return this.authService.register(registerDto);
  }

  @Post('login')
  async login(@Body() loginDto: any) {
    const user = await this.authService.validateUser(loginDto.email, loginDto.password);
    if (!user) {
      return { message: 'Invalid credentials' };
    }
    return this.authService.login(user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  getProfile(@Request() req) {
    return req.user;
  }

  @Post('reset-password')
  async resetPassword(@Body() data: any) {
    return this.authService.resetPasswordWithPin(data.email, data.pin, data.newPassword);
  }

  @Post('verify-pin')
  async verifyPin(@Body() data: any) {
    return this.authService.verifyResetPin(data.email, data.pin);
  }

  @Post('forgot-password')
  async forgotPassword(@Body() body: { email: string }) {
    return this.authService.forgotPassword(body.email);
  }

  @UseGuards(JwtAuthGuard)
  @Post('delete-account')
  async deleteAccount(@Request() req) {
    return this.authService.deleteAccount(req.user.id || req.user.sub);
  }

  @Post('admin-reset-password')
  async adminResetPassword(@Body() body: { email: string; newPassword?: string }) {
    return this.authService.adminResetPasswordDirect(body.email, body.newPassword);
  }
}
