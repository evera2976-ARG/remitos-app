import { Module } from '@nestjs/common';
import { AuditoriaRepository } from './auditoria.repository';
import { AuditoriaService } from './auditoria.service';

@Module({ providers: [AuditoriaRepository, AuditoriaService], exports: [AuditoriaService] })
export class AuditoriaModule {}
