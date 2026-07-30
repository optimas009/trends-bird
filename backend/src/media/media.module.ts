import { Module } from '@nestjs/common';
import { cloudinaryProvider } from './cloudinary.provider';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [MediaController],
  providers: [cloudinaryProvider, MediaService],
  exports: [MediaService],
})
export class MediaModule {}
