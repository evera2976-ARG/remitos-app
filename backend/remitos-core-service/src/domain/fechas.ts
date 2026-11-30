/**
 * Utilidades de fechas "de calendario" (sin hora).
 *
 * Todo el dominio trabaja con strings ISO `yyyy-MM-dd` para evitar los
 * problemas clásicos de zona horaria. Las columnas `@db.Date` de Postgres
 * llegan como `Date` a medianoche UTC, por eso las conversiones usan UTC.
 */
export type IsoDate = string;

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function esFechaIsoValida(valor: string): boolean {
  if (!ISO_RE.test(valor)) return false;
  const [y, m, d] = valor.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/** 'yyyy-MM-dd' -> Date a medianoche UTC (lo que espera una columna DATE). */
export function isoADate(valor: IsoDate): Date {
  return new Date(`${valor}T00:00:00.000Z`);
}

export function dateAIso(fecha: Date): IsoDate {
  return fecha.toISOString().slice(0, 10);
}

/** 'yyyy-MM-dd' -> 'dd/MM/yyyy' (para mensajes y auditoría). */
export function formatoLegible(valor: IsoDate): string {
  const [y, m, d] = valor.split('-');
  return `${d}/${m}/${y}`;
}

/** Fecha de hoy en la zona horaria indicada, como 'yyyy-MM-dd'. */
export function hoyIso(
  zona = 'America/Argentina/Buenos_Aires',
  ahora: Date = new Date(),
): IsoDate {
  // El locale en-CA formatea como yyyy-MM-dd.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);
}
