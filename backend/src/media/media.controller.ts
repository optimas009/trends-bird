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
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { MediaQueryDto } from './dto/media-query.dto';
import { UpdateMediaDto } from './dto/update-media.dto';
import {
  MEDIA_MAX_FILE_SIZE,
  MEDIA_MAX_FILES_PER_REQUEST,
} from './media.constants';
import { MediaService } from './media.service';

interface CurrentSessionUser {
  id: string;
}

@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post('upload')
  @RequirePermissions('media:upload')
  @UseInterceptors(
    FilesInterceptor('files', MEDIA_MAX_FILES_PER_REQUEST, {
      storage: memoryStorage(),
      limits: {
        fileSize: MEDIA_MAX_FILE_SIZE,
        files: MEDIA_MAX_FILES_PER_REQUEST,
      },
    }),
  )
  uploadMany(
    @UploadedFiles() files: Express.Multer.File[],
    @CurrentUser() currentUser: CurrentSessionUser,
  ) {
    return this.mediaService.uploadMany(files, currentUser.id);
  }

  @Get()
  @RequirePermissions('media:read')
  findAll(@Query() query: MediaQueryDto) {
    return this.mediaService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions('media:read')
  findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.mediaService.findOne(id);
  }

  @Patch(':id')
  @RequirePermissions('media:write')
  update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateDto: UpdateMediaDto,
  ) {
    return this.mediaService.update(id, updateDto);
  }

  @Delete(':id')
  @RequirePermissions('media:delete')
  remove(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.mediaService.remove(id);
  }
}
