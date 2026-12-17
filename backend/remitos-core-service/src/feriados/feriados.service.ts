import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { dateAIso, hoyIso, IsoDate } from '../domain';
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
  private readonly zona: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.zona = config.get<string>('TIMEZONE') ?? 'America/Argentina/Buenos_Aires';
  }

  /** Lo que necesitan las reglas de tiempo: feriados y la fecha de hoy en la zona configurada. */
  async contextoTiempo(): Promise<{ feriados: ReadonlySet<IsoDate>; hoy: IsoDate }> {
    return { feriados: await this.comoConjunto(), hoy: hoyIso(this.zona) };
  }

  /** Conjunto de fechas ISO (solo días marcados como no hábiles) para las reglas de días hábiles. */
  async comoConjunto(): Promise<Set<IsoDate>> {
    const filas = await this.prisma.feriado.findMany({
      where: { esNoHabil: true },
      select: { fecha: true },
    });
    return new Set(filas.map((f) => dateAIso(f.fecha)));
  }
}
