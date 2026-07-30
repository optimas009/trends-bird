import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { CreatePermissionGroupDto } from './dto/create-permission-group.dto';
import { PermissionGroupQueryDto } from './dto/permission-group-query.dto';
import { UpdatePermissionGroupDto } from './dto/update-permission-group.dto';
import { PermissionService } from './permission.service';

@Controller('permission-groups')
export class PermissionController {
  constructor(private readonly permissionService: PermissionService) {}

  @Post()
  @RequirePermissions('permission:create')
  create(@Body() createDto: CreatePermissionGroupDto) {
    return this.permissionService.create(createDto);
  }

  @Get()
  @RequirePermissions('permission:read')
  findAll(@Query() query: PermissionGroupQueryDto) {
    return this.permissionService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions('permission:read')
  findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.permissionService.findOne(id);
  }

  @Patch(':id')
  @RequirePermissions('permission:update')
  update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateDto: UpdatePermissionGroupDto,
  ) {
    return this.permissionService.update(id, updateDto);
  }

  @Delete(':id')
  @RequirePermissions('permission:delete')
  remove(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.permissionService.remove(id);
  }
}
