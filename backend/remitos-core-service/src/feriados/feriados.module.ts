import { Module } from '@nestjs/common';
import { FeriadosService } from './feriados.service';

/** Sin controller a propósito: los feriados solo los lee la lógica de negocio. */
@Module({ providers: [FeriadosService], exports: [FeriadosService] })
export class FeriadosModule {}
