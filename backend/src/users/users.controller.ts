import { Controller, Get, Query, UseGuards, Patch, Body, Request, Param } from '@nestjs/common';
import { UsersService } from './users.service';
import { UpdateDoctorProfileDto, UpdatePatientProfileDto } from './dto/update-profile.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /**
   * GET /users/doctors?specialization=Pediatrics
   * Returns all registered doctors (optionally filtered by specialty).
   * Protected — patients must be logged in to browse doctors.
   */
  @UseGuards(JwtAuthGuard)
  @Get('doctors')
  async getDoctors(@Request() req, @Query('specialization') specialization?: string) {
    const userId = req.user?.userId || req.user?.id || req.user?.sub;
    return this.usersService.getDoctors(specialization, userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('doctor/:id')
  async getDoctor(@Param('id') id: string) {
    return this.usersService.findDoctor(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  async getProfile(@Request() req) {
    const userId = req.user?.userId || req.user?.id || req.user?.sub;
    return this.usersService.findOne(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('profile/doctor')
  async updateDoctorProfile(@Request() req, @Body() data: UpdateDoctorProfileDto) {
    const userId = req.user?.userId || req.user?.id || req.user?.sub;
    return this.usersService.updateDoctorProfile(userId, data);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('profile/patient')
  async updatePatientProfile(@Request() req, @Body() data: UpdatePatientProfileDto) {
    const userId = req.user?.userId || req.user?.id || req.user?.sub;
    return this.usersService.updatePatientProfile(userId, data);
  }
}
