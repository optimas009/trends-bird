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
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { CreateRoleDto } from './dto/create-role.dto';
import { RoleQueryDto } from './dto/role-query.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { RoleService } from './role.service';

interface CurrentSessionUser {
  id: string;
  role: {
    id: string;
  };
}

@Controller('roles')
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @Post()
  @RequirePermissions('role:create')
  create(@Body() createDto: CreateRoleDto) {
    return this.roleService.create(createDto);
  }

  @Get()
  @RequirePermissions('role:read')
  findAll(@Query() query: RoleQueryDto) {
    return this.roleService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions('role:read')
  findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.roleService.findOne(id);
  }

  @Patch(':id')
  @RequirePermissions('role:update')
  update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateDto: UpdateRoleDto,
    @CurrentUser() currentUser: CurrentSessionUser,
  ) {
    return this.roleService.update(id, updateDto, currentUser.role.id);
  }

  @Post(':id/permissions/:permissionId')
  @RequirePermissions('role:update')
  addPermission(
    @Param('id', new ParseUUIDPipe({ version: '4' })) roleId: string,
    @Param('permissionId', new ParseUUIDPipe({ version: '4' }))
    permissionId: string,
    @CurrentUser() currentUser: CurrentSessionUser,
  ) {
    return this.roleService.addPermission(
      roleId,
      permissionId,
      currentUser.role.id,
    );
  }

  @Delete(':id/permissions/:permissionId')
  @RequirePermissions('role:update')
  removePermission(
    @Param('id', new ParseUUIDPipe({ version: '4' })) roleId: string,
    @Param('permissionId', new ParseUUIDPipe({ version: '4' }))
    permissionId: string,
    @CurrentUser() currentUser: CurrentSessionUser,
  ) {
    return this.roleService.removePermission(
      roleId,
      permissionId,
      currentUser.role.id,
    );
  }

  @Post(':id/grant-all')
  @RequirePermissions('role:update')
  grantAllPermissions(
    @Param('id', new ParseUUIDPipe({ version: '4' })) roleId: string,
    @CurrentUser() currentUser: CurrentSessionUser,
  ) {
    return this.roleService.grantAllPermissions(roleId, currentUser.role.id);
  }

  @Delete(':id')
  @RequirePermissions('role:delete')
  remove(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUser() currentUser: CurrentSessionUser,
  ) {
    return this.roleService.remove(id, currentUser.role.id);
  }
}
