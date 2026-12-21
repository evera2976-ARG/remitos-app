import { Module } from '@nestjs/common';
import { FeriadosModule } from '../feriados/feriados.module';
import { RemitosModule } from '../remitos/remitos.module';
import { ConsultasController } from './consultas.controller';
import { ConsultasService } from './consultas.service';

@Module({
  imports: [RemitosModule, FeriadosModule],
  controllers: [ConsultasController],
  providers: [ConsultasService],
  exports: [ConsultasService],
})
export class ConsultasModule {}
