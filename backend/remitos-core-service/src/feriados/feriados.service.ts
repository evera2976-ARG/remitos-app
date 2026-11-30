import { Injectable } from '@nestjs/common';
import { dateAIso, IsoDate } from '../domain';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Feriados para el cálculo de días hábiles.
 *
 * ── CÓMO CARGAR UN FERIADO NUEVO ──────────────────────────────────────────
 * Los feriados viven solo en la base (tabla `feriados`). No hace falta tocar
 * código ni reiniciar la API: se leen de la base en cada consulta.
 *
 * Opción A (rápida, DBeaver): abrir un editor SQL en la base remitos_core y ejecutar
 *
 *   INSERT INTO feriados (fecha, descripcion)
 *   VALUES ('2026-12-31', 'Feriado puente')
 *   ON CONFLICT (fecha) DO NOTHING;
 *
 * Opción B (queda en el repositorio): agregar la fecha al arreglo FERIADOS de
 * prisma/seed.ts y ejecutar `npm run prisma:seed` (es repetible, no duplica).
 *
 * Al cargar un feriado, la duración en días hábiles de los remitos se
 * recalcula sola, porque no se guarda: se calcula en cada consulta.
 * ──────────────────────────────────────────────────────────────────────────
 */
@Injectable()
export class FeriadosService {
  constructor(private readonly prisma: PrismaService) {}

  /** Conjunto de fechas ISO para pasar a las reglas de días hábiles. */
  async comoConjunto(): Promise<Set<IsoDate>> {
    const filas = await this.prisma.feriado.findMany({
      select: { fecha: true },
    });
    return new Set(filas.map((f) => dateAIso(f.fecha)));
  }
}
