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
import { BrandService } from './brand.service';
import { BrandQueryDto } from './dto/brand-query.dto';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';

@Controller('brands')
export class BrandController {
  constructor(private readonly brandService: BrandService) {}

  @Post()
  @RequirePermissions('brand:create')
  create(@Body() createDto: CreateBrandDto) {
    return this.brandService.create(createDto);
  }

  @Get()
  @RequirePermissions('brand:read')
  findAll(@Query() query: BrandQueryDto) {
    return this.brandService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions('brand:read')
  findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.brandService.findOne(id);
  }

  @Patch(':id')
  @RequirePermissions('brand:update')
  update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateDto: UpdateBrandDto,
  ) {
    return this.brandService.update(id, updateDto);
  }

  @Delete(':id')
  @RequirePermissions('brand:delete')
  remove(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.brandService.remove(id);
  }
}
