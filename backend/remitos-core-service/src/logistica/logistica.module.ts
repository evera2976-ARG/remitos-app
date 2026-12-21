import { Module } from '@nestjs/common';
import { RemitosModule } from '../remitos/remitos.module';
import { AndreaniAdapter } from './andreani.adapter';
import { LogisticaController } from './logistica.controller';
import {
  LOGISTICA_STRATEGIES,
  LogisticaStrategy,
  OperadorLogistico,
} from './logistica.port';
import { LogisticaService } from './logistica.service';
import { OcaAdapter } from './oca.adapter';

/**
 * Módulo de logística (OCA / Andreani).
 * Registra cada adaptador en un `Map` por código de operador para que `LogisticaService`
 * alterne dinámicamente la estrategia seleccionada.
 */
@Module({
  imports: [RemitosModule],
  controllers: [LogisticaController],
  providers: [
    OcaAdapter,
    AndreaniAdapter,
    {
      provide: LOGISTICA_STRATEGIES,
      inject: [OcaAdapter, AndreaniAdapter],
      useFactory: (oca: OcaAdapter, andreani: AndreaniAdapter) =>
        new Map<OperadorLogistico, LogisticaStrategy>([
          [oca.operador, oca],
          [andreani.operador, andreani],
        ]),
    },
    LogisticaService,
  ],
  exports: [LogisticaService],
})
export class LogisticaModule {}
