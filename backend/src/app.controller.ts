import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { RequirePermissions } from './auth/decorators/permissions.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @RequirePermissions('dashboard:watch')
  getHello(): string {
    return this.appService.getHello();
  }
}
