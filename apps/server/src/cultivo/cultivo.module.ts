import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CultivoController } from './cultivo.controller';
import { CultivoService } from './cultivo.service';

@Module({
  imports: [],
  controllers: [CultivoController],
  providers: [PrismaService, CultivoService],
  exports: [CultivoService],
})
export class CultivoModule {}
