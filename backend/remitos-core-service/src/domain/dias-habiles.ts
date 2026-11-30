import { IsoDate } from './fechas';

const DIA_MS = 86_400_000;

function aMs(iso: IsoDate): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Días hábiles (lunes a viernes, menos feriados) transcurridos entre dos fechas.
 *
 * - NO cuenta el día de inicio; SÍ cuenta el día final.
 *   Remito el viernes y presentación el lunes => 1.
 *   Mismo día => 0.
 * - Devuelve `null` si `hasta` es anterior a `desde` (dato inconsistente).
 */
export function diasHabilesEntre(
  desde: IsoDate,
  hasta: IsoDate,
  feriados: ReadonlySet<IsoDate> = new Set(),
): number | null {
  const inicio = aMs(desde);
  const fin = aMs(hasta);
  if (fin < inicio) return null;

  let habiles = 0;
  for (let t = inicio + DIA_MS; t <= fin; t += DIA_MS) {
    const dia = new Date(t);
    const diaSemana = dia.getUTCDay(); // 0 = domingo, 6 = sábado
    if (diaSemana === 0 || diaSemana === 6) continue;
    if (feriados.has(dia.toISOString().slice(0, 10))) continue;
    habiles++;
  }
  return habiles;
}

/** Días corridos entre dos fechas (nunca negativo). */
export function diasCorridosEntre(desde: IsoDate, hasta: IsoDate): number {
  return Math.max(0, Math.round((aMs(hasta) - aMs(desde)) / DIA_MS));
}
