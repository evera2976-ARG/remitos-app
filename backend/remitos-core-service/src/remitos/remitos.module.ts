import { Module } from '@nestjs/common';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { CatalogosModule } from '../catalogos/catalogos.module';
import { FeriadosModule } from '../feriados/feriados.module';
import { RemitosController } from './remitos.controller';
import { RemitosRepository } from './remitos.repository';
import { RemitosService } from './remitos.service';

@Module({
  imports: [AuditoriaModule, FeriadosModule, CatalogosModule],
  controllers: [RemitosController],
  providers: [RemitosService, RemitosRepository],
  exports: [RemitosRepository],
})
export class RemitosModule {}
