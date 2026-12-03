/**
 * Traducción FIEL de las fórmulas de la planilla:
 *   - columna H  (ESTADO)          -> derivarEstado()
 *   - columna C  (ESTADO GENERAL)  -> derivarEstadoGeneral()
 *   - columna D  (OBS. PRESENTAR)  -> tipoConformidad()
 *
 * El estado NO se guarda: se calcula a partir de las fechas y campos del
 * remito, igual que en la hoja. Los valores son las mismas etiquetas de la hoja.
 */

/** Estados que produce la fórmula de la columna H. */
export const ESTADOS_CALCULADOS = [
  'PRESENTADO',
  'PEDIDO ANULADO',
  'DOCUMENTACION CON PROBLEMAS',
  'PARA PRESENTAR',
  'PEDIDO NUEVO',
  'CONFORMADO POR AFILIADO EN VIAJE',
  'ENTREGADO AL PACIENTE',
  'EN FARMACIA',
  'CONFORMADO POR PUNTO DE DISPENSA EN VIAJE',
] as const;

/**
 * Estados que la fórmula de H nunca produce pero que C contempla: en la
 * planilla se cargan a mano pisando la fórmula. Acá se guardan en
 * `estadoManual`, que tiene prioridad sobre el estado calculado.
 */
export const ESTADOS_MANUALES = [
  'MAL PRESENTADO',
  'DOC EN SB CON PROBLEMAS DE RECETA - EN RESOLUCION',
  'DOC EN SB CON PROBLEMAS DE RECETA - ESTANCADO',
  'ANULADO / DEVOLUCIÓN',
  'DOCUMENTACIÓN EN VIAJE',
  'CONFORMADO POR PACIENTE EN VIAJE',
  'DOCUMENTACIÓN DEMORADA',
  'DOCUMENTACIÓN EXTRAVIADA',
] as const;

export const ESTADOS_REMITO = [...ESTADOS_CALCULADOS, ...ESTADOS_MANUALES] as const;
export type EstadoRemito = (typeof ESTADOS_REMITO)[number];

export const ESTADOS_GENERALES = [
  'PROCESO FINALIZADO',
  'DOC. CON PROBLEMAS',
  'DOC EN SB CON PROBLEMAS',
  'ANULACIONES/DEVOLUCIONES',
  'EN PROCESO',
  'PEDIDO NUEVO',
  'DOC CON PROBLEMAS EN FARMACIA O CON OPERADOR LOGISTICO',
] as const;
export type EstadoGeneral = (typeof ESTADOS_GENERALES)[number];

export type TipoConformidad =
  | 'SE PRESENTA CON CONF. X AFILIADO'
  | 'SE PRESENTA CON CONF. X CLINICA'
  | 'SE PRESENTA CON CONF. X HOSPITAL'
  | 'SE PRESENTA CON CONF. X DROGUERIA'
  | 'SE PRESENTA CON CONF. X INSTITUCION';

/** Equivale a que la celda "no esté vacía" en la planilla. */
export function tieneValor(v: unknown): boolean {
  return v !== null && v !== undefined && String(v).trim() !== '';
}

const minusc = (v: unknown) => String(v ?? '').toLowerCase();

/** Tabla de reglas de la columna D: para agregar un tipo nuevo alcanza con sumar una fila. */
const REGLAS_CONFORMIDAD: ReadonlyArray<readonly [RegExp, TipoConformidad]> = [
  [/farmacia|fcia/, 'SE PRESENTA CON CONF. X AFILIADO'],
  [/clinica|clínica/, 'SE PRESENTA CON CONF. X CLINICA'],
  [/hospital|hosp/, 'SE PRESENTA CON CONF. X HOSPITAL'],
  [/drogueria|drog|droguería/, 'SE PRESENTA CON CONF. X DROGUERIA'],
  [/institucion|institución/, 'SE PRESENTA CON CONF. X INSTITUCION'],
];

/**
 * Columna D. Se deduce del nombre del punto de dispensa (columna N).
 * El orden importa: gana la primera coincidencia, como en los SI anidados.
 */
export function tipoConformidad(puntoDispensa: string | null | undefined): TipoConformidad | null {
  const n = minusc(puntoDispensa);
  return REGLAS_CONFORMIDAD.find(([patron]) => patron.test(n))?.[1] ?? null;
}

/** Datos de un remito que intervienen en la fórmula de la columna H. */
export interface EntradaEstado {
  obsRed?: string | null; //            G
  farmacia?: string | null; //          N (nombre del punto de dispensa)
  fechaRecupero?: unknown; //           E
  recepcionFarmacia?: unknown; //       R
  fechaConfFarmacia?: unknown; //       S
  retiroAfiliado?: unknown; //          T
  fechaConfPaciente?: unknown; //       U
  fechaPresentacion?: unknown; //       V
  inconvenientes?: boolean | null; //   Y
}

/** Columna H: primera regla que se cumple, en el mismo orden que la hoja. */
export function derivarEstado(d: EntradaEstado): EstadoRemito | null {
  const R = tieneValor(d.recepcionFarmacia);
  const S = tieneValor(d.fechaConfFarmacia);
  const T = tieneValor(d.retiroAfiliado);
  const U = tieneValor(d.fechaConfPaciente);
  const V = tieneValor(d.fechaPresentacion);
  const E = tieneValor(d.fechaRecupero);
  const n = minusc(d.farmacia);

  if (V) return 'PRESENTADO';
  if (/anulado|para anular|anular/.test(minusc(d.obsRed))) return 'PEDIDO ANULADO';
  if (d.inconvenientes) return 'DOCUMENTACION CON PROBLEMAS';
  if (U) return 'PARA PRESENTAR';
  if (!R && !S && !T && !U && !V) return 'PEDIDO NUEVO';
  if (tipoConformidad(d.farmacia) === 'SE PRESENTA CON CONF. X AFILIADO' && E) {
    return 'CONFORMADO POR AFILIADO EN VIAJE';
  }
  if (/farmacia/.test(n)) return T ? 'ENTREGADO AL PACIENTE' : 'EN FARMACIA';
  if (T || U) return 'PARA PRESENTAR';
  if (R) {
    if (/hosp|hospital|clinica|institucion/.test(n)) {
      return !S ? 'CONFORMADO POR PUNTO DE DISPENSA EN VIAJE' : 'PARA PRESENTAR';
    }
    return 'EN FARMACIA';
  }
  return null;
}

/** Estado efectivo: el manual (si existe) pisa al calculado. */
export function estadoEfectivo(
  d: EntradaEstado,
  estadoManual?: string | null,
): EstadoRemito | null {
  if (estadoManual && esEstadoRemito(estadoManual)) return estadoManual;
  return derivarEstado(d);
}

/**
 * Columna C. Nota: en la hoja, la regla de "...ESTANCADO" referencia la
 * celda I2 en vez de H2 (parece un error de tipeo). Acá se aplica sobre el estado.
 */
export function derivarEstadoGeneral(estado: EstadoRemito | null): EstadoGeneral | null {
  switch (estado) {
    case 'PRESENTADO':
    case 'MAL PRESENTADO':
    case 'PEDIDO ANULADO':
      return 'PROCESO FINALIZADO';
    case 'DOCUMENTACION CON PROBLEMAS':
      return 'DOC. CON PROBLEMAS';
    case 'DOC EN SB CON PROBLEMAS DE RECETA - EN RESOLUCION':
    case 'DOC EN SB CON PROBLEMAS DE RECETA - ESTANCADO':
      return 'DOC EN SB CON PROBLEMAS';
    case 'ANULADO / DEVOLUCIÓN':
      return 'ANULACIONES/DEVOLUCIONES';
    case 'ENTREGADO AL PACIENTE':
    case 'DOCUMENTACIÓN EN VIAJE':
    case 'EN FARMACIA':
    case 'PARA PRESENTAR':
    case 'CONFORMADO POR PUNTO DE DISPENSA EN VIAJE':
    case 'CONFORMADO POR PACIENTE EN VIAJE':
    case 'CONFORMADO POR AFILIADO EN VIAJE':
      return 'EN PROCESO';
    case 'PEDIDO NUEVO':
      return 'PEDIDO NUEVO';
    case 'DOCUMENTACIÓN DEMORADA':
    case 'DOCUMENTACIÓN EXTRAVIADA':
      return 'DOC CON PROBLEMAS EN FARMACIA O CON OPERADOR LOGISTICO';
    default:
      return null;
  }
}

export function estadosDeGeneral(general: EstadoGeneral): EstadoRemito[] {
  return ESTADOS_REMITO.filter((e) => derivarEstadoGeneral(e) === general);
}

export function esEstadoRemito(valor: string): valor is EstadoRemito {
  return (ESTADOS_REMITO as readonly string[]).includes(valor);
}

export function esEstadoGeneral(valor: string): valor is EstadoGeneral {
  return (ESTADOS_GENERALES as readonly string[]).includes(valor);
}

export const SITUACIONES = ['SIN_PRESENTAR', 'SIN_DURACION'] as const;
export type Situacion = (typeof SITUACIONES)[number];

export interface FiltroEstados {
  estado?: EstadoRemito;
  estadoGeneral?: EstadoGeneral;
  situacion?: Situacion;
}

/**
 * Combina los filtros de estado en un conjunto de estados permitidos.
 * `undefined` = sin restricción; array vacío = filtros contradictorios.
 */
export function resolverEstadosFiltro(filtro: FiltroEstados): EstadoRemito[] | undefined {
  let permitidos: EstadoRemito[] | undefined;
  const intersectar = (conjunto: EstadoRemito[]) => {
    permitidos = permitidos ? permitidos.filter((e) => conjunto.includes(e)) : [...conjunto];
  };

  if (filtro.estado) intersectar([filtro.estado]);
  if (filtro.estadoGeneral) intersectar(estadosDeGeneral(filtro.estadoGeneral));
  if (filtro.situacion === 'SIN_PRESENTAR') {
    intersectar(ESTADOS_REMITO.filter((e) => e !== 'PRESENTADO'));
  }
  if (filtro.situacion === 'SIN_DURACION') intersectar(['PRESENTADO']);

  return permitidos;
}
