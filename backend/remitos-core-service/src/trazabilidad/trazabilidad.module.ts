import { Module } from '@nestjs/common';
import { RemitosConfig } from '../config/remitos-config';
import { RemitosModule } from '../remitos/remitos.module';
import { AnmatSimuladoAdapter } from './anmat-simulado.adapter';
import { AnmatSoapAdapter } from './anmat-soap.adapter';
import { TrazabilidadController } from './trazabilidad.controller';
import { TRAZABILIDAD_PROVIDER } from './trazabilidad.port';
import { TrazabilidadService } from './trazabilidad.service';

/**
 * Módulo de trazabilidad ANMAT.
 * Selecciona en tiempo de arranque el adaptador (`AnmatSoapAdapter` o `AnmatSimuladoAdapter`)
 * mediante `useFactory` según `RemitosConfig.anmat.modo`.
 */
@Module({
  imports: [RemitosModule],
  controllers: [TrazabilidadController],
  providers: [
    AnmatSoapAdapter,
    AnmatSimuladoAdapter,
    {
      provide: TRAZABILIDAD_PROVIDER,
      inject: [RemitosConfig, AnmatSoapAdapter, AnmatSimuladoAdapter],
      useFactory: (
        config: RemitosConfig,
        soap: AnmatSoapAdapter,
        simulado: AnmatSimuladoAdapter,
      ) => (config.anmat.modo === 'soap' ? soap : simulado),
    },
    TrazabilidadService,
  ],
  exports: [TrazabilidadService],
})
export class TrazabilidadModule {}
