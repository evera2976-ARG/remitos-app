import { diasCorridosEntre, diasHabilesEntre } from './dias-habiles';
import { EstadoRemito } from './estados';
import { IsoDate } from './fechas';

/** Quita espacios y pasa a mayúsculas: ' r1209 0000 0365 ' -> 'R120900000365'. */
export function normalizarNumeroRemito(valor: string): string {
  return String(valor ?? '')
    .trim()
    .replace(/\s+/g, '')
    .toUpperCase();
}

export function crearRegexRemito(patron: string): RegExp {
  return new RegExp(patron);
}

export function esPresentado(estado: EstadoRemito | null): boolean {
  return estado === 'PRESENTADO';
}

export interface DatosTiempos {
  estado: EstadoRemito | null;
  fechaRemito: IsoDate | null;
  fechaPresentacion: IsoDate | null;
}

/**
 * Demora en días corridos desde la fecha del remito hasta hoy.
 * Solo corre mientras el remito NO está presentado.
 */
export function calcularDemoraDias(
  datos: Pick<DatosTiempos, 'estado' | 'fechaRemito'>,
  hoy: IsoDate,
): number | null {
  if (esPresentado(datos.estado) || !datos.fechaRemito) return null;
  return diasCorridosEntre(datos.fechaRemito, hoy);
}

/**
 * Duración total del proceso en días hábiles (remito -> presentación).
 * Solo existe para remitos presentados con ambas fechas consistentes.
 */
export function calcularDuracionHabiles(
  datos: DatosTiempos,
  feriados: ReadonlySet<IsoDate>,
): number | null {
  if (!esPresentado(datos.estado)) return null;
  if (!datos.fechaRemito || !datos.fechaPresentacion) return null;
  return diasHabilesEntre(datos.fechaRemito, datos.fechaPresentacion, feriados);
}

/**
 * Reglas de coherencia entre fechas y estado. Devuelve la lista de errores
 * (vacía si todo está bien). Evita el problema de "presentado sin fecha de
 * presentación", que impide medir la duración.
 */
export function validarCoherencia(datos: DatosTiempos): string[] {
  const errores: string[] = [];

  if (esPresentado(datos.estado) && !datos.fechaPresentacion) {
    errores.push(
      'Un remito en estado PRESENTADO requiere la fecha de presentación.',
    );
  }
  if (
    datos.fechaRemito &&
    datos.fechaPresentacion &&
    datos.fechaPresentacion < datos.fechaRemito
  ) {
    errores.push(
      'La fecha de presentación no puede ser anterior a la fecha del remito.',
    );
  }
  return errores;
}
