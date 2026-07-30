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
import { AttributeService } from './attribute.service';
import { AttributeQueryDto } from './dto/attribute-query.dto';
import { CreateAttributeValueDto } from './dto/create-attribute-value.dto';
import { CreateAttributeDto } from './dto/create-attribute.dto';
import { UpdateAttributeValueDto } from './dto/update-attribute-value.dto';
import { UpdateAttributeDto } from './dto/update-attribute.dto';

@Controller('attributes')
export class AttributeController {
  constructor(private readonly attributeService: AttributeService) {}

  @Post()
  @RequirePermissions('attribute:create')
  create(@Body() createDto: CreateAttributeDto) {
    return this.attributeService.create(createDto);
  }

  @Get()
  @RequirePermissions('attribute:read')
  findAll(@Query() query: AttributeQueryDto) {
    return this.attributeService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions('attribute:read')
  findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.attributeService.findOne(id);
  }

  @Patch(':id')
  @RequirePermissions('attribute:update')
  update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateDto: UpdateAttributeDto,
  ) {
    return this.attributeService.update(id, updateDto);
  }

  @Delete(':id')
  @RequirePermissions('attribute:delete')
  remove(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.attributeService.remove(id);
  }

  @Post(':attributeId/values')
  @RequirePermissions('attribute:create')
  addValue(
    @Param('attributeId', new ParseUUIDPipe({ version: '4' }))
    attributeId: string,
    @Body() createDto: CreateAttributeValueDto,
  ) {
    return this.attributeService.addValue(attributeId, createDto);
  }

  @Patch(':attributeId/values/:valueId')
  @RequirePermissions('attribute:update')
  updateValue(
    @Param('attributeId', new ParseUUIDPipe({ version: '4' }))
    attributeId: string,
    @Param('valueId', new ParseUUIDPipe({ version: '4' })) valueId: string,
    @Body() updateDto: UpdateAttributeValueDto,
  ) {
    return this.attributeService.updateValue(attributeId, valueId, updateDto);
  }

  @Delete(':attributeId/values/:valueId')
  @RequirePermissions('attribute:delete')
  removeValue(
    @Param('attributeId', new ParseUUIDPipe({ version: '4' }))
    attributeId: string,
    @Param('valueId', new ParseUUIDPipe({ version: '4' })) valueId: string,
  ) {
    return this.attributeService.removeValue(attributeId, valueId);
  }
}
