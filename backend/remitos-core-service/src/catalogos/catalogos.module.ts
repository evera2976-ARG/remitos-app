import { Module } from '@nestjs/common';
import { CatalogosController } from './catalogos.controller';
import { CatalogosRepository } from './catalogos.repository';
import { CatalogosService } from './catalogos.service';

@Module({
  controllers: [CatalogosController],
  providers: [CatalogosRepository, CatalogosService],
  exports: [CatalogosService],
})
export class CatalogosModule {}
