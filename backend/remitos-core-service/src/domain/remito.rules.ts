import { diasHabilesEntre } from './dias-habiles';
import { EstadoRemito } from './estados';
import { formatoLegible, IsoDate } from './fechas';

export const REGEX_REMITO_INTERCOMPANY_DEFAULT = /^R12091\d{7}$/;
export const REGEX_REMITO_PROVEEDOR_DEFAULT = /^R1213\d{8}$/;

export type TipoRemito = 'intercompany' | 'proveedor';
export type BaseMedicion = 'R1213' | 'R1209' | '';

/**
 * Normaliza un número de remito: mayúsculas y sin espacios ni guiones.
 * ' r1209-10000001 ' -> 'R120910000001'.
 */
export function normalizarNumeroRemito(valor: string): string {
  return String(valor ?? '')
    .toUpperCase()
    .replace(/[\s\-\u2013\u2014]+/g, '');
}

/**
 * Expande últimos dígitos o prefijo corto a formato completo sin guiones:
 * - 'intercompany' (R1209): lleva '1' después del '9' y 7 dígitos ('25' -> 'R120910000025')
 * - 'proveedor'    (R1213): lleva 8 dígitos rellenados con '0' ('25' -> 'R121300000025')
 */
export function expandirRemito(texto: string, tipo: TipoRemito = 'intercompany'): string {
  const q = normalizarNumeroRemito(texto);
  if (!q) return '';

  if (tipo === 'intercompany') {
    if (/^\d{1,7}$/.test(q)) return `R12091${q.padStart(7, '0')}`;
    if (/^1\d{7}$/.test(q)) return `R1209${q}`;
    const m = q.match(/^R1209(\d{1,7})$/);
    if (m) return `R12091${m[1].padStart(7, '0')}`;
    return q;
  }

  if (/^\d{1,8}$/.test(q)) return `R1213${q.padStart(8, '0')}`;
  const m = q.match(/^R1213(\d{1,7})$/);
  if (m) return `R1213${m[1].padStart(8, '0')}`;
  return q;
}

export type BusquedaRemito =
  | { tipo: 'sufijo'; sufijo: string; prefijo: '' | 'R1209' | 'R1213' }
  | { tipo: 'exacta'; query: string };

/**
 * Interpreta una búsqueda de remito:
 * - Solo dígitos (1 a 8): busca por últimos dígitos priorizando R1213 y luego R1209 (ej. '023')
 * - Prefijo (con o sin dígitos cortos, ej. 'R1213', 'R1213-25', 'R1209-25'): filtra por ese prefijo
 * - Prefijo completo sin 'R' (ej. '121300000023' o '120910000023'): se completa con 'R'
 * - Cualquier otro caso: búsqueda exacta del remito normalizado
 */
export function parsearBusquedaRemito(texto: string): BusquedaRemito | null {
  let q = normalizarNumeroRemito(texto);
  if (!q) return null;

  if (/^(1209|1213)\d{8}$/.test(q)) {
    q = `R${q}`;
  }

  if (/^\d{1,8}$/.test(q)) {
    return { tipo: 'sufijo', sufijo: q, prefijo: '' };
  }
  const mPrefCorto = q.match(/^(R1209|R1213)(\d{0,7})$/);
  if (mPrefCorto) {
    return {
      tipo: 'sufijo',
      sufijo: mPrefCorto[2],
      prefijo: mPrefCorto[1] as 'R1209' | 'R1213',
    };
  }
  return { tipo: 'exacta', query: q };
}

/** Filtro de remito en Consultas: últimos dígitos, prefijo+cortos o coincidencia parcial. */
export function cumpleFiltroRemito(
  valorCelda: string | null | undefined,
  filtroTexto: string | null | undefined,
): boolean {
  const q = normalizarNumeroRemito(filtroTexto ?? '');
  if (!q) return true;
  const r = normalizarNumeroRemito(valorCelda ?? '');
  if (!r) return false;
  if (/^\d{1,8}$/.test(q)) return r.endsWith(q);
  const mPrefCorto = q.match(/^(R1209|R1213)(\d{1,7})$/);
  if (mPrefCorto) return r.startsWith(mPrefCorto[1]) && r.endsWith(mPrefCorto[2]);
  return r.includes(q);
}

/**
 * Valida y limpia un teléfono: acepta números, espacios, +, -, ( ) y puntos,
 * con entre 8 y 15 dígitos. Devuelve el texto normalizado o null si falla.
 */
export function normalizarTelefono(valor: string): string | null {
  const limpio = String(valor ?? '')
    .trim()
    .replace(/\s+/g, ' ');
  const digitos = limpio.replace(/\D/g, '');
  if (!/^[+()\d\s.\-]+$/.test(limpio) || digitos.length < 8 || digitos.length > 15) {
    return null;
  }
  return limpio;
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
  fechaRemitoProveedor?: IsoDate | null;
  fechaPresentacion: IsoDate | null;
}

export interface DatosValidacionCoherencia extends DatosTiempos {
  remitoProveedor?: string | null;
}

export interface OpcionesCoherencia {
  exigirRemitoProveedorParaPresentar?: boolean;
  /** En edición, solo controla R1213 si se está cargando fechaPresentacion ahora. */
  controlarProveedorAlPresentar?: boolean;
}

/**
 * Base desde la que se miden demora y duración:
 * - 'R1213': el del proveedor (si tiene fecha)
 * - 'R1209': el intercompany, como respaldo para pedidos anteriores sin fecha del R1213
 * - '': no hay fecha para medir
 */
export function resolverBaseMedicion(
  datos: Pick<DatosTiempos, 'fechaRemito' | 'fechaRemitoProveedor'>,
  usarIntercompanySiFalta = true,
): BaseMedicion {
  if (datos.fechaRemitoProveedor) return 'R1213';
  if (usarIntercompanySiFalta && datos.fechaRemito) return 'R1209';
  return '';
}

/** Fecha desde la que se miden demora y duración, según la base de medición. */
export function fechaMedicionDe(
  datos: Pick<DatosTiempos, 'fechaRemito' | 'fechaRemitoProveedor'>,
  usarIntercompanySiFalta = true,
): IsoDate | null {
  const base = resolverBaseMedicion(datos, usarIntercompanySiFalta);
  if (base === 'R1213') return datos.fechaRemitoProveedor ?? null;
  if (base === 'R1209') return datos.fechaRemito ?? null;
  return null;
}

/**
 * Demora en DÍAS HÁBILES desde la fecha de medición (R1213, o respaldo R1209)
 * hasta `hoy`. No cuenta el día de inicio y sí el de hoy; descuenta sábados,
 * domingos y feriados. Solo corre mientras el remito NO está presentado.
 * Si la fecha de medición es futura, devuelve 0 (todavía no acumula demora).
 */
export function calcularDemoraDias(
  datos: Pick<DatosTiempos, 'estado' | 'fechaRemito' | 'fechaRemitoProveedor'>,
  hoy: IsoDate,
  feriados: ReadonlySet<IsoDate> = new Set(),
  usarIntercompanySiFalta = true,
): number | null {
  const desde = fechaMedicionDe(datos, usarIntercompanySiFalta);
  if (esPresentado(datos.estado) || !desde) return null;
  const n = diasHabilesEntre(desde, hoy, feriados);
  return n === null ? 0 : n;
}

/**
 * Duración total del proceso en días hábiles (fecha de medición -> presentación).
 * Solo existe para remitos presentados con ambas fechas consistentes.
 */
export function calcularDuracionHabiles(
  datos: DatosTiempos,
  feriados: ReadonlySet<IsoDate>,
  usarIntercompanySiFalta = true,
): number | null {
  if (!esPresentado(datos.estado)) return null;
  const desde = fechaMedicionDe(datos, usarIntercompanySiFalta);
  if (!desde || !datos.fechaPresentacion) return null;
  return diasHabilesEntre(desde, datos.fechaPresentacion, feriados);
}

/**
 * Reglas de coherencia entre fechas, remitos y estado. Devuelve la lista de errores
 * (vacía si todo está bien).
 */
export function validarCoherencia(
  datos: DatosValidacionCoherencia,
  opciones: OpcionesCoherencia = {},
): string[] {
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
  if (datos.fechaRemitoProveedor && !datos.remitoProveedor) {
    errores.push(
      'La fecha del remito del proveedor necesita el número de remito (R1213). Cargá el número junto con la fecha, o dejá la fecha vacía.',
    );
  }
  if (
    datos.fechaRemito &&
    datos.fechaRemitoProveedor &&
    datos.fechaRemitoProveedor < datos.fechaRemito
  ) {
    errores.push(
      `La fecha del remito del proveedor (${formatoLegible(datos.fechaRemitoProveedor)}) no puede ser anterior a la del remito intercompany (${formatoLegible(datos.fechaRemito)}), que se genera primero.`,
    );
  }
  if (
    opciones.exigirRemitoProveedorParaPresentar &&
    opciones.controlarProveedorAlPresentar &&
    datos.fechaPresentacion &&
    !datos.remitoProveedor
  ) {
    errores.push(
      'No se puede cargar la fecha de presentación sin el remito del proveedor (R1213): es el que se presenta a la obra social. Cargalo primero.',
    );
  }
  return errores;
}
