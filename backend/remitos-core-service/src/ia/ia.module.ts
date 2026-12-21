import { Module } from '@nestjs/common';
import { RemitosConfig } from '../config/remitos-config';
import { ConsultasModule } from '../consultas/consultas.module';
import { GeminiIaAdapter } from './gemini-ia.adapter';
import { IaSimuladoAdapter } from './ia-simulado.adapter';
import { IaController } from './ia.controller';
import { IA_PROVIDER } from './ia.port';
import { IaService } from './ia.service';

/**
 * Módulo de IA con patrón Port / Adapter.
 * Selecciona `GeminiIaAdapter` o `IaSimuladoAdapter` según `IA_MODO`.
 */
@Module({
  imports: [ConsultasModule],
  controllers: [IaController],
  providers: [
    GeminiIaAdapter,
    IaSimuladoAdapter,
    {
      provide: IA_PROVIDER,
      inject: [RemitosConfig, GeminiIaAdapter, IaSimuladoAdapter],
      useFactory: (
        config: RemitosConfig,
        gemini: GeminiIaAdapter,
        simulado: IaSimuladoAdapter,
      ) => (config.ia.modo === 'gemini' ? gemini : simulado),
    },
    IaService,
  ],
  exports: [IaService],
})
export class IaModule {}
