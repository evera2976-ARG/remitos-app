import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { CatalogosModule } from './catalogos/catalogos.module';
import { AuditoriaModule } from './auditoria/auditoria.module';
import { RemitosConfigModule } from './config/remitos-config';
import { ConsultasModule } from './consultas/consultas.module';
import { FeriadosModule } from './feriados/feriados.module';
import { HealthController } from './health.controller';
import { PrismaModule } from './prisma/prisma.module';
import { RemitosModule } from './remitos/remitos.module';
import { TrazabilidadModule } from './trazabilidad/trazabilidad.module';
import { LogisticaModule } from './logistica/logistica.module';
import { IaModule } from './ia/ia.module';
import { AgenteRetiroModule } from './agente-retiro/agente-retiro.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    RemitosConfigModule,
    PrismaModule,
    AuthModule,
    AuditoriaModule,
    FeriadosModule,
    CatalogosModule,
    RemitosModule,
    ConsultasModule,
    TrazabilidadModule,
    LogisticaModule,
    IaModule,
    AgenteRetiroModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
