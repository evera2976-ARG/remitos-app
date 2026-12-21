import { Module } from '@nestjs/common';
import { RemitosConfig } from '../config/remitos-config';
import { LogisticaModule } from '../logistica/logistica.module';
import { PrismaModule } from '../prisma/prisma.module';
import { RemitosModule } from '../remitos/remitos.module';
import { AgenteRetiroController } from './agente-retiro.controller';
import { AgenteRetiroService } from './agente-retiro.service';
import {
  NOTIFICACION_PROVIDER,
  SimuladoNotificacionAdapter,
  WebhookNotificacionAdapter,
} from './notificacion.port';

@Module({
  imports: [PrismaModule, RemitosModule, LogisticaModule],
  controllers: [AgenteRetiroController],
  providers: [
    SimuladoNotificacionAdapter,
    WebhookNotificacionAdapter,
    {
      provide: NOTIFICACION_PROVIDER,
      inject: [RemitosConfig, SimuladoNotificacionAdapter, WebhookNotificacionAdapter],
      useFactory: (
        config: RemitosConfig,
        simulado: SimuladoNotificacionAdapter,
        webhook: WebhookNotificacionAdapter,
      ) => (config.notificacion.modo === 'simulado' ? simulado : webhook),
    },
    AgenteRetiroService,
  ],
  exports: [AgenteRetiroService],
})
export class AgenteRetiroModule {}
