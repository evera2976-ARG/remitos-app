import { Module } from '@nestjs/common';
import { FeriadosRepository } from './feriados.repository';
import { FeriadosService } from './feriados.service';

/** Sin controller a propósito: los feriados solo los lee la lógica de negocio. */
@Module({ providers: [FeriadosRepository, FeriadosService], exports: [FeriadosService] })
export class FeriadosModule {}
