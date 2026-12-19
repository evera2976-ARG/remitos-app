import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Capa de acceso a datos de feriados.
 * Mantiene a Prisma aislado del servicio de dominio/negocio.
 */
@Injectable()
export class FeriadosRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Devuelve únicamente las fechas marcadas como días no hábiles efectivos. */
  listarNoHabiles(): Promise<Array<{ fecha: Date }>> {
    return this.prisma.feriado.findMany({
      where: { esNoHabil: true },
      select: { fecha: true },
    });
  }
}
